const express = require("express");
const TherapyPricing = require("../models/TherapyPricing");
const auth = require("../middleware/auth");
const therapyCatalog = require("../../data/therapies.json");

const router = express.Router();
router.use(auth);

const validIds = new Set();
function collectIds(nodes) {
  nodes.forEach(node => {
    validIds.add(node.id);
    if (node.children) collectIds(node.children);
  });
}
collectIds(therapyCatalog);

router.get("/prices", async (req, res) => {
  try {
    const record = await TherapyPricing.findOne({ clinicId: req.doctor.clinicId }).lean();
    res.json({ prices: record?.prices || {} });
  } catch (error) {
    console.error("Therapy prices load error:", error);
    res.status(500).json({ message: "Could not load therapy prices." });
  }
});

router.put("/prices", async (req, res) => {
  if (req.userRole !== "doctor") {
    return res.status(403).json({ message: "Only the doctor can update therapy prices." });
  }

  const submittedPrices = req.body?.prices;
  if (!submittedPrices || typeof submittedPrices !== "object" || Array.isArray(submittedPrices)) {
    return res.status(400).json({ message: "Submit a valid therapy price list." });
  }

  const prices = {};
  for (const [id, rawPrice] of Object.entries(submittedPrices)) {
    if (!validIds.has(id)) return res.status(400).json({ message: "An unknown therapy was submitted." });
    if (rawPrice === "" || rawPrice === null) continue;
    const price = Number(rawPrice);
    if (!Number.isFinite(price) || price < 0 || price > 10000000) {
      return res.status(400).json({ message: "Prices must be between 0 and 10,000,000." });
    }
    prices[id] = price;
  }

  try {
    const record = await TherapyPricing.findOneAndUpdate(
      { clinicId: req.doctor.clinicId },
      { $set: { prices } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
    ).lean();
    res.json({ prices: record.prices || {}, message: "Therapy prices saved." });
  } catch (error) {
    console.error("Therapy prices save error:", error);
    res.status(500).json({ message: "Could not save therapy prices." });
  }
});

module.exports = router;
