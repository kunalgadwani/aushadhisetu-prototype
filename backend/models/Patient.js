const mongoose = require("mongoose");

const patientSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, index: true },
  patientNumber: { type: String, required: true, trim: true, maxlength: 50 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  dateOfBirth: { type: Date, default: null },
  // Retained for existing records; new entries use dateOfBirth.
  age: { type: Number, min: 0, max: 120, default: null },
  gender: { type: String, enum: ["Male", "Female", "Other", ""], default: "" },
  mobile: { type: String, trim: true, default: "" },
  isWaiting: { type: Boolean, default: false },
  address: { type: String, trim: true, maxlength: 500, default: "" },
  pastHistoryDisease: { type: String, trim: true, maxlength: 200, default: "" },
  pastHistory: { type: String, trim: true, maxlength: 2000, default: "" },
  familyHistoryDisease: { type: String, trim: true, maxlength: 200, default: "" },
  familyHistory: { type: String, trim: true, maxlength: 2000, default: "" },
  menstrualObstetricalHistory: { type: String, trim: true, maxlength: 2000, default: "" },
  notes: { type: String, trim: true, maxlength: 2000, default: "" },
  pariksha: { type: mongoose.Schema.Types.Mixed, default: null },
  pastHistoryDetails: { type: mongoose.Schema.Types.Mixed, default: null }
}, { timestamps: true });

patientSchema.index({ clinicId: 1, patientNumber: 1 }, { unique: true });
module.exports = mongoose.model("Patient", patientSchema);
