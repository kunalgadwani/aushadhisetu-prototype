const mongoose = require("mongoose");

const medicineSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  category: { type: String, required: true, default: "Added medicine", enum: ["Added medicine"] }
}, { timestamps: true });

medicineSchema.index({ clinicId: 1, name: 1 }, { unique: true, collation: { locale: "en", strength: 2 } });

module.exports = mongoose.model("Medicine", medicineSchema);
