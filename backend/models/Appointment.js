const mongoose = require("mongoose");

const appointmentSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
  scheduledDate: {
    type: String,
    required: true,
    match: [/^\d{4}-\d{2}-\d{2}$/, "Enter a valid appointment date."]
  },
  type: { type: String, enum: ["appointment", "session"], default: "appointment" },
  notes: { type: String, trim: true, maxlength: 1000, default: "" }
}, { timestamps: true });

appointmentSchema.index({ clinicId: 1, scheduledDate: 1 });
module.exports = mongoose.model("Appointment", appointmentSchema);
