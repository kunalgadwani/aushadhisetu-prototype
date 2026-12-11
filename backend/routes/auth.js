const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const Doctor = require("../models/Doctor");
const Receptionist = require("../models/Receptionist");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const Medicine = require("../models/Medicine");
const auth = require("../middleware/auth");

const router = express.Router();
const CURRENT_TERMS_VERSION = "2026-12-10";
const CURRENT_PRIVACY_VERSION = "2026-12-10";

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

async function findSmallestAvailableReceptionistId() {
  const receptionistIds = new Set(await Receptionist.distinct("receptionistId"));
  for (let sequence = 1; ; sequence++) {
    const receptionistId = `REC-${String(sequence).padStart(6, "0")}`;
    if (!receptionistIds.has(receptionistId)) return receptionistId;
  }
}

function makeToken(doctor) {
  return jwt.sign({ doctorId: doctor._id, role: "doctor" }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "1d"
  });
}

function publicReceptionist(receptionist) {
  return {
    id: receptionist._id,
    receptionistId: receptionist.receptionistId,
    name: receptionist.name,
    age: receptionist.age,
    gender: receptionist.gender,
    education: receptionist.education,
    username: receptionist.username
  };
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
      clinicAddress, clinicHours = "", registrationNumber = "", password,
      legalAcceptance, termsVersion, privacyVersion
    } = req.body;
    if (![name, email, mobile, clinicName, clinicAddress, password].every(v => typeof v === "string" && v.trim())) {
      return res.status(400).json({ message: "Please complete all required fields." });
    }
    if ([clinicHours, registrationNumber].some(value => typeof value !== "string")) {
      return res.status(400).json({ message: "Clinic header details must be text." });
    }
    if (clinicName.trim().length > 120 || clinicAddress.trim().length > 500 ||
        clinicHours.trim().length > 500 || registrationNumber.trim().length > 60) {
      return res.status(400).json({ message: "Clinic header details exceed the allowed limits." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    if (legalAcceptance !== true || termsVersion !== CURRENT_TERMS_VERSION || privacyVersion !== CURRENT_PRIVACY_VERSION) {
      return res.status(400).json({ message: "You must accept the current Terms and Conditions and acknowledge the current Privacy Policy before creating a doctor account." });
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
      legalAcceptance: {
        termsVersion: CURRENT_TERMS_VERSION,
        privacyVersion: CURRENT_PRIVACY_VERSION,
        acceptedAt: new Date()
      },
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
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can access profile settings." });
  res.json(publicDoctor(req.doctor));
});

router.get("/receptionists", auth, async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can manage receptionists." });
  try {
    const receptionists = await Receptionist.find({ doctor: req.doctor._id })
      .sort({ createdAt: -1 })
      .lean();
    res.json(receptionists.map(publicReceptionist));
  } catch (error) {
    console.error("Receptionist list error:", error);
    res.status(500).json({ message: "Could not load receptionists." });
  }
});

router.post("/receptionists", auth, async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can add receptionists." });
  try {
    const { receptionistId = "", name, age, gender, education = "", username, password } = req.body || {};
    if (![name, gender, username, password].every(value => typeof value === "string" && value.trim()) ||
        typeof age !== "number" || !Number.isInteger(age) ||
        typeof receptionistId !== "string" ||
        typeof education !== "string") {
      return res.status(400).json({ message: "Complete the required receptionist details." });
    }
    if (name.trim().length > 100 || age < 16 || age > 100 ||
        education.trim().length > 160) {
      return res.status(400).json({ message: "Receptionist details exceed the allowed limits." });
    }
    if (!["female", "male", "non-binary", "prefer-not-to-say"].includes(gender)) {
      return res.status(400).json({ message: "Choose a valid gender." });
    }
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username.trim())) {
      return res.status(400).json({ message: "Username must be 3–32 characters using letters, numbers, dots, underscores or hyphens." });
    }
    if (receptionistId.trim() && !/^[a-zA-Z0-9._-]{3,40}$/.test(receptionistId.trim())) {
      return res.status(400).json({ message: "Receptionist ID must be 3–40 characters using letters, numbers, dots, underscores or hyphens." });
    }
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ message: "Password must contain 8–128 characters." });
    }

    const normalizedReceptionistId = receptionistId.trim().toUpperCase();
    const passwordHash = await bcrypt.hash(password, 12);
    for (let attempt = 0; attempt < 5; attempt++) {
      const generatedId = normalizedReceptionistId || await findSmallestAvailableReceptionistId();
      try {
        const receptionist = await Receptionist.create({
          doctor: req.doctor._id,
          clinicId: req.doctor.clinicId,
          receptionistId: generatedId,
          name: name.trim(),
          age,
          gender,
          education: education.trim(),
          username: username.trim().toLowerCase(),
          passwordHash
        });
        return res.status(201).json(publicReceptionist(receptionist));
      } catch (error) {
        if (error.code !== 11000) throw error;
        const field = duplicateKeyField(error);
        if (field === "receptionistId" && !normalizedReceptionistId) continue;
        if (field === "receptionistId") return res.status(409).json({ message: "That receptionist ID is already in use." });
        if (field === "username") return res.status(409).json({ message: "That username is already in use." });
        throw error;
      }
    }
    return res.status(503).json({ message: "Could not generate a unique receptionist ID. Please try again." });
  } catch (error) {
    if (error.name === "ValidationError") return res.status(400).json({ message: "Receptionist details are invalid." });
    console.error("Receptionist creation error:", error);
    res.status(500).json({ message: "Could not add receptionist." });
  }
});

router.put("/receptionists/:id", auth, async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can manage receptionists." });
  try {
    const { receptionistId, name, age, gender, education = "", username, password } = req.body || {};
    if (![receptionistId, name, gender, username, education].every(value => typeof value === "string") ||
        typeof age !== "number" || !Number.isInteger(age) ||
        (password !== undefined && typeof password !== "string")) {
      return res.status(400).json({ message: "Enter valid receptionist details." });
    }
    if (!receptionistId.trim() || !/^[a-zA-Z0-9._-]{3,40}$/.test(receptionistId.trim()) ||
        !name.trim() || name.trim().length > 100 || age < 16 || age > 100 ||
        education.trim().length > 160 ||
        !["female", "male", "non-binary", "prefer-not-to-say"].includes(gender) ||
        !/^[a-zA-Z0-9._-]{3,32}$/.test(username.trim())) {
      return res.status(400).json({ message: "Check the receptionist ID, name, age, gender, education and username." });
    }
    if (password !== undefined && password !== "" && (password.length < 8 || password.length > 128)) {
      return res.status(400).json({ message: "A new password must contain 8–128 characters." });
    }
    const receptionist = await Receptionist.findOne({ _id: req.params.id, doctor: req.doctor._id });
    if (!receptionist) return res.status(404).json({ message: "Receptionist not found." });
    receptionist.receptionistId = receptionistId.trim().toUpperCase();
    receptionist.name = name.trim();
    receptionist.age = age;
    receptionist.gender = gender;
    receptionist.education = education.trim();
    receptionist.username = username.trim().toLowerCase();
    if (password) receptionist.passwordHash = await bcrypt.hash(password, 12);
    await receptionist.save();
    res.json(publicReceptionist(receptionist));
  } catch (error) {
    if (error.code === 11000) {
      const field = duplicateKeyField(error);
      return res.status(409).json({ message: field === "username" ? "That username is already in use." : "That receptionist ID is already in use." });
    }
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid receptionist ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Receptionist details are invalid." });
    console.error("Receptionist update error:", error);
    res.status(500).json({ message: "Could not update receptionist." });
  }
});

router.delete("/receptionists/:id", auth, async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can manage receptionists." });
  try {
    const result = await Receptionist.deleteOne({ _id: req.params.id, doctor: req.doctor._id });
    if (result.deletedCount !== 1) return res.status(404).json({ message: "Receptionist not found." });
    res.json({ message: "Receptionist deleted." });
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid receptionist ID." });
    console.error("Receptionist deletion error:", error);
    res.status(500).json({ message: "Could not delete receptionist." });
  }
});

router.put("/profile", auth, async (req, res) => {
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can update profile settings." });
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
        clinicAddress.trim().length > 500 || clinicHours.trim().length > 500 ||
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
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can delete the clinic account." });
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
    await Medicine.deleteMany({ clinicId: doctor.clinicId });
    await Patient.deleteMany({ clinicId: doctor.clinicId });
    await Receptionist.deleteMany({ doctor: doctor._id });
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
  if (req.userRole !== "doctor") return res.status(403).json({ message: "Only the doctor can update clinic settings." });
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
        clinicHours.trim().length > 500 || registrationNumber.trim().length > 60) {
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

router.post("/receptionist-login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (typeof username !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Enter your username and password." });
    }
    const receptionist = await Receptionist.findOne({ username: username.trim().toLowerCase() })
      .select("+passwordHash");
    if (!receptionist || !(await bcrypt.compare(password, receptionist.passwordHash))) {
      return res.status(401).json({ message: "Incorrect username or password." });
    }
    const doctor = await Doctor.findById(receptionist.doctor).select(
      "_id name email mobile qualification specialization clinicId clinicName clinicAddress clinicHours registrationNumber"
    );
    if (!doctor) return res.status(401).json({ message: "Clinic account not found. Please contact your doctor." });
    const token = jwt.sign({
      doctorId: doctor._id,
      receptionistId: receptionist._id,
      role: "receptionist"
    }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "1d"
    });
    res.json({ token, doctor: publicDoctor(doctor), receptionist: publicReceptionist(receptionist) });
  } catch (error) {
    console.error("Receptionist login error:", error);
    res.status(500).json({ message: "Could not log in. Please try again." });
  }
});

module.exports = router;
