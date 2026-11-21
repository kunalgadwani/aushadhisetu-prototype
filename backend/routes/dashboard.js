const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);

router.get("/summary", async (req, res) => {
  try {
    const clinicId = req.doctor.clinicId;
    const [patients, prescriptions, recentPatients, recentPrescriptions] = await Promise.all([
      Patient.countDocuments({ clinicId }),
      Prescription.countDocuments({ clinicId }),
      Patient.find({ clinicId }).sort({ createdAt: -1 }).limit(5).lean(),
      Prescription.find({ clinicId }).populate("patient", "name").sort({ visitDate: -1 }).limit(5).lean()
    ]);
    res.json({ patients, prescriptions, recentPatients, recentPrescriptions });
  } catch (error) {
    res.status(500).json({ message: "Could not load dashboard." });
  }
});

module.exports = router;
