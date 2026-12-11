const express = require("express");
const Medicine = require("../models/Medicine");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);

router.get("/", async (req, res) => {
  try {
    const medicines = await Medicine.find({ clinicId: req.doctor.clinicId })
      .select("name category createdAt")
      .sort({ name: 1 })
      .lean();
    res.json(medicines);
  } catch (error) {
    console.error("Clinic medicines load error:", error);
    res.status(500).json({ message: "Could not load clinic medicines." });
  }
});

router.post("/", async (req, res) => {
  if (req.userRole !== "doctor") {
    return res.status(403).json({ message: "Only the doctor can add clinic medicines." });
  }
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    if (!name) return res.status(400).json({ message: "Enter a medicine name." });
    if (name.length > 150) return res.status(400).json({ message: "Medicine names must be 150 characters or fewer." });

    const existing = await Medicine.findOne({ clinicId: req.doctor.clinicId, name })
      .collation({ locale: "en", strength: 2 });
    if (existing) return res.status(200).json(existing);

    const medicine = await Medicine.create({
      clinicId: req.doctor.clinicId,
      name,
      category: "Added medicine"
    });
    res.status(201).json(medicine);
  } catch (error) {
    if (error.code === 11000) {
      const existing = await Medicine.findOne({ clinicId: req.doctor.clinicId, name: req.body.name.trim() })
        .collation({ locale: "en", strength: 2 });
      if (existing) return res.status(200).json(existing);
    }
    if (error.name === "ValidationError") return res.status(400).json({ message: "Medicine details are invalid." });
    console.error("Clinic medicine create error:", error);
    res.status(500).json({ message: "Could not add this medicine." });
  }
});

module.exports = router;
