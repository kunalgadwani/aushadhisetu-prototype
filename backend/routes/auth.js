const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Doctor = require("../models/Doctor");

const router = express.Router();

async function findSmallestAvailableClinicId() {
  const doctors = await Doctor.find({}, { clinicId: 1, _id: 0 }).lean();
  const usedIds = new Set(doctors.map(doctor => doctor.clinicId));
  for (let sequence = 1; ; sequence++) {
    const clinicId = `CLN-${String(sequence).padStart(6, "0")}`;
    if (!usedIds.has(clinicId)) return clinicId;
  }
}

function duplicateKeyField(error) {
  const fields = error.keyPattern || error.keyValue || {};
  return Object.keys(fields)[0];
}

function makeToken(doctor) {
  return jwt.sign({ doctorId: doctor._id }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
  });
}

function publicDoctor(doctor) {
  return {
    id: doctor._id,
    name: doctor.name,
    email: doctor.email,
    mobile: doctor.mobile,
    qualification: doctor.qualification,
    specialization: doctor.specialization,
    clinicName: doctor.clinicName,
    clinicId: doctor.clinicId
  };
}

router.post("/register", async (req, res) => {
  try {
    const { name, email, mobile, qualification, specialization, clinicName, password } = req.body;
    if (![name, email, mobile, clinicName, password].every(v => typeof v === "string" && v.trim())) {
      return res.status(400).json({ message: "Please complete all required fields." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must contain at least 8 characters." });
    }
    if (await Doctor.exists({ email: email.trim().toLowerCase() })) {
      return res.status(409).json({ message: "An account with this email already exists." });
    }

    const doctorDetails = {
      name: name.trim(),
      email: email.trim().toLowerCase(),
      mobile: mobile.trim(),
      qualification: (qualification || "").trim(),
      specialization: (specialization || "").trim(),
      clinicName: clinicName.trim(),
      passwordHash: await bcrypt.hash(password, 12)
    };

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const clinicId = await findSmallestAvailableClinicId();
        const doctor = await Doctor.create({ ...doctorDetails, clinicId });
        return res.status(201).json({ token: makeToken(doctor), doctor: publicDoctor(doctor) });
      } catch (error) {
        if (error.code === 11000 && duplicateKeyField(error) === "clinicId") continue;
        if (error.code === 11000 && duplicateKeyField(error) === "email") {
          return res.status(409).json({ message: "An account with this email already exists." });
        }
        throw error;
      }
    }

    return res.status(503).json({ message: "Could not assign a unique clinic ID. Please try again." });
  } catch (error) {
    console.error("Registration error:", error);
    res.status(500).json({ message: "Could not create your account. Please try again." });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Enter your email and password." });
    }
    const doctor = await Doctor.findOne({ email: email.trim().toLowerCase() }).select("+passwordHash");
    if (!doctor || !(await bcrypt.compare(password, doctor.passwordHash))) {
      return res.status(401).json({ message: "Incorrect email or password." });
    }
    res.json({ token: makeToken(doctor), doctor: publicDoctor(doctor) });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({ message: "Could not log in. Please try again." });
  }
});

module.exports = router;
