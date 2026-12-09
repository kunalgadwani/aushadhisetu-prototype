const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");
const { saveWithNextBillNumber } = require("../utils/billNumbers");

const router = express.Router();
router.use(auth);

function validBillAmount(amount) {
  return typeof amount === "number" &&
    Number.isFinite(amount) &&
    amount >= 0 &&
    amount <= 1000000000 &&
    Math.abs(amount * 100 - Math.round(amount * 100)) < 1e-8;
}

function visitDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}

function normalizeBillItems(items) {
  if (!Array.isArray(items) || items.length > 100) return { error: "Add valid bill items." };
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        typeof item.name !== "string" || !item.name.trim() || item.name.trim().length > 150 ||
        (item.details != null && typeof item.details !== "string") ||
        (item.details || "").length > 2000 || !validBillAmount(item.price)) {
      return { error: "Each bill item needs a name and a valid price." };
    }
    const kind = item.kind === "composition" ? "composition" : "medicine";
    const ingredients = [];
    if (kind === "composition") {
      if (!Array.isArray(item.ingredients) || item.ingredients.length < 2 || item.ingredients.length > 50 ||
          item.ingredients.some(ingredient => !ingredient || typeof ingredient !== "object" ||
            typeof ingredient.name !== "string" || !ingredient.name.trim() || ingredient.name.trim().length > 150 ||
            typeof ingredient.quantity !== "string" || !ingredient.quantity.trim() || ingredient.quantity.length > 40 ||
            typeof ingredient.unit !== "string" || !ingredient.unit.trim() || ingredient.unit.length > 100)) {
        return { error: "Each composition needs at least two ingredients with a name, quantity, and unit." };
      }
      ingredients.push(...item.ingredients.map(ingredient => ({
        name: ingredient.name.trim(),
        quantity: ingredient.quantity.trim(),
        unit: ingredient.unit.trim()
      })));
    }
    normalized.push({
      kind,
      name: item.name.trim(),
      details: (item.details || "").trim(),
      ingredients,
      price: item.price
    });
  }
  return { items: normalized };
}

function normalizePrescriptionItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 50) {
    return { error: "Add at least one prescription item." };
  }
  const normalized = [];
  for (const item of items) {
    if (!item || typeof item !== "object" || Array.isArray(item) ||
        typeof item.name !== "string" || !item.name.trim() || item.name.trim().length > 150 ||
        ["dosage", "duration", "instructions"].some(field =>
          item[field] != null && typeof item[field] !== "string")) {
      return { error: "Each prescription item needs a valid name and instructions." };
    }
    normalized.push({
      kind: "medicine",
      name: item.name.trim(),
      dosage: (item.dosage || "").trim(),
      duration: (item.duration || "").trim(),
      instructions: (item.instructions || "").trim()
    });
  }
  return { items: normalized };
}

function normalizeBillDetails(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Bill details are required." };
  }
  const { diagnosis = "", diagnosisFee, medicineItems, visitDate: rawDate } = body;
  if (typeof diagnosis !== "string" || diagnosis.length > 2000) {
    return { error: "Enter a valid diagnosis or bill description." };
  }
  if (!validBillAmount(diagnosisFee)) return { error: "Enter a valid diagnosis or consultation fee." };
  const normalizedItems = normalizeBillItems(medicineItems);
  if (normalizedItems.error) return normalizedItems;
  if (!normalizedItems.items.length && diagnosisFee === 0) {
    return { error: "Add at least one bill item or a fee." };
  }
  const parsedDate = visitDate(rawDate);
  if (!parsedDate) return { error: "Select a valid bill date." };
  return {
    bill: {
      diagnosis: diagnosis.trim(),
      diagnosisFee,
      medicineItems: normalizedItems.items,
      issuedAt: new Date()
    },
    visitDate: parsedDate
  };
}

router.get("/", async (req, res) => {
  try {
    const records = await Prescription.find({
      clinicId: req.doctor.clinicId,
      "bill.billNumber": { $type: "string" }
    }).populate({
      path: "patient",
      select: "name patientNumber",
      match: { clinicId: req.doctor.clinicId }
    }).sort({ "bill.issuedAt": -1, visitDate: -1 }).lean();
    res.json(records.filter(record => record.patient));
  } catch (error) {
    console.error("Bill list error:", error);
    res.status(500).json({ message: "Could not load bills." });
  }
});

router.post("/", async (req, res) => {
  try {
    const body = req.body || {};
    const { patientId, includeInVisit, addPrescription } = body;
    if (req.userRole === "receptionist" && (includeInVisit !== false || addPrescription !== false)) {
      return res.status(403).json({ message: "Receptionists can create standalone bills only." });
    }
    if (typeof patientId !== "string" || !patientId) {
      return res.status(400).json({ message: "Select a patient." });
    }
    if (typeof includeInVisit !== "boolean" || typeof addPrescription !== "boolean" ||
        (addPrescription && !includeInVisit)) {
      return res.status(400).json({ message: "Choose whether to add this bill to a visit and prescription." });
    }
    const normalizedBill = normalizeBillDetails(body);
    if (normalizedBill.error) return res.status(400).json({ message: normalizedBill.error });
    if ([body.complaints, body.advice].some(value => value != null && typeof value !== "string")) {
      return res.status(400).json({ message: "Visit notes must be text." });
    }
    let medicines = [];
    if (addPrescription) {
      const normalizedPrescription = normalizePrescriptionItems(body.medicines);
      if (normalizedPrescription.error) return res.status(400).json({ message: normalizedPrescription.error });
      medicines = normalizedPrescription.items;
    }

    const patient = await Patient.findOne({
      _id: patientId,
      clinicId: req.doctor.clinicId
    }).select("patientNumber");
    if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });

    const { record, collision } = await saveWithNextBillNumber({
      clinicId: req.doctor.clinicId,
      patientId: patient._id,
      patientNumber: patient.patientNumber,
      save: billNumber => Prescription.create({
        clinicId: req.doctor.clinicId,
        patient: patient._id,
        recordType: includeInVisit ? "visit" : "bill",
        diagnosis: includeInVisit ? normalizedBill.bill.diagnosis : "",
        complaints: includeInVisit ? (body.complaints || "").trim() : "",
        medicines,
        advice: includeInVisit ? (body.advice || "").trim() : "",
        visitDate: normalizedBill.visitDate,
        bill: { ...normalizedBill.bill, billNumber }
      })
    });
    if (!record) {
      return res.status(409).json({
        message: collision
          ? "Could not assign a unique bill number. Please try again."
          : "Could not save this bill. Please try again."
      });
    }
    res.status(201).json(await record.populate("patient", "name patientNumber"));
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Bill details exceed the allowed limits." });
    console.error("Bill create error:", error);
    res.status(500).json({ message: "Could not save this bill." });
  }
});

router.put("/:id", async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can edit bills." });
  try {
    const normalizedBill = normalizeBillDetails(req.body);
    if (normalizedBill.error) return res.status(400).json({ message: normalizedBill.error });
    const updatedRecord = await Prescription.findOneAndUpdate({
      _id: req.params.id,
      clinicId: req.doctor.clinicId,
      "bill.billNumber": { $type: "string" }
    }, {
      $set: {
        "bill.diagnosis": normalizedBill.bill.diagnosis,
        "bill.diagnosisFee": normalizedBill.bill.diagnosisFee,
        "bill.medicineItems": normalizedBill.bill.medicineItems,
        visitDate: normalizedBill.visitDate
      }
    }, {
      new: true,
      runValidators: true
    }).populate({
      path: "patient",
      select: "name patientNumber",
      match: { clinicId: req.doctor.clinicId }
    });
    if (!updatedRecord || !updatedRecord.patient) return res.status(404).json({ message: "Bill not found." });
    res.json(updatedRecord);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid bill ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Bill details exceed the allowed limits." });
    console.error("Bill update error:", error);
    res.status(500).json({ message: "Could not update this bill." });
  }
});

router.delete("/:id", async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can delete bills." });
  try {
    const visit = await Prescription.findOneAndUpdate({
      _id: req.params.id,
      clinicId: req.doctor.clinicId,
      recordType: { $ne: "bill" },
      "bill.billNumber": { $type: "string" }
    }, {
      $unset: { bill: "" }
    }, {
      new: true
    });
    if (visit) return res.json({ message: "Bill deleted. The visit was kept." });

    const billRecord = await Prescription.findOneAndDelete({
      _id: req.params.id,
      clinicId: req.doctor.clinicId,
      recordType: "bill",
      "bill.billNumber": { $type: "string" }
    });
    if (!billRecord) return res.status(404).json({ message: "Bill not found." });
    res.json({ message: "Bill deleted." });
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid bill ID." });
    console.error("Bill delete error:", error);
    res.status(500).json({ message: "Could not delete this bill." });
  }
});

module.exports = router;
