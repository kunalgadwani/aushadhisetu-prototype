const jwt = require("jsonwebtoken");
const Doctor = require("../models/Doctor");

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7) : null;
    if (!token) return res.status(401).json({ message: "Please log in to continue." });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const doctor = await Doctor.findById(payload.doctorId).select(
      "_id name email mobile qualification specialization clinicId clinicName clinicAddress clinicHours registrationNumber"
    );
    if (!doctor) return res.status(401).json({ message: "Account not found. Please log in again." });

    req.doctor = doctor;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Your session is invalid or has expired. Please log in again." });
  }
}

module.exports = requireAuth;
