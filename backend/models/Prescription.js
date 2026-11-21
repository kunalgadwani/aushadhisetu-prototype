const mongoose = require("mongoose");

const prescriptionSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
  diagnosis: { type: String, trim: true, maxlength: 2000, default: "" },
  complaints: { type: String, trim: true, maxlength: 2000, default: "" },
  medicines: [{
    name: { type: String, required: true, trim: true, maxlength: 150 },
    dosage: { type: String, trim: true, maxlength: 100, default: "" },
    duration: { type: String, trim: true, maxlength: 100, default: "" },
    instructions: { type: String, trim: true, maxlength: 300, default: "" }
  }],
  advice: { type: String, trim: true, maxlength: 2000, default: "" },
  visitDate: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model("Prescription", prescriptionSchema);
