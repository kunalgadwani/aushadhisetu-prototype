const jwt = require("jsonwebtoken");
const Doctor = require("../models/Doctor");
const Receptionist = require("../models/Receptionist");

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Please log in to continue." });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (payload.role && !["doctor", "receptionist"].includes(payload.role)) {
      return res.status(401).json({ message: "Your session is invalid or has expired. Please log in again." });
    }

    let receptionist = null;
    if (payload.role === "receptionist") {
      receptionist = await Receptionist.findOne({
        _id: payload.receptionistId,
        doctor: payload.doctorId
      }).select("_id name receptionistId doctor clinicId");
      if (!receptionist) return res.status(401).json({ message: "Account not found. Please log in again." });
    }

    const doctor = await Doctor.findById(payload.doctorId).select(
      "_id name email mobile qualification specialization clinicId clinicName clinicAddress clinicHours registrationNumber"
    );
    if (!doctor || (receptionist && receptionist.clinicId !== doctor.clinicId)) return res.status(401).json({ message: "Clinic access is no longer valid. Please log in again." });

    req.doctor = doctor;
    req.userRole = payload.role || "doctor";
    req.receptionist = receptionist;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Your session is invalid or has expired. Please log in again." });
  }
}

module.exports = requireAuth;
