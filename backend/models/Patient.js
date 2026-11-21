const mongoose = require("mongoose");

const patientSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, index: true },
  patientNumber: { type: String, required: true, trim: true, maxlength: 50 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  age: { type: Number, min: 0, max: 120, default: null },
  gender: { type: String, enum: ["Male", "Female", "Other", ""], default: "" },
  mobile: { type: String, trim: true, default: "" },
  address: { type: String, trim: true, maxlength: 500, default: "" },
  notes: { type: String, trim: true, maxlength: 2000, default: "" }
}, { timestamps: true });

patientSchema.index({ clinicId: 1, patientNumber: 1 }, { unique: true });
module.exports = mongoose.model("Patient", patientSchema);
