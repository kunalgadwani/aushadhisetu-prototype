const express = require("express");
const Patient = require("../models/Patient");
const Appointment = require("../models/Appointment");
const Prescription = require("../models/Prescription");
const PanchakarmaSession = require("../models/PanchakarmaSession");
const auth = require("../middleware/auth");
const parikshaCatalog = require("../../data/pariksha.json");

const router = express.Router();
router.use(auth);
function validateParikshaDetails(details) {
  const sections = Object.keys(parikshaCatalog);
  if (!details || typeof details !== "object" || Array.isArray(details) ||
      Object.keys(details).some(section => !sections.includes(section))) {
    return null;
  }

  const validatedDetails = {};
  for (const section of sections) {
    const sectionDetails = Object.prototype.hasOwnProperty.call(details, section)
      ? details[section]
      : {};
    const rows = parikshaCatalog[section].rows;
    if (!sectionDetails || typeof sectionDetails !== "object" || Array.isArray(sectionDetails)) {
      return null;
    }
    const parameters = new Set(rows.map(row => row.parameter));
    if (Object.keys(sectionDetails).some(parameter => !parameters.has(parameter))) {
      return null;
    }

    validatedDetails[section] = {};
    for (const row of rows) {
      const value = sectionDetails[row.parameter] ?? "";
      if (typeof value !== "string" || (value !== "" && !row.values.includes(value))) return null;
      validatedDetails[section][row.parameter] = value;
    }
  }
  return validatedDetails;
}

function calculateAge(dateOfBirth) {
  const birthDate = new Date(dateOfBirth);
  const today = new Date();
  let age = today.getFullYear() - birthDate.getUTCFullYear();
  if (today.getMonth() < birthDate.getUTCMonth() ||
      (today.getMonth() === birthDate.getUTCMonth() && today.getDate() < birthDate.getUTCDate())) {
    age--;
  }
  return age;
}

function parseDateOfBirth(value) {
  if (typeof value !== "string") return { error: "Enter the birthdate as DD/MM/YYYY." };
  const trimmedValue = value.trim();
  if (!trimmedValue) return { date: null };
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(trimmedValue);
  if (!match) return { error: "Enter the birthdate as DD/MM/YYYY." };

  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCFullYear(year);
  if (date.getUTCDate() !== day || date.getUTCMonth() !== month - 1 ||
      date.getUTCFullYear() !== year) {
    return { error: "Enter a valid calendar date for the birthdate." };
  }

  const today = new Date();
  const todayAtMidnight = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (date.getTime() > todayAtMidnight) return { error: "Birthdate cannot be in the future." };
  if (calculateAge(date) > 120) return { error: "Birthdate must be within the last 120 years." };
  return { date };
}

function parseLegacyAge(value) {
  const ageValue = typeof value === "string" ? value.trim() : value;
  if (ageValue == null || ageValue === "") return { age: null };
  if (typeof ageValue !== "number" && typeof ageValue !== "string") {
    return { error: "Enter a valid age." };
  }
  const age = Number(ageValue);
  if (!Number.isInteger(age) || age < 0 || age > 120) {
    return { error: "Age must be a whole number between 0 and 120." };
  }
  return { age };
}

function patientResponse(patient, role = "doctor") {
  const result = typeof patient.toObject === "function" ? patient.toObject() : patient;
  const age = result.dateOfBirth ? calculateAge(result.dateOfBirth) : result.age ?? null;
  if (role === "receptionist") {
    return {
      _id: result._id,
      name: result.name,
      dateOfBirth: result.dateOfBirth || null,
      age,
      gender: result.gender || "",
      mobile: result.mobile || ""
    };
  }
  const patientDetails = { ...result };
  delete patientDetails.billSequence;
  delete patientDetails.pariksha;
  return { ...patientDetails, age };
}

router.get("/", async (req, res) => {
  try {
    const patients = await Patient.find({ clinicId: req.doctor.clinicId }).sort({ createdAt: -1 }).lean();
    res.json(patients.map(patient => patientResponse(patient, req.userRole)));
  } catch (error) {
    res.status(500).json({ message: "Could not load patients." });
  }
});

router.post("/", async (req, res) => {
  try {
    if (req.userRole === "receptionist") {
      const body = req.body || {};
      const allowed = ["name", "dateOfBirth", "age", "gender", "mobile"];
      if (Object.keys(body).some(key => !allowed.includes(key))) {
        return res.status(403).json({ message: "Receptionists may only submit name, age, date of birth, gender and mobile number." });
      }
      if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100) {
        return res.status(400).json({ message: "Enter a patient name (up to 100 characters)." });
      }
      if (body.dateOfBirth != null && typeof body.dateOfBirth !== "string") {
        return res.status(400).json({ message: "Enter the birthdate as DD/MM/YYYY." });
      }
      if (body.gender != null && !["", "Male", "Female", "Other"].includes(body.gender)) {
        return res.status(400).json({ message: "Select a valid gender." });
      }
      if (body.mobile != null && (typeof body.mobile !== "string" || body.mobile.trim().length > 30)) {
        return res.status(400).json({ message: "Enter a valid mobile number (up to 30 characters)." });
      }
      req.body = {
        name: body.name.trim(),
        dateOfBirth: body.dateOfBirth || "",
        age: body.age,
        gender: body.gender || "",
        mobile: (body.mobile || "").trim(),
        address: "",
        pastHistoryDisease: "",
        pastHistory: "",
        familyHistoryDisease: "",
        familyHistory: "",
        menstrualObstetricalHistory: "",
        notes: ""
      };
    }
    const {
      name, patientNumber, dateOfBirth = "", age, gender, mobile = "", address = "",
      pastHistoryDisease = "", pastHistory = "", familyHistoryDisease = "",
      familyHistory = "", menstrualObstetricalHistory = "", notes = ""
    } = req.body || {};
    const birthDateResult = parseDateOfBirth(dateOfBirth);
    if (birthDateResult.error) return res.status(400).json({ message: birthDateResult.error });
    const legacyAgeResult = birthDateResult.date ? { age: null } : parseLegacyAge(age);
    if (legacyAgeResult.error) return res.status(400).json({ message: legacyAgeResult.error });
    if (typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Patient name is required." });
    }
    if ([pastHistoryDisease, pastHistory, familyHistoryDisease, familyHistory, menstrualObstetricalHistory].some(value => typeof value !== "string")) {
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
      dateOfBirth: birthDateResult.date,
      age: legacyAgeResult.age,
      gender: gender || "",
      mobile,
      address,
      pastHistoryDisease,
      pastHistory,
      familyHistoryDisease,
      familyHistory,
      menstrualObstetricalHistory: gender === "Female" ? menstrualObstetricalHistory : "",
      notes
    });
    res.status(201).json(patientResponse(patient, req.userRole));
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
    if (req.userRole === "receptionist") {
      const allowed = ["name", "dateOfBirth", "age", "gender", "mobile"];
      if (Object.keys(body).some(key => !allowed.includes(key))) {
        return res.status(403).json({ message: "Receptionists may only edit name, age, date of birth, gender and mobile number." });
      }
      if (typeof body.name !== "string" || !body.name.trim() || body.name.trim().length > 100 ||
          (body.mobile != null && typeof body.mobile !== "string") ||
          (body.gender != null && !["", "Male", "Female", "Other"].includes(body.gender))) {
        return res.status(400).json({ message: "Enter valid patient details." });
      }
      const birthDateResult = Object.prototype.hasOwnProperty.call(body, "dateOfBirth")
        ? parseDateOfBirth(body.dateOfBirth || "")
        : null;
      if (birthDateResult?.error) return res.status(400).json({ message: birthDateResult.error });
      const legacyAgeResult = !birthDateResult?.date && Object.prototype.hasOwnProperty.call(body, "age")
        ? parseLegacyAge(body.age)
        : null;
      if (legacyAgeResult?.error) return res.status(400).json({ message: legacyAgeResult.error });
      const update = {
        $set: {
          name: body.name.trim(),
          gender: body.gender || "",
          mobile: (body.mobile || "").trim()
        }
      };
      if (birthDateResult) {
        if (birthDateResult.date) {
          update.$set.dateOfBirth = birthDateResult.date;
          update.$unset = { age: "" };
        } else {
          update.$unset = { dateOfBirth: "" };
          if (legacyAgeResult) update.$set.age = legacyAgeResult.age;
        }
      } else if (legacyAgeResult) {
        update.$set.age = legacyAgeResult.age;
        update.$unset = { dateOfBirth: "" };
      }
      const patient = await Patient.findOneAndUpdate(
        { _id: req.params.id, clinicId: req.doctor.clinicId },
        update,
        { new: true, runValidators: true }
      );
      if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });
      return res.json(patientResponse(patient, "receptionist"));
    }
    const {
      name, patientNumber, dateOfBirth, age, gender = "", mobile = "", address = "",
      pastHistoryDisease = "", pastHistory = "", familyHistoryDisease = "",
      familyHistory = "", menstrualObstetricalHistory = "", notes = ""
    } = body;
    const birthDateProvided = Object.prototype.hasOwnProperty.call(body, "dateOfBirth");
    const ageProvided = Object.prototype.hasOwnProperty.call(body, "age");
    const birthDateResult = birthDateProvided ? parseDateOfBirth(dateOfBirth) : null;
    if (birthDateResult && birthDateResult.error) {
      return res.status(400).json({ message: birthDateResult.error });
    }
    const legacyAgeResult = ageProvided && !birthDateResult?.date ? parseLegacyAge(age) : null;
    if (legacyAgeResult && legacyAgeResult.error) {
      return res.status(400).json({ message: legacyAgeResult.error });
    }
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
    if ([gender, mobile, address, pastHistoryDisease, pastHistory, familyHistoryDisease, familyHistory, menstrualObstetricalHistory, notes].some(value => typeof value !== "string")) {
      return res.status(400).json({ message: "Invalid patient details." });
    }
    if (!["", "Male", "Female", "Other"].includes(gender)) {
      return res.status(400).json({ message: "Select a valid gender." });
    }

    let patientNumberChanged = false;
    if (patientNumberProvided) {
      const currentPatient = await Patient.findOne({
        _id: req.params.id,
        clinicId: req.doctor.clinicId
      }).select("patientNumber");
      if (!currentPatient) return res.status(404).json({ message: "Patient not found." });
      patientNumberChanged = currentPatient.patientNumber !== normalizedPatientNumber;
      if (patientNumberChanged && await Prescription.exists({
        patient: req.params.id,
        clinicId: req.doctor.clinicId,
        "bill.billNumber": { $exists: true }
      })) {
        return res.status(409).json({ message: "Patient ID cannot be changed while a visit has a recorded bill." });
      }
    }

    const changes = {
      name: name.trim(),
      gender,
      mobile,
      address,
      pastHistoryDisease,
      pastHistory,
      familyHistoryDisease,
      familyHistory,
      menstrualObstetricalHistory: gender === "Female" ? menstrualObstetricalHistory : "",
      notes
    };
    if (patientNumberProvided) changes.patientNumber = normalizedPatientNumber;
    const update = { $set: changes };
    if (birthDateProvided) {
      if (birthDateResult.date) {
        update.$set.dateOfBirth = birthDateResult.date;
        update.$unset = { age: "" };
      } else {
        update.$unset = { dateOfBirth: "" };
        if (ageProvided) update.$set.age = legacyAgeResult.age;
      }
    } else if (ageProvided) {
      update.$set.age = legacyAgeResult.age;
      update.$unset = { dateOfBirth: "" };
    }
    const patientFilter = { _id: req.params.id, clinicId: req.doctor.clinicId };
    const patient = await Patient.findOneAndUpdate(
      patientFilter,
      update,
      { new: true, runValidators: true }
    );
    if (!patient) {
      const exists = await Patient.exists({ _id: req.params.id, clinicId: req.doctor.clinicId });
      if (!exists) return res.status(404).json({ message: "Patient not found." });
      return res.status(409).json({ message: "Patient details changed while being saved. Refresh and try again." });
    }
    res.json(patientResponse(patient));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "That patient ID is already in use in your clinic." });
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID or details." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Patient details exceed the allowed limits." });
    console.error("Patient update error:", error);
    res.status(500).json({ message: "Could not update patient." });
  }
});

router.delete("/:id", async (req, res) => {
  if (req.userRole === "receptionist") return res.status(403).json({ message: "Receptionists cannot delete patients." });
  try {
    const patient = await Patient.findOne({ _id: req.params.id, clinicId: req.doctor.clinicId }).select("_id");
    if (!patient) return res.status(404).json({ message: "Patient not found." });

    const [hasPrescriptions, hasAppointments] = await Promise.all([
      Prescription.exists({ patient: patient._id, clinicId: req.doctor.clinicId }),
      Appointment.exists({ patient: patient._id, clinicId: req.doctor.clinicId })
    ]);
    if (hasPrescriptions) {
      return res.status(409).json({ message: "This patient has saved visits or bills and cannot be deleted." });
    }
    if (hasAppointments) {
      return res.status(409).json({ message: "This patient has appointments and cannot be deleted." });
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
    res.json(patientResponse(patient, req.userRole));
  } catch (error) {
    res.status(400).json({ message: "Invalid patient ID." });
  }
});

router.get("/:id/pariksha", async (req, res) => {
  if (req.userRole === "receptionist") return res.status(403).json({ message: "Clinical history is available to the doctor only." });
  try {
    const patient = await Patient.findOne({
      _id: req.params.id,
      clinicId: req.doctor.clinicId
    }).select("pariksha").lean();
    if (!patient) return res.status(404).json({ message: "Patient not found." });
    res.json(patient.pariksha || null);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID." });
    console.error("Patient Pariksha load error:", error);
    res.status(500).json({ message: "Could not load Pariksha details." });
  }
});

router.put("/:id/pariksha", async (req, res) => {
  if (req.userRole === "receptionist") return res.status(403).json({ message: "Clinical history is available to the doctor only." });
  const pariksha = validateParikshaDetails(req.body);
  if (!pariksha) {
    return res.status(400).json({ message: "Select one valid value for every Pariksha parameter." });
  }
  try {
    const patient = await Patient.findOneAndUpdate(
      { _id: req.params.id, clinicId: req.doctor.clinicId },
      { $set: { pariksha } },
      { new: true, runValidators: true }
    ).select("pariksha").lean();
    if (!patient) return res.status(404).json({ message: "Patient not found." });
    res.json(patient.pariksha);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID." });
    console.error("Patient Pariksha save error:", error);
    res.status(500).json({ message: "Could not save Pariksha details." });
  }
});

router.get("/:id/prescriptions", async (req, res) => {
  if (req.userRole === "receptionist") return res.status(403).json({ message: "Visit and prescription history is available to the doctor only." });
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

router.get("/:id/sessions", async (req, res) => {
  if (req.userRole === "receptionist") return res.status(403).json({ message: "Use the Panchakarma workspace to view scheduled sessions." });
  try {
    const patient = await Patient.findOne({
      _id: req.params.id,
      clinicId: req.doctor.clinicId
    }).select("_id");
    if (!patient) return res.status(404).json({ message: "Patient not found." });

    const sessions = await PanchakarmaSession.find({
      patient: patient._id,
      clinicId: req.doctor.clinicId
    })
      .select("startDate endDate sessionDays billRecord createdAt")
      .sort({ startDate: -1, createdAt: -1 })
      .lean();
    res.json(sessions);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID." });
    console.error("Patient Panchakarma session history error:", error);
    res.status(500).json({ message: "Could not load patient sessions." });
  }
});

module.exports = router;
