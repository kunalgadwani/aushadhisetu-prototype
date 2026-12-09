const billContent = document.getElementById("billContent");
const billSearchParams = new URLSearchParams(location.search);
const billPrescriptionId = billSearchParams.get("id");
const fallbackReturnUrl = billPrescriptionId
  ? `/prescription-view.html?id=${encodeURIComponent(billPrescriptionId)}`
  : "/prescriptions.html";
document.getElementById("backToOrigin").href =
  localReturnPath(billSearchParams.get("returnTo"), fallbackReturnUrl);
document.getElementById("backToOrigin").textContent =
  returnLinkText(document.getElementById("backToOrigin").href);

document.getElementById("printBillDocument").addEventListener("click", () => window.print());

if (requireLogin()) initBillPage();

async function initBillPage() {
  if (!billPrescriptionId) {
    showBillPageError("Bill details are unavailable. Open the Bill section on a prescription to create one.");
    return;
  }

  try {
    const prescription = await api(`/prescriptions/${encodeURIComponent(billPrescriptionId)}`);
    const bill = prescription.bill;
    if (!bill || typeof bill.billNumber !== "string" ||
        typeof bill.diagnosisFee !== "number" || !Number.isFinite(bill.diagnosisFee) || bill.diagnosisFee < 0 ||
        !Array.isArray(bill.medicineItems) ||
        bill.medicineItems.some(item =>
          typeof item.name !== "string" ||
          typeof item.price !== "number" || !Number.isFinite(item.price) || item.price < 0)) {
      throw new Error("No valid bill is recorded for this visit.");
    }

    renderBill(prescription, bill, savedDoctor() || {});
    document.getElementById("printBillDocument").disabled = false;
    document.title = `Bill for ${prescription.patient.name} — AushadhiSetu`;
  } catch (error) {
    showBillPageError(error.message);
  }
}

function renderBill(prescription, bill, doctor) {
  const patient = prescription.patient;
  const medicines = bill.medicineItems || [];
  const medicineTotal = medicines.reduce((sum, item) => sum + item.price, 0);
  const total = bill.diagnosisFee + medicineTotal;\n  const isStandaloneBill = prescription.recordType === "bill";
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
      <div><p class="eyebrow">PAYMENT DETAILS</p><h2>Patient bill</h2><p class="bill-number">${escapeHTML(bill.billNumber)}</p></div>
      <p><strong>Bill date</strong><span>${escapeHTML(formatDate(bill.issuedAt))}</span></p>
    </div>
    <section class="prescription-print-section prescription-patient-summary">
      <h3>Patient details</h3>
      <div class="prescription-patient-grid">
        <p><strong>Patient name</strong><span>${escapeHTML(patient.name || "—")}</span></p>
        <p><strong>Patient ID</strong><span>${escapeHTML(patient.patientNumber || "—")}</span></p>
        <p><strong>Mobile</strong><span>${escapeHTML(patient.mobile || "—")}</span></p>
        <p><strong>Bill / visit date</strong><span>${prescription.visitDate ? escapeHTML(formatDate(prescription.visitDate)) : "—"}</span></p>
        <p class="prescription-patient-wide"><strong>Address</strong><span>${escapeHTML(patient.address || "—")}</span></p>
      </div>
    </section>
    <section class="prescription-print-section">
      <h3>Bill items</h3>
      <table class="prescription-medicine-table bill-items-table">
        <thead><tr><th>#</th><th>Description</th><th class="bill-amount-cell">Amount</th></tr></thead>
        <tbody>
          ${!isStandaloneBill || bill.diagnosis ? `<tr><td>1</td><td><strong>${isStandaloneBill ? "Bill description" : "Diagnosis / consultation fee"}</strong>${bill.diagnosis ? `<small>${escapeHTML(bill.diagnosis)}</small>` : ""}</td><td class="bill-amount-cell">${formatCurrency(bill.diagnosisFee)}</td></tr>` : ""}
          ${medicines.map((item, index) => `
            <tr>
              <td>${index + 2}</td>
              <td>
                <strong>${escapeHTML(item.name || `Medicine ${index + 1}`)}${item.kind === "composition" ? " · Composition" : ""}</strong>
                ${item.kind === "composition"
                  ? `<small>${(item.ingredients || []).map(ingredient => `${escapeHTML(ingredient.name)} — ${escapeHTML(ingredient.quantity)} ${escapeHTML(ingredient.unit)}`).join("<br>")}</small>`
                  : item.details ? `<small>${escapeHTML(item.details)}</small>` : ""}
              </td>
              <td class="bill-amount-cell">${formatCurrency(item.price)}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>
      <p class="bill-price-note">Prices reflect the items and charges entered by the clinic.</p>
      <div class="bill-total-box">
        ${!isStandaloneBill ? `<p><span>Diagnosis / consultation fee</span><strong>${formatCurrency(bill.diagnosisFee)}</strong></p>` : ""}
        <p><span>Medicines and compositions</span><strong>${formatCurrency(medicineTotal)}</strong></p>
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
