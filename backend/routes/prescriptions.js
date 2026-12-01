const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);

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
    if (!Array.isArray(medicines) || medicines.length === 0 ||
        medicines.some(m => !m || typeof m.name !== "string" || !m.name.trim())) {
      return res.status(400).json({ message: "Add at least one medicine with a name." });
    }
    const prescription = await Prescription.create({
      clinicId: req.doctor.clinicId,
      patient: patient._id,
      diagnosis: diagnosis || "",
      complaints: complaints || "",
      medicines: medicines.map(m => ({
        name: m.name.trim(), dosage: m.dosage || "", duration: m.duration || "", instructions: m.instructions || ""
      })),
      advice: advice || "",
      visitDate: visitDate ? new Date(visitDate) : new Date()
    });
    res.status(201).json(await prescription.populate("patient", "name patientNumber"));
  } catch (error) {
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
    if (!Array.isArray(medicines) || medicines.length === 0 ||
        medicines.some(m => !m || typeof m.name !== "string" || !m.name.trim() ||
          ["dosage", "duration", "instructions"].some(field => m[field] != null && typeof m[field] !== "string"))) {
      return res.status(400).json({ message: "Add at least one medicine with a name." });
    }

    const patient = await Patient.findOne({ _id: patientId, clinicId: req.doctor.clinicId });
    if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });

    const prescription = await Prescription.findOneAndUpdate(
      { _id: req.params.id, clinicId: req.doctor.clinicId },
      {
        $set: {
          patient: patient._id,
          diagnosis: diagnosis || "",
          complaints: complaints || "",
          medicines: medicines.map(m => ({
            name: m.name.trim(),
            dosage: m.dosage || "",
            duration: m.duration || "",
            instructions: m.instructions || ""
          })),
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
