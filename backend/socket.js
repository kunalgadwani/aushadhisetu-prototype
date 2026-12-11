const jwt = require("jsonwebtoken");
const Doctor = require("./models/Doctor");
const Receptionist = require("./models/Receptionist");

function initializeSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || !token) {
        return next(new Error("Authentication required."));
      }

      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const role = payload.role || "doctor";
      if (!["doctor", "receptionist"].includes(role) || !payload.doctorId) {
        return next(new Error("Invalid session."));
      }

      const doctor = await Doctor.findById(payload.doctorId).select("_id clinicId");
      if (!doctor) return next(new Error("Clinic account not found."));

      if (role === "receptionist") {
        const receptionist = await Receptionist.findOne({
          _id: payload.receptionistId,
          doctor: doctor._id
        }).select("_id");
        if (!receptionist) return next(new Error("Receptionist account not found."));
      }

      socket.data.clinicId = doctor.clinicId;
      socket.data.role = role;
      next();
    } catch (error) {
      next(new Error("Your session is invalid or has expired."));
    }
  });

  io.on("connection", socket => {
    socket.join(`clinic:${socket.data.clinicId}`);
  });
}

module.exports = initializeSocket;
