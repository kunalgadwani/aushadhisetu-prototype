const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);

router.get("/", async (req, res) => {
  try {
    const patients = await Patient.find({ clinicId: req.doctor.clinicId }).sort({ createdAt: -1 }).lean();
    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: "Could not load patients." });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      name, patientNumber, age, gender, mobile = "", address = "",
      pastHistoryDisease = "", pastHistory = "", familyHistoryDisease = "",
      familyHistory = "", notes = ""
    } = req.body || {};
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Patient name is required." });
    }
    if ([pastHistoryDisease, pastHistory, familyHistoryDisease, familyHistory].some(value => typeof value !== "string")) {
      return res.status(400).json({ message: "Patient history fields must be text." });
    }
    if (patientNumber != null && typeof patientNumber !== "string") {
      return res.status(400).json({ message: "Patient ID must be text." });
    }
    const suppliedPatientNumber = (patientNumber || "").trim();
    if (suppliedPatientNumber.length > 50) {
      return res.status(400).json({ message: "Patient ID cannot exceed 50 characters." });
    }
    let resolvedPatientNumber = suppliedPatientNumber;
    if (!resolvedPatientNumber) {
      const lastPatient = await Patient.findOne({
        clinicId: req.doctor.clinicId,
        patientNumber: /^P-\d+$/
      }).sort({ patientNumber: -1 }).select("patientNumber").lean();
      const lastNumber = Number(lastPatient?.patientNumber?.match(/^P-(\d+)$/)?.[1] || 0);
      resolvedPatientNumber = `P-${String(lastNumber + 1).padStart(6, "0")}`;
    }
    const patient = await Patient.create({
      clinicId: req.doctor.clinicId,
      patientNumber: resolvedPatientNumber,
      name: name.trim(),
      age: age === "" || age == null ? null : Number(age),
      gender: gender || "",
      mobile,
      address,
      pastHistoryDisease,
      pastHistory,
      familyHistoryDisease,
      familyHistory,
      notes
    });
    res.status(201).json(patient);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That patient ID is already in use in your clinic." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Patient details exceed the allowed limits." });
    console.error("Patient create error:", error);
    res.status(500).json({ message: "Could not save patient." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const body = req.body || {};
    const {
      name, patientNumber, age, gender = "", mobile = "", address = "",
      pastHistoryDisease = "", pastHistory = "", familyHistoryDisease = "",
      familyHistory = "", notes = ""
    } = body;
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Patient name is required." });
    }
    const patientNumberProvided = Object.prototype.hasOwnProperty.call(body, "patientNumber");
    let normalizedPatientNumber;
    if (patientNumberProvided) {
      if (typeof patientNumber !== "string" || !patientNumber.trim()) {
        return res.status(400).json({ message: "Patient ID is required." });
      }
      normalizedPatientNumber = patientNumber.trim();
      if (normalizedPatientNumber.length > 50) {
        return res.status(400).json({ message: "Patient ID cannot exceed 50 characters." });
      }
    }
    if ([gender, mobile, address, pastHistoryDisease, pastHistory, familyHistoryDisease, familyHistory, notes].some(value => typeof value !== "string")) {
      return res.status(400).json({ message: "Invalid patient details." });
    }
    const ageValue = typeof age === "string" ? age.trim() : age;
    if (ageValue != null && ageValue !== "" && typeof ageValue !== "string" && typeof ageValue !== "number") {
      return res.status(400).json({ message: "Enter a valid age." });
    }
    const parsedAge = ageValue === "" || ageValue == null ? null : Number(ageValue);
    if (parsedAge !== null && (!Number.isInteger(parsedAge) || parsedAge < 0 || parsedAge > 120)) {
      return res.status(400).json({ message: "Age must be a whole number between 0 and 120." });
    }
    if (!["", "Male", "Female", "Other"].includes(gender)) {
      return res.status(400).json({ message: "Select a valid gender." });
    }

    const changes = {
      name: name.trim(),
      age: parsedAge,
      gender,
      mobile,
      address,
      pastHistoryDisease,
      pastHistory,
      familyHistoryDisease,
      familyHistory,
      notes
    };
    if (patientNumberProvided) changes.patientNumber = normalizedPatientNumber;
    const patient = await Patient.findOneAndUpdate(
      { _id: req.params.id, clinicId: req.doctor.clinicId },
      { $set: changes },
      { new: true, runValidators: true }
    );
    if (!patient) return res.status(404).json({ message: "Patient not found." });
    res.json(patient);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That patient ID is already in use in your clinic." });
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID or details." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Patient details exceed the allowed limits." });
    console.error("Patient update error:", error);
    res.status(500).json({ message: "Could not update patient." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const patient = await Patient.findOne({ _id: req.params.id, clinicId: req.doctor.clinicId }).select("_id");
    if (!patient) return res.status(404).json({ message: "Patient not found." });

    const hasPrescriptions = await Prescription.exists({
      patient: patient._id,
      clinicId: req.doctor.clinicId
    });
    if (hasPrescriptions) {
      return res.status(409).json({ message: "This patient has saved prescriptions and cannot be deleted." });
    }

    await Patient.deleteOne({ _id: patient._id, clinicId: req.doctor.clinicId });
    res.json({ message: "Patient deleted." });
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID." });
    console.error("Patient delete error:", error);
    res.status(500).json({ message: "Could not delete patient." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const patient = await Patient.findOne({ _id: req.params.id, clinicId: req.doctor.clinicId }).lean();
    if (!patient) return res.status(404).json({ message: "Patient not found." });
    res.json(patient);
  } catch (error) {
    res.status(400).json({ message: "Invalid patient ID." });
  }
});

router.get("/:id/prescriptions", async (req, res) => {
  try {
    const patient = await Patient.findOne({ _id: req.params.id, clinicId: req.doctor.clinicId });
    if (!patient) return res.status(404).json({ message: "Patient not found." });
    const items = await Prescription.find({ patient: patient._id, clinicId: req.doctor.clinicId })
      .sort({ visitDate: -1 }).lean();
    res.json(items);
  } catch (error) {
    res.status(400).json({ message: "Could not load prescriptions." });
  }
});

module.exports = router;
