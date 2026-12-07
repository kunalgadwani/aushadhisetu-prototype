const mongoose = require("mongoose");

const therapyPricingSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, unique: true, index: true },
  prices: { type: Map, of: Number, default: {} }
}, { timestamps: true });

module.exports = mongoose.model("TherapyPricing", therapyPricingSchema);
