const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const PanchakarmaSession = require("../models/PanchakarmaSession");
const auth = require("../middleware/auth");
const { saveWithNextBillNumber } = require("../utils/billNumbers");

const router = express.Router();
router.use(auth);

function receptionistSessionPatient(patient) {
  if (!patient || typeof patient !== "object") return patient;
  const age = patient.dateOfBirth ? (() => { const birth = new Date(patient.dateOfBirth); const now = new Date(); let years = now.getFullYear() - birth.getUTCFullYear(); if (now.getMonth() < birth.getUTCMonth() || (now.getMonth() === birth.getUTCMonth() && now.getDate() < birth.getUTCDate())) years--; return years; })() : patient.age ?? null;
  return { _id: patient._id, name: patient.name, dateOfBirth: patient.dateOfBirth || null, age, gender: patient.gender || "", mobile: patient.mobile || "" };
}

function receptionistSessionResponse(session) {
  if (session?.patient) session.patient = receptionistSessionPatient(session.patient);
  return session;
}

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? date : null;
}
function validAmount(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 &&
    value <= 1000000000 && Math.abs(value * 100 - Math.round(value * 100)) < 1e-8;
}
function normalizeSession(body) {
  if (!body || typeof body.patientId !== "string" || !body.patientId) return { error: "Select a patient." };
  const startDate = parseDate(body.startDate);
  const endDate = parseDate(body.endDate);
  if (!startDate || !endDate || startDate > endDate) return { error: "Choose a valid start and end date." };
  if (!Array.isArray(body.sessionDays) || !body.sessionDays.length || body.sessionDays.length > 120) {
    return { error: "Select at least one session date." };
  }
  const seenDates = new Set();
  const sessionDays = [];
  let therapyEntryCount = 0;
  for (const day of body.sessionDays) {
    const date = parseDate(day?.date);
    if (!date || date < startDate || date > endDate || seenDates.has(day.date)) {
      return { error: "Session dates must be unique and within the selected date range." };
    }
    seenDates.add(day.date);
    if (!Array.isArray(day.therapies) || !day.therapies.length || day.therapies.length > 30) {
      return { error: "Add at least one therapy for every selected date." };
    }
    therapyEntryCount += day.therapies.length;
    if (therapyEntryCount > 100) return { error: "A session can contain up to 100 therapy entries so its bill can be generated." };
    const therapies = [];
    for (const therapy of day.therapies) {
      if (typeof therapy?.therapyName !== "string" || !therapy.therapyName.trim() ||
          therapy.therapyName.trim().length > 150 ||
          typeof therapy.time !== "string" || !therapy.time.trim() || therapy.time.length > 30 ||
          (therapy.therapistId != null && typeof therapy.therapistId !== "string") ||
          (therapy.therapistId || "").length > 80 || !validAmount(therapy.charges)) {
        return { error: "Complete every therapy name, time, therapist ID and valid charge." };
      }
      therapies.push({
        therapyName: therapy.therapyName.trim(),
        time: therapy.time.trim(),
        therapistId: (therapy.therapistId || "").trim(),
        charges: therapy.charges
      });
    }
    sessionDays.push({ date, therapies });
  }
  sessionDays.sort((a, b) => a.date - b.date);
  return { fields: { startDate, endDate, sessionDays } };
}

router.get("/", async (req, res) => {
  try {
    const sessions = await PanchakarmaSession.find({ clinicId: req.doctor.clinicId })
      .populate("patient", "name patientNumber dateOfBirth age gender mobile address")
      .sort({ createdAt: -1 }).lean();
    res.json(sessions.filter(item => item.patient).map(item => req.userRole === "receptionist" ? receptionistSessionResponse(item) : item));
  } catch (error) {
    console.error("Panchakarma session list error:", error);
    res.status(500).json({ message: "Could not load Panchakarma sessions." });
  }
});

router.post("/", async (req, res) => {
  let createdBillId = null;
  try {
    const normalized = normalizeSession(req.body);
    if (normalized.error) return res.status(400).json({ message: normalized.error });
    const patient = await Patient.findOne({
      _id: req.body.patientId, clinicId: req.doctor.clinicId
    }).select("_id patientNumber");
    if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });

    const billItems = normalized.fields.sessionDays.flatMap(day => day.therapies.map((therapy, index) => ({
      name: therapy.therapyName,
      details: `${day.date.toISOString().slice(0, 10)} · ${therapy.time}${therapy.therapistId ? ` · Therapist: ${therapy.therapistId}` : ""}`,
      price: therapy.charges
    })));
    const { record: billRecord, collision } = await saveWithNextBillNumber({
      clinicId: req.doctor.clinicId,
      patientId: patient._id,
      patientNumber: patient.patientNumber,
      save: billNumber => Prescription.create({
        clinicId: req.doctor.clinicId,
        patient: patient._id,
        recordType: "bill",
        visitDate: normalized.fields.startDate,
        bill: {
          billNumber,
          diagnosis: "Panchakarma therapy session",
          diagnosisFee: 0,
          medicineItems: billItems,
          issuedAt: new Date()
        }
      })
    });
    if (!billRecord) return res.status(409).json({
      message: collision ? "Could not assign a unique bill number. Please try again." : "Could not create the session bill."
    });
    createdBillId = billRecord._id;

    const session = await PanchakarmaSession.create({
      clinicId: req.doctor.clinicId,
      patient: patient._id,
      ...normalized.fields,
      billRecord: billRecord._id
    });
    await session.populate("patient", "name patientNumber dateOfBirth age gender mobile address");
    if (req.userRole === "receptionist") receptionistSessionResponse(session);
    res.status(201).json({ session, bill: await billRecord.populate("patient", req.userRole === "receptionist" ? "name" : "name patientNumber") });
  } catch (error) {
    if (createdBillId) await Prescription.deleteOne({ _id: createdBillId, clinicId: req.doctor.clinicId }).catch(() => {});
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Session details are invalid." });
    console.error("Panchakarma session create error:", error);
    res.status(500).json({ message: "Could not save this Panchakarma session." });
  }
});

module.exports = router;
