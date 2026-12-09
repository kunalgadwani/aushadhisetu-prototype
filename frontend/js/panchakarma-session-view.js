const sessionId = new URLSearchParams(location.search).get("id");
const paper = document.getElementById("panchakarmaSessionPaper");
document.getElementById("printPanchakarmaSession").addEventListener("click", () => window.print());
if (requireLogin()) loadPanchakarmaSession();

async function loadPanchakarmaSession() {
  try {
    const sessions = await api("/panchakarma-sessions");
    const session = sessions.find(item => item._id === sessionId);
    if (!session) throw new Error("Panchakarma session not found.");
    renderPanchakarmaSession(session, savedDoctor() || {});
    document.getElementById("printPanchakarmaSession").disabled = false;
    document.title = `Panchakarma session — ${session.patient.name} — AushadhiSetu`;
  } catch (error) {
    showAlert("sessionPrintAlert", error.message);
    paper.innerHTML = '<p class="muted">Could not load this session.</p>';
  }
}
function renderPanchakarmaSession(session, doctor) {
  const patient = session.patient || {};
  const rows = session.sessionDays.flatMap(day => day.therapies.map((therapy, index) => ({
    date: day.date,
    therapy,
    first: index === 0,
    count: day.therapies.length
  })));
  const total = rows.reduce((sum, row) => sum + row.therapy.charges, 0);
  const clinic = doctor.clinicName || "Clinic / hospital name";
  paper.innerHTML = `
    <header class="prescription-letterhead">
      <div class="prescription-clinic-mark">${escapeHTML(clinic.trim().slice(0, 2).toUpperCase() || "AS")}</div>
      <div class="prescription-clinic-identity"><p class="eyebrow">CLINIC / HOSPITAL</p><h1>${escapeHTML(clinic)}</h1>
        <p>${escapeHTML(doctor.clinicAddress || "Clinic address")}</p>
        <p>${escapeHTML(doctor.name || "Doctor name")}${doctor.qualification ? ` · ${escapeHTML(doctor.qualification)}` : ""}</p>
      </div>
    </header>
    <div class="prescription-title-row"><div><p class="eyebrow">PANCHAKARMA &amp; THERAPIES</p><h2>Session schedule</h2></div>
      <p><strong>Session period</strong><span>${formatDate(session.startDate)} – ${formatDate(session.endDate)}</span></p></div>
    <section class="prescription-print-section prescription-patient-summary"><h3>Patient details</h3>
      <div class="prescription-patient-grid">
        <p><strong>Patient name</strong><span>${escapeHTML(patient.name || "—")}</span></p>
        ${localStorage.getItem("as_role") === "receptionist" ? "" : `<p><strong>Patient ID</strong><span>${escapeHTML(patient.patientNumber || "—")}</span></p>`}
        <p><strong>Age / Gender</strong><span>${escapeHTML(patient.age ?? "—")} / ${escapeHTML(patient.gender || "—")}</span></p><p><strong>Date of birth</strong><span>${escapeHTML(formatDateOfBirth(patient.dateOfBirth) || "—")}</span></p>
        <p><strong>Mobile</strong><span>${escapeHTML(patient.mobile || "—")}</span></p>
        ${localStorage.getItem("as_role") === "receptionist" ? "" : `<p class="prescription-patient-wide"><strong>Address</strong><span>${escapeHTML(patient.address || "—")}</span></p>`}
      </div>
    </section>
    <section class="prescription-print-section"><h3>Therapy schedule</h3>
      <table class="prescription-medicine-table panchakarma-print-table">
        <thead><tr><th>Date</th><th>Therapy name</th><th>Time</th><th>Therapist ID</th><th>Charges</th></tr></thead>
        <tbody>${rows.map(row => `<tr><td${row.first ? ` rowspan="${row.count}"` : ""}>${row.first ? escapeHTML(formatDate(row.date)) : ""}</td><td>${escapeHTML(row.therapy.therapyName)}</td><td>${escapeHTML(row.therapy.time)}</td><td>${escapeHTML(row.therapy.therapistId || "—")}</td><td>${formatSessionCurrency(row.therapy.charges)}</td></tr>`).join("")}</tbody>
      </table>
      <div class="bill-total-box"><p class="bill-grand-total"><span>Total session charges</span><strong>${formatSessionCurrency(total)}</strong></p></div>
    </section>
    <footer class="prescription-signature"><div><span>Doctor's signature</span><strong>${escapeHTML(doctor.name || "Doctor name")}</strong></div></footer>
  `;
}
function formatSessionCurrency(amount) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(amount);
}
