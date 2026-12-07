const mongoose = require("mongoose");

const therapyPricingSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, unique: true, index: true },
  prices: { type: mongoose.Schema.Types.Mixed, default: {} }
}, { timestamps: true });

module.exports = mongoose.model("TherapyPricing", therapyPricingSchema);
