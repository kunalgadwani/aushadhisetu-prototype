if (requireLogin()) initPatientDetails();

async function initPatientDetails() {
  const patientId = new URLSearchParams(location.search).get("id");
  if (!patientId) {
    showAlert("alert", "Select a patient from the patient directory.");
    document.getElementById("patientProfile").innerHTML = '<p class="muted">Patient details are unavailable.</p>';
    document.getElementById("patientVisits").innerHTML = '<p class="muted">Visit history is unavailable.</p>';
    return;
  }

  try {
    const encodedId = encodeURIComponent(patientId);
    const [patient, visits] = await Promise.all([
      api(`/patients/${encodedId}`),
      api(`/patients/${encodedId}/prescriptions`)
    ]);
    renderPatient(patient);
    renderPatientVisits(visits);
    document.title = `${patient.name} — AushadhiSetu`;
  } catch (error) {
    showAlert("alert", error.message);
    document.getElementById("patientProfile").innerHTML = '<p class="muted">Could not load this patient.</p>';
    document.getElementById("patientVisits").innerHTML = '<p class="muted">Could not load visit history.</p>';
  }
}

function renderPatient(patient) {
  const fields = [
    ["Patient ID", patient.patientNumber || "—"],
    ["Date of birth", formatDateOfBirth(patient.dateOfBirth) || "—"],
    ["Age", formatPatientAge(patient.age)],
    ["Gender", patient.gender || "—"],
    ...(patient.gender === "Female" ? [["Menstrual/obstetrical history", patient.menstrualObstetricalHistory || "—"]] : []),
    ["Mobile", patient.mobile || "—"],
    ["Address", patient.address || "—"],
    ["Past history", formatPatientHistory(patient.pastHistoryDisease, patient.pastHistory)],
    ["Family history", formatPatientHistory(patient.familyHistoryDisease, patient.familyHistory)],
    ["Registered", patient.createdAt ? formatDate(patient.createdAt) : "—"],
    ["Relevant notes", patient.notes || "—"]
  ];

  document.getElementById("patientProfile").innerHTML = `
    <div class="patient-profile-head">
      <div class="avatar patient-avatar">${escapeHTML((patient.name || "P").charAt(0).toUpperCase())}</div>
      <div><p class="eyebrow">PATIENT PROFILE</p><h2>${escapeHTML(patient.name || "Patient")}</h2><p class="muted">Registered in your clinic</p></div>
    </div>
    <div class="patient-info-grid">
      ${fields.map(([label, value]) => `<div class="patient-info-item${["Address", "Past history", "Family history", "Menstrual/obstetrical history", "Relevant notes"].includes(label) ? " patient-info-wide" : ""}"><small>${escapeHTML(label)}</small><span>${escapeHTML(value)}</span></div>`).join("")}
    </div>
  `;
}

function formatPatientHistory(disease, description) {
  const selectedDisease = (disease || "").trim();
  const details = (description || "").trim();
  if (selectedDisease && details) return `${selectedDisease}: ${details}`;
  return selectedDisease || details || "—";
}

function renderPatientVisits(visits) {
  const host = document.getElementById("patientVisits");
  host.innerHTML = visits.length ? visits.map(visit => `
    <article class="patient-visit-card">
      <div class="patient-visit-head">
        <div><p class="eyebrow">VISIT</p><h4>${escapeHTML(visit.diagnosis || "Visit recorded")}</h4></div>
        <time>${formatDate(visit.visitDate)}</time>
      </div>
      <div class="patient-visit-summary">
        <p><strong>Complaints</strong><span>${escapeHTML(visit.complaints || "—")}</span></p>
        <p><strong>Clinical assessment</strong><span>${escapeHTML(formatVisitAssessments(visit))}</span></p>
        <p><strong>Advice / follow-up</strong><span>${escapeHTML(visit.advice || "—")}</span></p>
      </div>
      <div class="patient-visit-medicines">
        <strong>Prescribed items</strong>
        ${(visit.medicines || []).length ? `<ul>${visit.medicines.map(medicine => {
          const composition = medicine.kind === "composition" && Array.isArray(medicine.ingredients)
            ? `Ingredients: ${medicine.ingredients.map(ingredient => `${ingredient.quantity} ${ingredient.unit} ${ingredient.name}`).join(" + ")}`
            : medicine.dosage;
          const details = [composition, medicine.duration, medicine.instructions].filter(Boolean).join(" · ");
          return `<li><span>${escapeHTML(medicine.name || "Prescription item")}</span><small>${escapeHTML(details || "No dosage details")}</small></li>`;
        }).join("")}</ul>` : '<p class="muted">No medicines recorded.</p>'}
      </div>
    </article>
  `).join("") : '<div class="patient-empty-visits"><span class="quick-icon green">▤</span><strong>No visits recorded yet</strong><p class="muted">Prescriptions for this patient will appear here.</p></div>';
}

function formatVisitAssessments(visit) {
  const assessments = Array.isArray(visit.symptomAssessments) && visit.symptomAssessments.length
    ? visit.symptomAssessments
    : (visit.diagnosis || visit.symptomDescription)
      ? [{ symptom: visit.diagnosis || "", description: visit.symptomDescription || "" }]
      : [];
  return assessments.length
    ? assessments.map(item => [item.symptom, item.description].filter(Boolean).join(": ")).join("; ")
    : "—";
}
