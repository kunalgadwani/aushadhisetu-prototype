const mongoose = require("mongoose");

const compositionIngredientSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 150 },
  quantity: { type: String, required: true, trim: true, maxlength: 40 },
  unit: { type: String, required: true, trim: true, maxlength: 100 }
}, { _id: false });

const symptomAssessmentSchema = new mongoose.Schema({
  symptom: { type: String, trim: true, maxlength: 2000, default: "" },
  description: { type: String, trim: true, maxlength: 2000, default: "" }
}, { _id: false });

const prescribedTestSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 150 },
  subcategory: { type: String, trim: true, maxlength: 100, default: "" }
}, { _id: false });

const billItemSchema = new mongoose.Schema({
  kind: { type: String, enum: ["medicine", "composition"], default: "medicine" },
  name: { type: String, required: true, trim: true, maxlength: 150 },
  details: { type: String, trim: true, maxlength: 2000, default: "" },
  ingredients: { type: [compositionIngredientSchema], default: [] },
  duration: { type: String, trim: true, maxlength: 100, default: "" },
  instructions: { type: String, trim: true, maxlength: 300, default: "" },
  price: { type: Number, required: true, min: 0 }
}, { _id: false });

const billSchema = new mongoose.Schema({
  billNumber: { type: String, required: true, trim: true, maxlength: 70 },
  diagnosis: { type: String, trim: true, maxlength: 2000, default: "" },
  diagnosisFee: { type: Number, required: true, min: 0 },
  medicineItems: { type: [billItemSchema], default: [] },
  issuedAt: { type: Date, required: true, default: Date.now }
}, { _id: false });

const prescriptionSchema = new mongoose.Schema({
  clinicId: { type: String, required: true, index: true },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "Patient", required: true },
  recordType: { type: String, enum: ["visit", "bill"], default: "visit" },
  diagnosis: { type: String, trim: true, maxlength: 2000, default: "" },
  symptomDescription: { type: String, trim: true, maxlength: 2000, default: "" },
  symptomAssessments: { type: [symptomAssessmentSchema], default: [] },
  complaints: { type: String, trim: true, maxlength: 2000, default: "" },
  medicines: [{
    kind: { type: String, enum: ["medicine", "composition"], default: "medicine" },
    name: { type: String, required: true, trim: true, maxlength: 150 },
    dosage: { type: String, trim: true, maxlength: 100, default: "" },
    duration: { type: String, trim: true, maxlength: 100, default: "" },
    instructions: { type: String, trim: true, maxlength: 300, default: "" },
    ingredients: { type: [compositionIngredientSchema], default: [] }
  }],
  prescribedTests: { type: [prescribedTestSchema], default: [] },
  advice: { type: String, trim: true, maxlength: 2000, default: "" },
  bill: { type: billSchema, default: undefined },
  visitDate: { type: Date, default: Date.now }
}, { timestamps: true });

prescriptionSchema.index(
  { clinicId: 1, patient: 1, "bill.billNumber": 1 },
  {
    unique: true,
    partialFilterExpression: { "bill.billNumber": { $type: "string" } },
    name: "unique_bill_number_per_patient"
  }
);

module.exports = mongoose.model("Prescription", prescriptionSchema);
