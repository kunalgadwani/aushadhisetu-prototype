const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Doctor = require("../models/Doctor");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");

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
    clinicAddress: doctor.clinicAddress,
    clinicHours: doctor.clinicHours,
    registrationNumber: doctor.registrationNumber,
    clinicId: doctor.clinicId
  };
}

router.post("/register", async (req, res) => {
  try {
    const {
      name, email, mobile, qualification, specialization, clinicName,
      clinicAddress, clinicHours = "", registrationNumber = "", password
    } = req.body;
    if (![name, email, mobile, clinicName, clinicAddress, password].every(v => typeof v === "string" && v.trim())) {
      return res.status(400).json({ message: "Please complete all required fields." });
    }
    if ([clinicHours, registrationNumber].some(value => typeof value !== "string")) {
      return res.status(400).json({ message: "Clinic header details must be text." });
    }
    if (clinicName.trim().length > 120 || clinicAddress.trim().length > 500 ||
        clinicHours.trim().length > 100 || registrationNumber.trim().length > 60) {
      return res.status(400).json({ message: "Clinic header details exceed the allowed limits." });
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
      clinicAddress: clinicAddress.trim(),
      clinicHours: clinicHours.trim(),
      registrationNumber: registrationNumber.trim(),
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

router.get("/profile", auth, (req, res) => {
  res.json(publicDoctor(req.doctor));
});

router.put("/profile", auth, async (req, res) => {
  try {
    const {
      name, email, mobile, qualification, specialization, clinicName,
      clinicAddress, clinicHours, registrationNumber
    } = req.body || {};
    const values = [
      name, email, mobile, qualification, specialization, clinicName,
      clinicAddress, clinicHours, registrationNumber
    ];
    if (values.some(value => typeof value !== "string")) {
      return res.status(400).json({ message: "All profile details must be text." });
    }
    if (![name, email, mobile, clinicName, clinicAddress].every(value => value.trim())) {
      return res.status(400).json({ message: "Doctor name, email, mobile, clinic name and address are required." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (name.trim().length > 100 || email.trim().length > 254 || mobile.trim().length > 40 ||
        qualification.trim().length > 160 || specialization.trim().length > 160 ||
        clinicName.trim().length > 120 ||
        clinicAddress.trim().length > 500 || clinicHours.trim().length > 100 ||
        registrationNumber.trim().length > 60) {
      return res.status(400).json({ message: "Profile details exceed the allowed limits." });
    }

    const doctor = await Doctor.findByIdAndUpdate(
      req.doctor._id,
      {
        $set: {
          name: name.trim(),
          email: email.trim().toLowerCase(),
          mobile: mobile.trim(),
          qualification: qualification.trim(),
          specialization: specialization.trim(),
          clinicName: clinicName.trim(),
          clinicAddress: clinicAddress.trim(),
          clinicHours: clinicHours.trim(),
          registrationNumber: registrationNumber.trim()
        }
      },
      { new: true, runValidators: true }
    );
    if (!doctor) return res.status(404).json({ message: "Doctor account not found." });
    res.json(publicDoctor(doctor));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That email address is already in use." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Profile details are invalid." });
    console.error("Doctor profile update error:", error);
    res.status(500).json({ message: "Could not update your profile." });
  }
});

router.delete("/account", auth, async (req, res) => {
  try {
    const { password, confirmation } = req.body || {};
    if (typeof password !== "string" || !password ||
        confirmation !== "DELETE") {
      return res.status(400).json({ message: "Enter your password and type DELETE to confirm." });
    }

    const doctor = await Doctor.findById(req.doctor._id).select("+passwordHash");
    if (!doctor) return res.status(404).json({ message: "Doctor account not found." });
    if (!(await bcrypt.compare(password, doctor.passwordHash))) {
      return res.status(403).json({ message: "The password is incorrect." });
    }

    // Keep the account available for a retry if any part of the cascade fails.
    await Prescription.deleteMany({ clinicId: doctor.clinicId });
    await Patient.deleteMany({ clinicId: doctor.clinicId });
    const result = await Doctor.deleteOne({ _id: doctor._id, clinicId: doctor.clinicId });
    if (result.deletedCount !== 1) {
      return res.status(404).json({ message: "Doctor account was not found after clinic records were removed." });
    }

    res.json({ message: "Doctor account and clinic records deleted." });
  } catch (error) {
    console.error("Doctor account deletion error:", error);
    res.status(500).json({
      message: "Could not finish deleting your account and clinic records. Please retry; some records may already have been removed."
    });
  }
});

router.put("/clinic-profile", auth, async (req, res) => {
  try {
    const {
      clinicName, clinicAddress, clinicHours = "", registrationNumber = ""
    } = req.body || {};
    if (![clinicName, clinicAddress].every(value => typeof value === "string" && value.trim())) {
      return res.status(400).json({ message: "Clinic name and address are required." });
    }
    if ([clinicHours, registrationNumber].some(value => typeof value !== "string")) {
      return res.status(400).json({ message: "Clinic header details must be text." });
    }
    if (clinicName.trim().length > 120 || clinicAddress.trim().length > 500 ||
        clinicHours.trim().length > 100 || registrationNumber.trim().length > 60) {
      return res.status(400).json({ message: "Clinic header details exceed the allowed limits." });
    }
    const doctor = await Doctor.findByIdAndUpdate(
      req.doctor._id,
      {
        $set: {
          clinicName: clinicName.trim(),
          clinicAddress: clinicAddress.trim(),
          clinicHours: clinicHours.trim(),
          registrationNumber: registrationNumber.trim()
        }
      },
      { new: true, runValidators: true }
    );
    if (!doctor) return res.status(404).json({ message: "Doctor account not found." });
    res.json(publicDoctor(doctor));
  } catch (error) {
    console.error("Clinic profile update error:", error);
    res.status(500).json({ message: "Could not save clinic header details." });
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
