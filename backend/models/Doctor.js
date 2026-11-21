const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: { type: String, required: true, trim: true },
  qualification: { type: String, default: "", trim: true },
  specialization: { type: String, default: "", trim: true },
  clinicName: { type: String, required: true, trim: true },
  clinicId: { type: String, required: true, unique: true, index: true },
  passwordHash: { type: String, required: true, select: false }
}, { timestamps: true });

module.exports = mongoose.model("Doctor", doctorSchema);
