const express = require("express");
const Patient = require("../models/Patient");
const Prescription = require("../models/Prescription");
const auth = require("../middleware/auth");
const unitCatalogue = require("../../data/units.json");
const testCatalogue = require("../../data/tests.json");

const router = express.Router();
router.use(auth);
const medicineUnits = new Set(unitCatalogue
  .filter(unit => ["hindi", "english", "marathi"].includes(unit.category) && unit.sub_category !== "with")
  .map(unit => unit.unit_name));
const testsByName = new Map(testCatalogue.map(test => [test.name, test]));

function normalizePrescriptionMedicines(medicines) {
  if (!Array.isArray(medicines) || medicines.length === 0) {
    return { error: "Add at least one medicine or composition." };
  }

  const normalizedMedicines = [];
  for (const medicine of medicines) {
    if (!medicine || typeof medicine !== "object" || Array.isArray(medicine)) {
      return { error: "Invalid medicine details." };
    }
    const kind = medicine.kind || "medicine";
    if (!["medicine", "composition"].includes(kind)) {
      return { error: "Prescription entries must be medicines or compositions." };
    }
    if (typeof medicine.name !== "string" || !medicine.name.trim() ||
        ["dosage", "duration", "instructions"].some(field =>
          medicine[field] != null && typeof medicine[field] !== "string")) {
      return { error: "Each medicine or composition needs a name and valid instructions." };
    }

    const normalized = {
      kind,
      name: medicine.name.trim(),
      dosage: medicine.dosage || "",
      duration: medicine.duration || "",
      instructions: medicine.instructions || ""
    };
    if (kind === "composition") {
      if (!Array.isArray(medicine.ingredients) || medicine.ingredients.length < 2 ||
          medicine.ingredients.some(ingredient =>
            !ingredient ||
            typeof ingredient.name !== "string" || !ingredient.name.trim() ||
            typeof ingredient.quantity !== "string" || !ingredient.quantity.trim() ||
            typeof ingredient.unit !== "string" || !medicineUnits.has(ingredient.unit))) {
        return { error: "Each composition needs at least two ingredients with a quantity and a supported unit." };
      }
      normalized.ingredients = medicine.ingredients.map(ingredient => ({
        name: ingredient.name.trim(),
        quantity: ingredient.quantity.trim(),
        unit: ingredient.unit
      }));
    }
    normalizedMedicines.push(normalized);
  }
  return { medicines: normalizedMedicines };
}

function normalizeSymptomAssessments(symptomAssessments, diagnosis, symptomDescription) {
  const assessments = symptomAssessments == null
    ? (diagnosis || symptomDescription ? [{ symptom: diagnosis || "", description: symptomDescription || "" }] : [])
    : symptomAssessments;
  if (!Array.isArray(assessments)) return { error: "Invalid clinical assessment details." };
  const normalized = [];
  for (const assessment of assessments) {
    if (!assessment || typeof assessment !== "object" || Array.isArray(assessment) ||
        typeof assessment.symptom !== "string" ||
        (assessment.description != null && typeof assessment.description !== "string")) {
      return { error: "Invalid clinical assessment details." };
    }
    const symptom = assessment.symptom.trim();
    const description = (assessment.description || "").trim();
    if (!symptom && description) return { error: "Choose a symptom for each description." };
    if (symptom) normalized.push({ symptom, description });
  }
  return { assessments: normalized };
}

function normalizePrescribedTests(prescribedTests) {
  if (!Array.isArray(prescribedTests)) return { error: "Invalid prescribed test details." };
  const normalized = [];
  for (const prescribedTest of prescribedTests) {
    if (!prescribedTest || typeof prescribedTest !== "object" || Array.isArray(prescribedTest) ||
        typeof prescribedTest.name !== "string" ||
        (prescribedTest.subcategory != null && typeof prescribedTest.subcategory !== "string")) {
      return { error: "Invalid prescribed test details." };
    }
    const name = prescribedTest.name.trim();
    const test = testsByName.get(name);
    if (!test) return { error: "Choose a valid prescribed test." };

    const subcategories = test.subcategories.filter(subcategory =>
      subcategory.trim().toLowerCase() !== "standard"
    );
    const subcategory = (prescribedTest.subcategory || "").trim();
    if ((subcategories.length && !subcategories.includes(subcategory)) ||
        (!subcategories.length && subcategory)) {
      return { error: `Choose a valid subcategory for ${name}.` };
    }
    normalized.push({ name, subcategory });
  }
  return { prescribedTests: normalized };
}

router.get("/", async (req, res) => {
  try {
    const items = await Prescription.find({ clinicId: req.doctor.clinicId })
      .populate({ path: "patient", select: "name patientNumber", match: { clinicId: req.doctor.clinicId } })
      .sort({ visitDate: -1 }).lean();
    res.json(items.filter(item => item.patient));
  } catch (error) {
    res.status(500).json({ message: "Could not load prescriptions." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const prescription = await Prescription.findOne({
      _id: req.params.id,
      clinicId: req.doctor.clinicId
    }).populate({
      path: "patient",
      select: "name patientNumber dateOfBirth age gender mobile address",
      match: { clinicId: req.doctor.clinicId }
    }).lean();
    if (!prescription || !prescription.patient) {
      return res.status(404).json({ message: "Prescription not found." });
    }
    res.json(prescription);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid prescription ID." });
    console.error("Prescription load error:", error);
    res.status(500).json({ message: "Could not load prescription." });
  }
});

router.post("/", async (req, res) => {
  try {
    const { patientId, diagnosis, symptomDescription, symptomAssessments, complaints, medicines, prescribedTests, advice, visitDate } = req.body;
    if (!patientId) return res.status(400).json({ message: "Select a patient." });
    const normalizedAssessments = normalizeSymptomAssessments(symptomAssessments, diagnosis, symptomDescription);
    if (normalizedAssessments.error) return res.status(400).json({ message: normalizedAssessments.error });
    const normalizedTests = normalizePrescribedTests(prescribedTests == null ? [] : prescribedTests);
    if (normalizedTests.error) return res.status(400).json({ message: normalizedTests.error });
    const patient = await Patient.findOne({ _id: patientId, clinicId: req.doctor.clinicId });
    if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });
    const normalizedMedicines = normalizePrescriptionMedicines(medicines);
    if (normalizedMedicines.error) return res.status(400).json({ message: normalizedMedicines.error });
    const prescription = await Prescription.create({
      clinicId: req.doctor.clinicId,
      patient: patient._id,
      diagnosis: normalizedAssessments.assessments[0]?.symptom || "",
      symptomDescription: normalizedAssessments.assessments[0]?.description || "",
      symptomAssessments: normalizedAssessments.assessments,
      complaints: complaints || "",
      medicines: normalizedMedicines.medicines,
      prescribedTests: normalizedTests.prescribedTests,
      advice: advice || "",
      visitDate: visitDate ? new Date(visitDate) : new Date()
    });
    res.status(201).json(await prescription.populate("patient", "name patientNumber"));
  } catch (error) {
    if (error.name === "ValidationError") return res.status(400).json({ message: "Prescription details exceed the allowed limits." });
    console.error("Prescription create error:", error);
    res.status(500).json({ message: "Could not save prescription." });
  }
});

router.put("/:id", async (req, res) => {
  try {
    const { patientId, diagnosis, symptomDescription, symptomAssessments, complaints, medicines, prescribedTests, advice } = req.body || {};
    if (!patientId) return res.status(400).json({ message: "Select a patient." });
    if ([complaints, advice].some(value => value != null && typeof value !== "string")) {
      return res.status(400).json({ message: "Invalid prescription details." });
    }
    const normalizedAssessments = normalizeSymptomAssessments(symptomAssessments, diagnosis, symptomDescription);
    if (normalizedAssessments.error) return res.status(400).json({ message: normalizedAssessments.error });
    const normalizedTests = prescribedTests === undefined ? null : normalizePrescribedTests(prescribedTests);
    if (normalizedTests && normalizedTests.error) return res.status(400).json({ message: normalizedTests.error });
    const normalizedMedicines = normalizePrescriptionMedicines(medicines);
    if (normalizedMedicines.error) return res.status(400).json({ message: normalizedMedicines.error });

    const patient = await Patient.findOne({ _id: patientId, clinicId: req.doctor.clinicId });
    if (!patient) return res.status(404).json({ message: "Patient not found in your clinic." });

    const updateFields = {
      patient: patient._id,
      diagnosis: normalizedAssessments.assessments[0]?.symptom || "",
      symptomDescription: normalizedAssessments.assessments[0]?.description || "",
      symptomAssessments: normalizedAssessments.assessments,
      complaints: complaints || "",
      medicines: normalizedMedicines.medicines,
      advice: advice || ""
    };
    if (normalizedTests) updateFields.prescribedTests = normalizedTests.prescribedTests;

    const prescription = await Prescription.findOneAndUpdate(
      { _id: req.params.id, clinicId: req.doctor.clinicId },
      { $set: updateFields },
      { new: true, runValidators: true }
    ).populate("patient", "name patientNumber");
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });
    res.json(prescription);
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid prescription or patient ID." });
    if (error.name === "ValidationError") return res.status(400).json({ message: "Prescription details exceed the allowed limits." });
    console.error("Prescription update error:", error);
    res.status(500).json({ message: "Could not update prescription." });
  }
});

router.delete("/:id", async (req, res) => {
  try {
    const prescription = await Prescription.findOneAndDelete({
      _id: req.params.id,
      clinicId: req.doctor.clinicId
    });
    if (!prescription) return res.status(404).json({ message: "Prescription not found." });
    res.json({ message: "Prescription deleted." });
  } catch (error) {
    if (error.name === "CastError") return res.status(400).json({ message: "Invalid prescription ID." });
    console.error("Prescription delete error:", error);
    res.status(500).json({ message: "Could not delete prescription." });
  }
});

module.exports = router;
