const billContent = document.getElementById("billContent");
const billPrescriptionId = new URLSearchParams(location.search).get("id");

document.getElementById("printBillDocument").addEventListener("click", () => window.print());

if (requireLogin()) initBillPage();

async function initBillPage() {
  if (!billPrescriptionId) {
    showBillPageError("Bill details are unavailable. Open Print bill from a prescription to generate it.");
    return;
  }

  try {
    const bill = loadBillDetails(billPrescriptionId);
    const prescription = await api(`/prescriptions/${encodeURIComponent(billPrescriptionId)}`);
    const medicines = Array.isArray(prescription.medicines) ? prescription.medicines : [];
    if (bill.medicinePrices.length !== medicines.length) {
      throw new Error("The medicine prices do not match this prescription. Please generate the bill again.");
    }

    renderBill(prescription, bill, savedDoctor() || {});
    document.getElementById("backToPrescription").href =
      `/prescription-view.html?id=${encodeURIComponent(billPrescriptionId)}`;
    document.getElementById("printBillDocument").disabled = false;
    document.title = `Bill for ${prescription.patient.name} — AushadhiSetu`;
  } catch (error) {
    showBillPageError(error.message);
  }
}

function loadBillDetails(prescriptionId) {
  const savedBill = sessionStorage.getItem(`as_prescription_bill_${prescriptionId}`);
  if (!savedBill) {
    throw new Error("Bill details are unavailable. Open Print bill from a prescription to generate it.");
  }
  const bill = JSON.parse(savedBill);
  if (!bill || bill.prescriptionId !== prescriptionId ||
      typeof bill.diagnosisFee !== "number" || !Number.isFinite(bill.diagnosisFee) || bill.diagnosisFee < 0 ||
      !Array.isArray(bill.medicinePrices) ||
      bill.medicinePrices.some(price => typeof price !== "number" || !Number.isFinite(price) || price < 0)) {
    throw new Error("Bill details are invalid. Please generate the bill again.");
  }
  return bill;
}

function renderBill(prescription, bill, doctor) {
  const patient = prescription.patient;
  const medicines = prescription.medicines || [];
  const total = bill.diagnosisFee + bill.medicinePrices.reduce((sum, price) => sum + price, 0);
  const clinicName = doctor.clinicName || "Clinic / hospital name";
  const logoText = clinicName.trim().slice(0, 2).toUpperCase() || "AS";
  const clinicContact = [
    doctor.mobile && `Phone: ${doctor.mobile}`,
    doctor.clinicHours && `Hours: ${doctor.clinicHours}`
  ].filter(Boolean);
  const doctorCredentials = [
    doctor.qualification,
    doctor.specialization,
    doctor.registrationNumber && `Reg. No. ${doctor.registrationNumber}`
  ].filter(Boolean);

  billContent.innerHTML = `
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
      <div><p class="eyebrow">PAYMENT DETAILS</p><h2>Patient bill</h2></div>
      <p><strong>Bill date</strong><span>${escapeHTML(formatDate(new Date()))}</span></p>
    </div>
    <section class="prescription-print-section prescription-patient-summary">
      <h3>Patient details</h3>
      <div class="prescription-patient-grid">
        <p><strong>Patient name</strong><span>${escapeHTML(patient.name || "—")}</span></p>
        <p><strong>Patient ID</strong><span>${escapeHTML(patient.patientNumber || "—")}</span></p>
        <p><strong>Mobile</strong><span>${escapeHTML(patient.mobile || "—")}</span></p>
        <p><strong>Visit date</strong><span>${prescription.visitDate ? escapeHTML(formatDate(prescription.visitDate)) : "—"}</span></p>
        <p class="prescription-patient-wide"><strong>Address</strong><span>${escapeHTML(patient.address || "—")}</span></p>
      </div>
    </section>
    <section class="prescription-print-section">
      <h3>Bill items</h3>
      <table class="prescription-medicine-table bill-items-table">
        <thead><tr><th>#</th><th>Description</th><th class="bill-amount-cell">Amount</th></tr></thead>
        <tbody>
          <tr><td>1</td><td><strong>Diagnosis / consultation fee</strong>${prescription.diagnosis ? `<small>${escapeHTML(prescription.diagnosis)}</small>` : ""}</td><td class="bill-amount-cell">${formatCurrency(bill.diagnosisFee)}</td></tr>
          ${medicines.map((medicine, index) => `
            <tr>
              <td>${index + 2}</td>
              <td>
                <strong>${escapeHTML(medicine.name || `Medicine ${index + 1}`)}</strong>
                ${medicine.kind === "composition" && Array.isArray(medicine.ingredients)
                  ? `<small>Ingredients: ${medicine.ingredients.map(ingredient => `${escapeHTML(ingredient.quantity)} ${escapeHTML(ingredient.unit)} ${escapeHTML(ingredient.name)}`).join(" + ")}</small>`
                  : medicine.dosage ? `<small>Dose: ${escapeHTML(medicine.dosage)}</small>` : ""}
              </td>
              <td class="bill-amount-cell">${formatCurrency(bill.medicinePrices[index])}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      <p class="bill-price-note">Prices are entered per prescribed medicine or composition.</p>
      <div class="bill-total-box">
        <p><span>Diagnosis / consultation fee</span><strong>${formatCurrency(bill.diagnosisFee)}</strong></p>
        <p><span>Medicines and compositions</span><strong>${formatCurrency(bill.medicinePrices.reduce((sum, price) => sum + price, 0))}</strong></p>
        <p class="bill-grand-total"><span>Total payable</span><strong>${formatCurrency(total)}</strong></p>
      </div>
    </section>
    <footer class="prescription-signature">
      <span>Patient / guardian signature</span>
      <div><span>Authorized signature</span><strong>${escapeHTML(doctor.name || "Doctor name")}</strong></div>
    </footer>
  `;
}

function formatCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
  }).format(amount);
}

function showBillPageError(message) {
  showAlert("billPageAlert", message);
  billContent.innerHTML = '<p class="muted">Could not load this bill.</p>';
}
