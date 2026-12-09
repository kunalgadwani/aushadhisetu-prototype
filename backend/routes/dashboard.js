const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);
router.use((req, res, next) => req.userRole === "doctor" ? next() : res.status(403).json({ message: "This section is available to doctors only." }));

router.get("/summary", async (req, res) => {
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

module.exports = router;
