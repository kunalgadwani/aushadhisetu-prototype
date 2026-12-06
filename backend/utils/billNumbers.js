const Prescription = require("../models/Prescription");

function nextBillNumber(patientNumber, existingBillNumbers) {
  const prefix = `${patientNumber}-`;
  const usedSequences = new Set(existingBillNumbers.flatMap(billNumber => {
    if (typeof billNumber !== "string" || !billNumber.startsWith(prefix)) return [];
    const sequenceText = billNumber.slice(prefix.length);
    if (!/^\d+$/.test(sequenceText)) return [];
    const sequence = Number(sequenceText);
    return Number.isSafeInteger(sequence) && sequence > 0 ? [sequence] : [];
  }));
  let sequence = 1;
  while (usedSequences.has(sequence)) sequence += 1;
  return `${prefix}${String(sequence).padStart(6, "0")}`;
}

function isBillNumberCollision(error) {
  return error.code === 11000 &&
    (error.keyPattern?.["bill.billNumber"] || error.message.includes("unique_bill_number_per_patient"));
}

async function saveWithNextBillNumber({ clinicId, patientId, patientNumber, save }) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const existingBillNumbers = await Prescription.distinct("bill.billNumber", {
      clinicId,
      patient: patientId,
      "bill.billNumber": { $type: "string" }
    });
    try {
      const record = await save(nextBillNumber(patientNumber, existingBillNumbers));
      return { record, collision: false };
    } catch (error) {
      if (!isBillNumberCollision(error)) throw error;
    }
  }
  return { record: null, collision: true };
}

module.exports = { saveWithNextBillNumber };
