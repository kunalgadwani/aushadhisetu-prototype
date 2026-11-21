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

module.exports = router;
