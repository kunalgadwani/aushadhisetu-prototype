const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");
const unitCatalogue = require("../../data/units.json");

const router = express.Router();
router.use(auth);
const medicineUnits = new Set(unitCatalogue
  .filter(unit => ["hindi", "english", "marathi"].includes(unit.category) && unit.sub_category !== "with")
  .map(unit => unit.unit_name));

function normalizePrescriptionMedicines(medicines) {
  if (!Array.isArray(medicines) || medicines.length === 0) {
    return { error: "Add at least one medicine or composition." };
  }

  const normalizedMedicines = [];
  for (const medicine of medicines) {
    if (!medicine || typeof medicine !== "object" || Array.isArray(medicine)) {
      return { error: "Invalid medicine details." };
    }
    const kind = medicine.kind || "medicine";
    if (!["medicine", "composition"].includes(kind)) {
      return { error: "Prescription entries must be medicines or compositions." };
    }
    if (typeof medicine.name !== "string" || !medicine.name.trim() ||
        ["dosage", "duration", "instructions"].some(field =>
          medicine[field] != null && typeof medicine[field] !== "string")) {
      return { error: "Each medicine or composition needs a name and valid instructions." };
    }

    const normalized = {
      kind,
      name: medicine.name.trim(),
      dosage: medicine.dosage || "",
      duration: medicine.duration || "",
      instructions: medicine.instructions || ""
    };
    if (kind === "composition") {
      if (!Array.isArray(medicine.ingredients) || medicine.ingredients.length < 2 ||
          medicine.ingredients.some(ingredient =>
            !ingredient ||
            typeof ingredient.name !== "string" || !ingredient.name.trim() ||
            typeof ingredient.quantity !== "string" || !ingredient.quantity.trim() ||
            typeof ingredient.unit !== "string" || !medicineUnits.has(ingredient.unit))) {
        return { error: "Each composition needs at least two ingredients with a quantity and a supported unit." };
      }
      normalized.ingredients = medicine.ingredients.map(ingredient => ({
        name: ingredient.name.trim(),
        quantity: ingredient.quantity.trim(),
        unit: ingredient.unit
      }));
    }
    normalizedMedicines.push(normalized);
  }
  return { medicines: normalizedMedicines };
}

router.get("/", async (req, res) => {
  try {
    const items = await Prescription.find({ clinicId: req.doctor.clinicId })
      .populate({ path: "patient", select: "name patientNumber", match: { clinicId: req.doctor.clinicId } })
      .sort({ visitDate: -1 }).lean();
    res.json(items.filter(item => item.patient));
  } catch (error) {
    res.status(500).json({ message: "Could not load prescriptions." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const prescription = await Prescription.findOne({
      _id: req.params.id,
      clinicId: req.doctor.clinicId
    }).populate({
      path: "patient",
      select: "name patientNumber dateOfBirth age gender mobile address",
      match: { clinicId: req.doctor.clinicId }
    }).lean();
    if (!prescription || !prescription.patient) {
      return res.status(404).json({ message: "Prescription not found." });
    }
    res.json(prescription);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid prescription ID." });
    console.error("Prescription load error:", error);
    res.status(500).json({ message: "Could not load prescription." });
  }
});

router.post("/", async (req, res) => {
  try {
    const { patientId, diagnosis, complaints, medicines, advice, visitDate } = req.body;
    if (!patientId) return res.status(400).json({ message: "Select a patient." });
    const patient = await Patient.findOne({ _id: patientId, clinicId: req.doctor.clinicId });
    if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });
    const normalizedMedicines = normalizePrescriptionMedicines(medicines);
    if (normalizedMedicines.error) return res.status(400).json({ message: normalizedMedicines.error });
    const prescription = await Prescription.create({
      clinicId: req.doctor.clinicId,
      patient: patient._id,
      diagnosis: diagnosis || "",
      complaints: complaints || "",
      medicines: normalizedMedicines.medicines,
      advice: advice || "",
      visitDate: visitDate ? new Date(visitDate) : new Date()
    });
    res.status(201).json(await prescription.populate("patient", "name patientNumber"));
  } catch (error) {
    if (error.name === "ValidationError") return res.status(400).json({ message: "Prescription details exceed the allowed limits." });
    console.error("Prescription create error:", error);
    res.status(500).json({ message: "Could not save prescription." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { patientId, diagnosis, complaints, medicines, advice } = req.body || {};
    if (!patientId) return res.status(400).json({ message: "Select a patient." });
    if ([diagnosis, complaints, advice].some(value => value != null && typeof value !== "string")) {
      return res.status(400).json({ message: "Invalid prescription details." });
    }
    const normalizedMedicines = normalizePrescriptionMedicines(medicines);
    if (normalizedMedicines.error) return res.status(400).json({ message: normalizedMedicines.error });

    const patient = await Patient.findOne({ _id: patientId, clinicId: req.doctor.clinicId });
    if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });

    const prescription = await Prescription.findOneAndUpdate(
      { _id: req.params.id, clinicId: req.doctor.clinicId },
      {
        $set: {
          patient: patient._id,
          diagnosis: diagnosis || "",
          complaints: complaints || "",
          medicines: normalizedMedicines.medicines,
          advice: advice || ""
        }
      },
      { new: true, runValidators: true }
    ).populate("patient", "name patientNumber");
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });
    res.json(prescription);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid prescription or patient ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Prescription details exceed the allowed limits." });
    console.error("Prescription update error:", error);
    res.status(500).json({ message: "Could not update prescription." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const prescription = await Prescription.findOneAndDelete({
      _id: req.params.id,
      clinicId: req.doctor.clinicId
    });
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });
    res.json({ message: "Prescription deleted." });
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid prescription ID." });
    console.error("Prescription delete error:", error);
    res.status(500).json({ message: "Could not delete prescription." });
  }
});

module.exports = router;
