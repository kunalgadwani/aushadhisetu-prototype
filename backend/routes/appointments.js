const express = require("express");
const Appointment = require("../models/Appointment");
const PanchakarmaSession = require("../models/PanchakarmaSession");
const Patient = require("../models/Patient");
const auth = require("../middleware/auth");

const router = express.Router();
router.use(auth);
router.use((req, res, next) => req.userRole === "doctor" ? next() : res.status(403).json({ message: "This section is available to doctors only." }));

function clinicToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const part = type => parts.find(item => item.type === type).value;
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function appointmentFields(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Appointment details are required." };
  }
  const { scheduledDate, type, notes = "" } = body;
  if (typeof scheduledDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(scheduledDate)) {
    return { error: "Select a valid appointment date." };
  }
  const parsedDate = new Date(`${scheduledDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== scheduledDate) {
    return { error: "Select a valid appointment date." };
  }
  if (scheduledDate < clinicToday()) {
    return { error: "Appointment date cannot be in the past." };
  }
  if (!["appointment", "session"].includes(type)) {
    return { error: "Select appointment or session." };
  }
  if (typeof notes !== "string" || notes.length > 1000) {
    return { error: "Appointment notes cannot exceed 1000 characters." };
  }
  return { fields: { scheduledDate, type, notes: notes.trim() } };
}

router.get("/", async (req, res) => {
  try {
    const clinicId = req.doctor.clinicId;
    const today = clinicToday();
    const [pastAppointments, upcomingAppointments, upcomingPanchakarmaSessions] = await Promise.all([
      Appointment.find({ clinicId, scheduledDate: { $lt: today } })
        .populate("patient", "name patientNumber")
        .sort({ scheduledDate: -1 })
        .limit(10)
        .lean(),
      Appointment.find({ clinicId, scheduledDate: { $gte: today } })
        .populate("patient", "name patientNumber")
        .sort({ scheduledDate: 1, createdAt: 1 })
        .limit(50).lean(),
      PanchakarmaSession.find({
        clinicId,
        "sessionDays.date": { $gte: new Date(`${today}T00:00:00.000Z`) }
      })
        .select("patient sessionDays")
        .populate("patient", "name patientNumber")
        .lean()
    ]);
    const panchakarmaVisits = upcomingPanchakarmaSessions
      .filter(session => session.patient)
      .flatMap(session => (session.sessionDays || [])
        .filter(day => day.date && day.date.toISOString().slice(0, 10) >= today)
        .map(day => {
          const scheduledDate = day.date.toISOString().slice(0, 10);
          return {
            _id: `panchakarma:${session._id}:${scheduledDate}`,
            source: "panchakarma",
            sessionId: String(session._id),
            scheduledDate,
            type: "session",
            patient: session.patient,
            therapies: (day.therapies || []).map(({ therapyName, time, therapistId }) => ({
              therapyName,
              time,
              therapistId
            }))
          };
        }));
    const upcomingVisits = [...upcomingAppointments, ...panchakarmaVisits]
      .sort((first, second) => first.scheduledDate.localeCompare(second.scheduledDate))
      .slice(0, 50);
    res.json([...pastAppointments, ...upcomingVisits]);
  } catch (error) {
    console.error("Appointment list error:", error);
    res.status(500).json({ message: "Could not load upcoming appointments." });
  }
});

router.post("/", async (req, res) => {
  try {
    const { patientId } = req.body || {};
    if (typeof patientId !== "string" || !patientId) {
      return res.status(400).json({ message: "Select a patient for this appointment." });
    }
    const result = appointmentFields(req.body);
    if (result.error) return res.status(400).json({ message: result.error });

    const patient = await Patient.findOne({ _id: patientId, clinicId: req.doctor.clinicId }).select("_id");
    if (!patient) return res.status(404).json({ message: "Patient not found." });

    const appointment = await Appointment.create({
      clinicId: req.doctor.clinicId,
      patient: patient._id,
      ...result.fields
    });
    await appointment.populate("patient", "name patientNumber");
    res.status(201).json(appointment);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid patient ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Appointment details are invalid." });
    console.error("Appointment create error:", error);
    res.status(500).json({ message: "Could not book this appointment." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const result = appointmentFields(req.body);
    if (result.error) return res.status(400).json({ message: result.error });

    const appointment = await Appointment.findOneAndUpdate(
      { _id: req.params.id, clinicId: req.doctor.clinicId },
      { $set: result.fields },
      { new: true, runValidators: true }
    ).populate("patient", "name patientNumber");
    if (!appointment) return res.status(404).json({ message: "Appointment not found." });
    res.json(appointment);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid appointment ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Appointment details are invalid." });
    console.error("Appointment update error:", error);
    res.status(500).json({ message: "Could not update this appointment." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const appointment = await Appointment.findOneAndDelete({
      _id: req.params.id,
      clinicId: req.doctor.clinicId
    });
    if (!appointment) return res.status(404).json({ message: "Appointment not found." });
    res.json({ message: "Appointment removed." });
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid appointment ID." });
    console.error("Appointment delete error:", error);
    res.status(500).json({ message: "Could not remove this appointment." });
  }
});

module.exports = router;
