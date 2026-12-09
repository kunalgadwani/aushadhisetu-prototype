const prescriptionContent = document.getElementById("prescriptionContent");
const prescriptionSearchParams = new URLSearchParams(location.search);
const prescriptionId = prescriptionSearchParams.get("id");
const prescriptionReturnUrl = localReturnPath(prescriptionSearchParams.get("returnTo"), "/prescriptions.html");
const billDialog = document.getElementById("billDialog");
const billForm = document.getElementById("billForm");
let loadedPrescription = null;

const backToOrigin = document.getElementById("backToOrigin");
backToOrigin.href = prescriptionReturnUrl;
backToOrigin.textContent = returnLinkText(prescriptionReturnUrl);
document.getElementById("printPrescription").addEventListener("click", () => window.print());
document.getElementById("openBillDialog").addEventListener("click", openBillDialog);
document.getElementById("closeBillDialog").addEventListener("click", () => billDialog.close());
document.getElementById("cancelBillDialog").addEventListener("click", () => billDialog.close());
billForm.addEventListener("input", updateBillTotal);
billForm.addEventListener("submit", generateBill);
billDialog.addEventListener("click", event => {
  if (event.target === billDialog) billDialog.close();
});

if (requireLogin()) initPrescriptionView();

async function initPrescriptionView() {
  if (localStorage.getItem("as_role") === "receptionist") {
    document.getElementById("openBillDialog").hidden = true;
  }
  if (!prescriptionId) {
    showAlert("prescriptionViewAlert", "Select a prescription from the prescription list.");
    prescriptionContent.innerHTML = '<p class="muted">Prescription details are unavailable.</p>';
    return;
  }

  try {
    const prescription = await api(`/prescriptions/${encodeURIComponent(prescriptionId)}`);
    loadedPrescription = prescription;
    renderPrescription(prescription, savedDoctor() || {});
    renderBillRecord(prescription);
    document.title = `Prescription for ${prescription.patient.name} — AushadhiSetu`;
    document.getElementById("printPrescription").disabled = false;
  } catch (error) {
    showAlert("prescriptionViewAlert", error.message);
    prescriptionContent.innerHTML = '<p class="muted">Could not load this prescription.</p>';
  }
}

function renderPrescription(prescription, doctor) {
  const patient = prescription.patient;
  const clinicName = doctor.clinicName || "Clinic / hospital name";
  const logoText = clinicName.trim().slice(0, 2).toUpperCase() || "AS";
  const patientAge = getPatientAge(patient);
  const clinicContact = [
    doctor.mobile && `Phone: ${doctor.mobile}`,
    doctor.clinicHours && `Hours: ${doctor.clinicHours}`
  ].filter(Boolean);
  const doctorCredentials = [
    doctor.qualification,
    doctor.specialization,
    doctor.registrationNumber && `Reg. No. ${doctor.registrationNumber}`
  ].filter(Boolean);
  const medicines = Array.isArray(prescription.medicines) ? prescription.medicines : [];
  const prescribedTests = Array.isArray(prescription.prescribedTests) ? prescription.prescribedTests : [];
  const symptomAssessments = Array.isArray(prescription.symptomAssessments) && prescription.symptomAssessments.length
    ? prescription.symptomAssessments
    : (!Array.isArray(prescription.symptomAssessments) && (prescription.diagnosis || prescription.symptomDescription))
      ? [{ symptom: prescription.diagnosis || "", description: prescription.symptomDescription || "" }]
      : [];

  prescriptionContent.innerHTML = `
    <header class="prescription-letterhead">
      <div class="prescription-clinic-mark">${escapeHTML(logoText)}</div>
      <div class="prescription-clinic-identity">
        <p class="eyebrow">CLINIC / HOSPITAL</p>
        <h1>${escapeHTML(clinicName)}</h1>
        <p>${escapeHTML(doctor.clinicAddress || "Clinic address")}</p>
        ${clinicContact.length ? `<p>${clinicContact.map(escapeHTML).join(" · ")}</p>` : ""}
      </div>
    </header>
    <div class="prescription-doctor-line">
      <strong>${escapeHTML(doctor.name || "Doctor name")}</strong>
      ${doctorCredentials.length ? `<span>${doctorCredentials.map(escapeHTML).join(" · ")}</span>` : ""}
    </div>
    <div class="prescription-title-row">
      <div><p class="eyebrow">MEDICAL RECORD</p><h2>Prescription</h2></div>
      <p><strong>Visit date</strong><span>${prescription.visitDate ? escapeHTML(formatDate(prescription.visitDate)) : "—"}</span></p>
    </div>
    <section class="prescription-print-section prescription-patient-summary">
      <h3>Patient details</h3>
      <div class="prescription-patient-grid">
        <p><strong>Patient name</strong><span>${escapeHTML(patient.name || "—")}</span></p>
        <p><strong>Patient ID</strong><span>${escapeHTML(patient.patientNumber || "—")}</span></p>
        <p><strong>Age / Gender</strong><span>${escapeHTML(patientAge)} / ${escapeHTML(patient.gender || "—")}</span></p>
        <p><strong>Date of birth</strong><span>${escapeHTML(formatDateOfBirth(patient.dateOfBirth) || "—")}</span></p>
        <p><strong>Mobile</strong><span>${escapeHTML(patient.mobile || "—")}</span></p>
        <p class="prescription-patient-wide"><strong>Address</strong><span>${escapeHTML(patient.address || "—")}</span></p>
      </div>
    </section>
    <section class="prescription-print-section prescription-visit-notes">
      <h3>Visit notes</h3>
      <div class="prescription-visit-grid">
        <p><strong>Chief complaints</strong><span>${escapeHTML(prescription.complaints || "—")}</span></p>
        ${symptomAssessments.length ? symptomAssessments.map((assessment, index) => `
          <p><strong>${symptomAssessments.length > 1 ? `Symptom ${index + 1}` : "Clinical assessment"}</strong><span>${escapeHTML(assessment.symptom || "—")}</span></p>
          ${assessment.description ? `<p><strong>Description</strong><span>${escapeHTML(assessment.description)}</span></p>` : ""}
        `).join("") : `<p><strong>Clinical assessment</strong><span>—</span></p>`}
      </div>
    </section>
    <section class="prescription-print-section prescription-diagnosis">
      <h3>Diagnosis</h3>
      <p>${escapeHTML(prescription.diagnosis || "—")}</p>
    </section>
    <section class="prescription-print-section">
      <h3 class="prescription-medicine-title"><span>Medicine plan</span><span>Rx</span></h3>
      <table class="prescription-medicine-table">
        <thead><tr><th>#</th><th>Medicine / composition</th><th>Daily timing</th><th>Instructions</th></tr></thead>
        <tbody>
          ${medicines.length ? medicines.map((medicine, index) => `
            <tr>
              <td>${index + 1}</td>
              <td>
                <strong>${escapeHTML(medicine.name || "—")}</strong>
                ${medicine.kind === "composition" && Array.isArray(medicine.ingredients)
                  ? `<small>Ingredients: ${medicine.ingredients.map(ingredient => `${escapeHTML(ingredient.quantity)} ${escapeHTML(ingredient.unit)} ${escapeHTML(ingredient.name)}`).join(" + ")}</small>`
                  : medicine.dosage ? `<small>Dose: ${escapeHTML(medicine.dosage)}</small>` : ""}
              </td>
              <td>${escapeHTML(medicine.duration || "—")}</td>
              <td>${escapeHTML(medicine.instructions || "—")}</td>
            </tr>
          `).join("") : '<tr><td colspan="4">No medicines recorded.</td></tr>'}
        </tbody>
      </table>
    </section>
    ${prescribedTests.length ? `
      <section class="prescription-print-section prescription-tests">
        <h3>Tests prescribed</h3>
        <ul>${prescribedTests.map(test => `
          <li>${escapeHTML(test.name || "Test")}${test.subcategory ? ` — ${escapeHTML(test.subcategory)}` : ""}</li>
        `).join("")}</ul>
      </section>
    ` : ""}
    <section class="prescription-print-section prescription-advice">
      <h3>Advice / follow-up</h3>
      <p>${escapeHTML(prescription.advice || "—")}</p>
    </section>
    <footer class="prescription-signature">
      <div><span>Doctor's signature</span><strong>${escapeHTML(doctor.name || "Doctor name")}</strong></div>
    </footer>
  `;
}

function renderBillRecord(prescription) {
  const bill = prescription.bill;
  const billContent = document.getElementById("billRecordContent");
  const createBillButton = document.getElementById("openBillDialog");
  const viewBillLink = document.getElementById("viewBillRecord");
  if (!bill) {
    billContent.innerHTML = '<p class="muted">No bill has been recorded for this visit yet.</p>';
    createBillButton.disabled = false;
    viewBillLink.classList.add("hidden");
    return;
  }

  const total = bill.diagnosisFee + (bill.medicineItems || [])
    .reduce((sum, item) => sum + item.price, 0);
  billContent.innerHTML = `
    <div class="bill-record-summary">
      <p><strong>Bill number</strong><span>${escapeHTML(bill.billNumber)}</span></p>
      <p><strong>Bill date</strong><span>${escapeHTML(formatDate(bill.issuedAt))}</span></p>
      <p><strong>Total</strong><span>${formatCurrency(total)}</span></p>
    </div>
  `;
  createBillButton.disabled = true;
  createBillButton.textContent = "Bill recorded";
  viewBillLink.href = withReturnTo(
    `/prescription-bill.html?id=${encodeURIComponent(prescription._id)}`,
    `${location.pathname}${location.search}`
  );
  viewBillLink.classList.remove("hidden");
}

function getPatientAge(patient) {
  if (!patient.dateOfBirth) {
    return patient.age == null ? "—" : formatPatientAge(patient.age);
  }
  const birthDate = new Date(patient.dateOfBirth);
  if (Number.isNaN(birthDate.getTime())) return "—";
  const today = new Date();
  let age = today.getFullYear() - birthDate.getUTCFullYear();
  if (today.getMonth() < birthDate.getUTCMonth() ||
      (today.getMonth() === birthDate.getUTCMonth() && today.getDate() < birthDate.getUTCDate())) {
    age--;
  }
  return formatPatientAge(age);
}

function openBillDialog() {
  if (!loadedPrescription) return;
  document.getElementById("billDialogAlert").classList.add("hidden");
  billForm.reset();
  const medicines = Array.isArray(loadedPrescription.medicines) ? loadedPrescription.medicines : [];
  document.getElementById("billMedicineRows").innerHTML = medicines.map((medicine, index) => {
    const name = medicine.name || `Medicine ${index + 1}`;
    const compositionDetails = medicine.kind === "composition" && Array.isArray(medicine.ingredients)
      ? medicine.ingredients.map(ingredient => `${ingredient.quantity} ${ingredient.unit} ${ingredient.name}`).join(" + ")
      : "";
    const details = [compositionDetails, medicine.dosage, medicine.duration].filter(Boolean).join(" · ");
    return `
      <div class="bill-medicine-row">
        <label class="bill-price-input">
          <span aria-hidden="true">₹</span>
          <input name="medicinePrice" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00"
            aria-label="Total price for ${escapeHTML(name)}" required>
        </label>
        <div class="bill-medicine-description">
          <strong>${escapeHTML(name)}</strong>
          ${details ? `<small>${escapeHTML(details)}</small>` : ""}
        </div>
      </div>
    `;
  }).join("") || '<p class="muted bill-no-medicines">No medicines are recorded for this prescription.</p>';
  updateBillTotal();
  billDialog.showModal();
  billForm.elements.diagnosisFee.focus();
}

function updateBillTotal() {
  const amounts = [
    billForm.elements.diagnosisFee.value,
    ...[...billForm.querySelectorAll('[name="medicinePrice"]')].map(input => input.value)
  ];
  const total = amounts.reduce((sum, value) => {
    const amount = Number(value);
    return value !== "" && Number.isFinite(amount) ? sum + amount : sum;
  }, 0);
  document.getElementById("billTotalPreview").textContent = formatCurrency(total);
}

async function generateBill(event) {
  event.preventDefault();
  if (!loadedPrescription || !billForm.reportValidity()) return;

  const billDetails = {
    diagnosisFee: Number(billForm.elements.diagnosisFee.value),
    medicinePrices: [...billForm.querySelectorAll('[name="medicinePrice"]')].map(input => Number(input.value))
  };
  const submitButton = billForm.querySelector('[type="submit"]');
  submitButton.disabled = true;
  submitButton.textContent = "Saving bill…";
  try {
    const savedPrescription = await api(
      `/prescriptions/${encodeURIComponent(loadedPrescription._id)}/bill`,
      { method: "POST", body: JSON.stringify(billDetails) }
    );
    loadedPrescription = savedPrescription;
    renderBillRecord(savedPrescription);
    billDialog.close();
    window.location.assign(withReturnTo(
      `/prescription-bill.html?id=${encodeURIComponent(savedPrescription._id)}`,
      `${location.pathname}${location.search}`
    ));
  } catch (error) {
    showAlert("billDialogAlert", error.message);
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = "Generate bill";
  }
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
  }).format(amount);
}
