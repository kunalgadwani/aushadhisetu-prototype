const mongoose = require("mongoose");

const doctorSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  mobile: { type: String, required: true, trim: true },
  qualification: { type: String, default: "", trim: true },
  specialization: { type: String, default: "", trim: true },
  clinicName: { type: String, required: true, trim: true, maxlength: 120 },
  clinicAddress: { type: String, default: "", trim: true, maxlength: 500 },
  clinicHours: { type: String, default: "", trim: true, maxlength: 500 },
  registrationNumber: { type: String, default: "", trim: true, maxlength: 60 },
  clinicId: { type: String, required: true, unique: true, index: true },
  legalAcceptance: {
    termsVersion: { type: String, required: true },
    privacyVersion: { type: String, required: true },
    acceptedAt: { type: Date, required: true }
  },
  passwordHash: { type: String, required: true, select: false }
}, { timestamps: true });

module.exports = mongoose.model("Doctor", doctorSchema);
