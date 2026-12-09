const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);

router.get("/summary", async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "The doctor dashboard is not available to receptionists." });
  try {
    const clinicId = req.doctor.clinicId;
    const prescriptionFilter = {
      clinicId,
      recordType: { $ne: "bill" },
      "medicines.0": { $exists: true }
    };
    const [patients, prescriptions, recentPatients, recentPrescriptions] = await Promise.all([
      Patient.countDocuments({ clinicId }),
      Prescription.countDocuments(prescriptionFilter),
      Patient.find({ clinicId }).sort({ createdAt: -1 }).limit(5).lean(),
      Prescription.find(prescriptionFilter).populate("patient", "name").sort({ visitDate: -1 }).limit(5).lean()
    ]);
    res.json({ patients, prescriptions, recentPatients, recentPrescriptions });
  } catch (error) {
    res.status(500).json({ message: "Could not load dashboard." });
  }
});

router.get("/waiting-patients", async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can view the waiting room." });
  try {
    const patients = await Patient.find({ clinicId: req.doctor.clinicId, isWaiting: true })
      .select("name patientNumber mobile gender dateOfBirth age updatedAt")
      .sort({ updatedAt: 1 }).lean();
    res.json(patients);
  } catch (error) {
    res.status(500).json({ message: "Could not load waiting patients." });
  }
});

module.exports = router;
