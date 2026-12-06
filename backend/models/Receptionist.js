const mongoose = require("mongoose");

const receptionistSchema = new mongoose.Schema({
  doctor: { type: mongoose.Schema.Types.ObjectId, ref: "Doctor", required: true, index: true },
  clinicId: { type: String, required: true, index: true },
  receptionistId: { type: String, required: true, unique: true, sparse: true, trim: true, uppercase: true, minlength: 3, maxlength: 40 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  age: { type: Number, required: true, min: 16, max: 100 },
  gender: {
    type: String,
    required: true,
    enum: ["female", "male", "non-binary", "prefer-not-to-say"]
  },
  education: { type: String, default: "", trim: true, maxlength: 160 },
  username: { type: String, required: true, unique: true, lowercase: true, trim: true, minlength: 3, maxlength: 32 },
  passwordHash: { type: String, required: true, select: false }
}, { timestamps: true });

module.exports = mongoose.model("Receptionist", receptionistSchema);
