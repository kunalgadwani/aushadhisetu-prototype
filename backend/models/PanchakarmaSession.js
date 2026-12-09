const mongoose = require("mongoose");

const therapyEntrySchema = new mongoose.Schema({
  therapyName: { type: String, required: true, trim: true, maxlength: 150 },
  time: { type: String, required: true, trim: true, maxlength: 30 },
  therapistId: { type: String, trim: true, maxlength: 80, default: "" },
  charges: { type: Number, required: true, min: 0, max: 1000000000 }
}, { _id: true });

const sessionDaySchema = new mongoose.Schema({
  date: { type: Date, required: true },
  therapies: { type: [therapyEntrySchema], default: [] }
}, { _id: true });

const panchakarmaSessionSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  sessionDays: { type: [sessionDaySchema], required: true },
  billRecord: { type: mongoose.Schema.Types.ObjectId, ref: "Prescription", required: true }
}, { timestamps: true });

module.exports = mongoose.model("PanchakarmaSession", panchakarmaSessionSchema);
