const patientDetailsReturnUrl = `${location.pathname}${location.search}`;
const patientDetailsId = new URLSearchParams(location.search).get("id");
const parikshaDialog = document.getElementById("parikshaDialog");
const parikshaForm = document.getElementById("parikshaForm");
const parikshaSections = document.getElementById("parikshaSections");
let parikshaCatalog;
const appointmentBookingDialog = document.getElementById("appointmentBookingDialog");
const appointmentBookingForm = document.getElementById("appointmentBookingForm");
const appointmentBookingDate = appointmentBookingForm.elements.scheduledDate;
const appointmentBookingAlert = document.getElementById("appointmentBookingAlert");
const bookingCalendar = initializeWeekCalendar(document.querySelector("[data-booking-calendar]"), {
  minDate: new Date(),
  onSelect(date) {
    appointmentBookingDate.value = [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }
});

document.getElementById("bookNextAppointment").addEventListener("click", () => {
  bookingCalendar.setSelectedDate(new Date());
  appointmentBookingAlert.classList.add("hidden");
  appointmentBookingDialog.showModal();
});

document.getElementById("openPariksha").addEventListener("click", openParikshaChart);
document.querySelectorAll("[data-close-pariksha]").forEach(button => {
  button.addEventListener("click", () => parikshaDialog.close());
});
parikshaForm.addEventListener("submit", savePariksha);

document.querySelectorAll("[data-close-appointment-dialog]").forEach(button => {
  button.addEventListener("click", () => appointmentBookingDialog.close());
});

appointmentBookingForm.addEventListener("submit", async event => {
  event.preventDefault();
  if (!patientDetailsId || !appointmentBookingDate.value || !appointmentBookingForm.reportValidity()) return;

  const submitButton = document.getElementById("bookAppointmentSubmit");
  submitButton.disabled = true;
  appointmentBookingAlert.classList.add("hidden");
  try {
    const appointment = await api("/appointments", {
      method: "POST",
      body: JSON.stringify({
        patientId: patientDetailsId,
        scheduledDate: appointmentBookingDate.value,
        type: appointmentBookingForm.elements.type.value,
        notes: appointmentBookingForm.elements.notes.value
      })
    });
    appointmentBookingDialog.close();
    appointmentBookingForm.reset();
    const visitType = appointment.type === "session" ? "Session" : "Appointment";
    showAlert("alert", `${visitType} booked for ${formatAppointmentDate(appointment.scheduledDate)}.`, "success");
  } catch (error) {
    showAlert(appointmentBookingAlert, error.message);
  } finally {
    submitButton.disabled = false;
  }
});

function formatAppointmentDate(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(new Date(year, month - 1, day));
}

document.querySelector(".patient-record-tabs").addEventListener("click", event => {
  const selectedTab = event.target.closest("[data-patient-record-tab]");
  if (!selectedTab) return;
  document.querySelectorAll("[data-patient-record-tab]").forEach(tab => {
    const active = tab === selectedTab;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll("[data-patient-record-panel]").forEach(panel => {
    panel.hidden = panel.dataset.patientRecordPanel !== selectedTab.dataset.patientRecordTab;
  });
});

document.getElementById("patientVisits").addEventListener("click", async event => {
  const deleteButton = event.target.closest("[data-delete-visit]");
  const hasBill = deleteButton?.dataset.hasBill === "true";
  const isBillOnly = deleteButton?.dataset.recordType === "bill";
  const confirmation = isBillOnly
    ? "Delete this standalone bill? Its bill number will be available for reuse."
    : hasBill
    ? "Delete this visit and its recorded bill? The bill number will be available for reuse."
    : "Delete this visit? This action cannot be undone.";
  if (!deleteButton || !window.confirm(confirmation)) return;

  deleteButton.disabled = true;
  try {
    const recordId = encodeURIComponent(deleteButton.dataset.deleteVisit);
    await api(`${isBillOnly ? "/bills" : "/prescriptions"}/${recordId}`, { method: "DELETE" });
    const visits = await api(`/patients/${encodeURIComponent(patientDetailsId)}/prescriptions`);
    renderPatientVisits(visits);
    renderPatientBills(visits);
    showAlert("alert", isBillOnly
      ? "Bill deleted successfully."
      : hasBill ? "Visit and bill deleted successfully." : "Visit deleted successfully.", "success");
  } catch (error) {
    showAlert("alert", error.message);
  } finally {
    if (deleteButton.isConnected) deleteButton.disabled = false;
  }
});

if (requireLogin()) initPatientDetails();

function configureReceptionistPatientRecords() {
  // Apply receptionist restrictions before any network request so clinical tabs
  // never flash on screen while patient details are loading.
  document.getElementById("openPariksha").hidden = true;
  document.getElementById("bookNextAppointment").hidden = true;
  document.getElementById("newVisitLink").hidden = true;
  document.getElementById("newSessionLink").hidden = true;
  document.getElementById("savePariksha").hidden = true;

  document.querySelectorAll('[data-patient-record-tab="visits"], [data-patient-record-tab="sessions"]').forEach(tab => {
    tab.hidden = true;
    tab.classList.add("hidden");
    tab.classList.remove("active");
    tab.setAttribute("aria-pressed", "false");
  });
  document.querySelectorAll('[data-patient-record-panel="visits"], [data-patient-record-panel="sessions"]').forEach(panel => {
    panel.hidden = true;
    panel.classList.add("hidden");
  });
  const billsTab = document.querySelector('[data-patient-record-tab="bills"]');
  billsTab?.classList.add("active");
  billsTab?.setAttribute("aria-pressed", "true");
  const billsPanel = document.querySelector('[data-patient-record-panel="bills"]');
  if (billsPanel) billsPanel.hidden = false;
}

async function initPatientDetails() {
  const patientId = patientDetailsId;
  const receptionist = localStorage.getItem("as_role") === "receptionist";
  if (receptionist) configureReceptionistPatientRecords();
  if (!patientId) {
    document.getElementById("openPariksha").classList.add("hidden");
    document.getElementById("bookNextAppointment").classList.add("hidden");
    document.getElementById("newVisitLink").classList.add("hidden");
    document.getElementById("newSessionLink").classList.add("hidden");
    showAlert("alert", "Select a patient from the patient directory.");
    document.getElementById("patientProfile").innerHTML = '<p class="muted">Patient details are unavailable.</p>';
    document.getElementById("patientVisits").innerHTML = '<p class="muted">Visit history is unavailable.</p>';
    document.getElementById("patientBills").innerHTML = '<p class="muted">Bill history is unavailable.</p>';
    document.getElementById("patientSessions").innerHTML = '<p class="muted">Session history is unavailable.</p>';
    return;
  }

  const newVisitUrl = new URL("/prescriptions.html", location.origin);
  newVisitUrl.searchParams.set("patientId", patientId);
  newVisitUrl.searchParams.set("returnTo", patientDetailsReturnUrl);
  newVisitUrl.hash = "new";
  document.getElementById("newVisitLink").href =
    `${newVisitUrl.pathname}${newVisitUrl.search}${newVisitUrl.hash}`;
  try {
    const encodedId = encodeURIComponent(patientId);
    const patient = await api(`/patients/${encodedId}`);
    if (receptionist) {
      document.getElementById("openPariksha").hidden = true;
      document.getElementById("bookNextAppointment").hidden = true;
      document.getElementById("newVisitLink").hidden = true;
      document.getElementById("newSessionLink").hidden = true;
      document.getElementById("savePariksha").hidden = true;

      renderPatient(patient);
      document.title = `${patient.name} — AushadhiSetu`;
      try {
        const billRecords = await api("/bills");
        renderPatientBills(billRecords.filter(record =>
          String(record.patient?._id || record.patient) === String(patientId)
        ));
      } catch (error) {
        document.getElementById("patientBills").innerHTML =
          `<p class="muted">Could not load bills: ${escapeHTML(error.message)}</p>`;
      }
      return;
    }
    // Render the patient's core profile as soon as it is fetched. Loading visit,
    // bill, or session history must never keep the profile stuck on its loading state.
    renderPatient(patient);
    const newSessionUrl = new URL("/panchakarma.html", location.origin);
    newSessionUrl.searchParams.set("patientId", patientId);
    if (!receptionist) {
      document.getElementById("newSessionLink").href = `${newSessionUrl.pathname}${newSessionUrl.search}`;
      document.getElementById("newSessionLink").classList.remove("hidden");
    }
    document.getElementById("appointmentBookingPatient").textContent = patient.name;
    document.getElementById("bookNextAppointment").disabled = false;
    document.getElementById("openPariksha").disabled = false;
    const visits = await api(`/patients/${encodedId}/prescriptions`);
    renderPatientVisits(visits);
    renderPatientBills(visits);
    document.title = `${patient.name} — AushadhiSetu`;
    try {
      renderPatientSessions(await api(`/patients/${encodedId}/sessions`));
    } catch (error) {
      document.getElementById("patientSessions").innerHTML =
        `<p class="muted">${escapeHTML(`Could not load sessions: ${error.message}`)}</p>`;
    }
  } catch (error) {
    showAlert("alert", error.message);
    document.getElementById("patientProfile").innerHTML = '<p class="muted">Could not load this patient.</p>';
    document.getElementById("patientVisits").innerHTML = '<p class="muted">Could not load visit history.</p>';
    document.getElementById("patientBills").innerHTML = '<p class="muted">Could not load bills.</p>';
    document.getElementById("patientSessions").innerHTML = '<p class="muted">Could not load sessions.</p>';
    document.getElementById("newSessionLink").classList.add("hidden");
  }

}

async function openParikshaChart() {
  const alert = document.getElementById("parikshaAlert");
  document.getElementById("savePariksha").disabled = true;
  alert.classList.add("hidden");
  parikshaSections.innerHTML = '<p class="muted">Loading Pariksha chart…</p>';
  parikshaDialog.showModal();
  try {
    if (!parikshaCatalog) {
      const response = await fetch("/data/pariksha.json");
      if (!response.ok) throw new Error("Could not load the Pariksha parameters.");
      parikshaCatalog = await response.json();
    }
    const savedDetails = await api(`/patients/${encodeURIComponent(patientDetailsId)}/pariksha`);
    renderParikshaChart(savedDetails || {});
    document.getElementById("savePariksha").disabled = false;
  } catch (error) {
    parikshaSections.replaceChildren();
    showAlert(alert, error.message);
  }
}

function renderParikshaChart(savedDetails) {
  const sectionTitles = {
    "Samprapti": "Samprapti",
    "Ashtvidh Pariksha": "Ashtavidh Pariksha",
    "Dashavidha Pariksha": "Dashavidh Pariksha"
  };
  parikshaSections.innerHTML = `<div class="pariksha-sections">
    ${Object.entries(parikshaCatalog).map(([section, details]) => `
      <section class="pariksha-section">
        <h3>${escapeHTML(sectionTitles[section] || section)}</h3>
        <div class="table-wrap">
          <table class="pariksha-table">
            <thead><tr><th scope="col">Parameter</th><th scope="col">Value</th></tr></thead>
            <tbody>${details.rows.map(row => {
              const selectedValue = savedDetails[section]?.[row.parameter] || "";
              return `<tr>
                <th scope="row">${escapeHTML(row.parameter)}</th>
                <td><select data-pariksha-section="${escapeHTML(section)}" data-pariksha-parameter="${escapeHTML(row.parameter)}" aria-label="${escapeHTML(`${sectionTitles[section] || section}: ${row.parameter}`)}">
                  <option value="">Select a value</option>
                  ${row.values.map(value => `<option value="${escapeHTML(value)}"${value === selectedValue ? " selected" : ""}>${escapeHTML(value)}</option>`).join("")}
                </select></td>
              </tr>`;
            }).join("")}</tbody>
          </table>
        </div>
      </section>
    `).join("")}
  </div>`;
  if (localStorage.getItem("as_role") === "receptionist") {
    parikshaSections.querySelectorAll("select").forEach(select => {
      select.disabled = true;
    });
  }
}

async function savePariksha(event) {
  event.preventDefault();
  const submitButton = document.getElementById("savePariksha");
  submitButton.disabled = true;
  document.getElementById("parikshaAlert").classList.add("hidden");
  const pariksha = {};
  parikshaSections.querySelectorAll("[data-pariksha-section]").forEach(select => {
    if (!select.value) return;
    const section = select.dataset.parikshaSection;
    if (!pariksha[section]) pariksha[section] = {};
    pariksha[section][select.dataset.parikshaParameter] = select.value;
  });
  try {
    await api(`/patients/${encodeURIComponent(patientDetailsId)}/pariksha`, {
      method: "PUT",
      body: JSON.stringify(pariksha)
    });
    parikshaDialog.close();
    showAlert("alert", "Rugna Pariksha progress saved. Reopen it to complete or edit it.", "success");
  } catch (error) {
    showAlert("parikshaAlert", error.message);
  } finally {
    submitButton.disabled = false;
  }
}

function renderPatient(patient) {
  const receptionist = localStorage.getItem("as_role") === "receptionist";
  const fields = receptionist ? [
    ["Age", formatPatientAge(patient.age)],
    ["Date of birth", formatDateOfBirth(patient.dateOfBirth) || "—"],
    ["Gender", patient.gender || "—"],
    ["Mobile number", patient.mobile || "—"]
  ] : [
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
  const receptionist = localStorage.getItem("as_role") === "receptionist";
  host.innerHTML = visits.length ? visits.map(visit => {
    if (visit.recordType === "bill") {
      return `
        <details class="patient-visit-card patient-bill-history-card">
          <summary class="patient-visit-head">
            <div><p class="eyebrow">STANDALONE BILL</p><h4>${escapeHTML(visit.bill?.diagnosis || "Bill recorded")}</h4></div>
            <time>${formatDate(visit.visitDate)}</time>
          </summary>
          <div class="patient-visit-summary">
            <p><strong>Bill number</strong><span>${escapeHTML(visit.bill?.billNumber || "—")}</span></p>
            <p><strong>Total</strong><span>${formatPatientBillCurrency((visit.bill?.diagnosisFee || 0) +
              (visit.bill?.medicineItems || []).reduce((sum, item) => sum + item.price, 0))}</span></p>
          </div>
          <div class="patient-visit-actions">
            <a class="prescription-action" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(visit._id)}`, patientDetailsReturnUrl)}">View bill</a>
            ${receptionist ? "" : `<a class="prescription-action" href="/bills.html?editId=${encodeURIComponent(visit._id)}">Edit bill</a><button type="button" class="prescription-action danger" data-delete-visit="${escapeHTML(visit._id)}" data-record-type="bill" data-has-bill="true">Delete bill</button>`}
          </div>
        </details>
      `;
    }

    return `
      <details class="patient-visit-card">
        <summary class="patient-visit-head">
          <div><p class="eyebrow">VISIT</p><h4>${escapeHTML(visit.diagnosis || "Visit recorded")}</h4></div>
          <time>${formatDate(visit.visitDate)}</time>
        </summary>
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
        <div class="patient-visit-actions">
          ${visit.medicines?.length
            ? `<a class="prescription-action" href="${withReturnTo(`/prescription-view.html?id=${encodeURIComponent(visit._id)}`, patientDetailsReturnUrl)}">View prescription</a>${receptionist ? "" : `<a class="prescription-action" href="${patientPrescriptionEditUrl(visit._id)}">Edit</a>`}`
            : visit.bill?.billNumber
              ? `<a class="prescription-action" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(visit._id)}`, patientDetailsReturnUrl)}">View bill</a>${receptionist ? "" : `<a class="prescription-action" href="/bills.html?editId=${encodeURIComponent(visit._id)}">Edit bill</a>`}`
              : ""}
          ${receptionist ? "" : `<button type="button" class="prescription-action danger" data-delete-visit="${escapeHTML(visit._id)}" data-record-type="visit" data-has-bill="${Boolean(visit.bill?.billNumber)}">Delete</button>`}
        </div>
      </details>
    `;
  }).join("") : '<div class="patient-empty-visits"><span class="quick-icon green">▤</span><strong>No visits recorded yet</strong><p class="muted">Visits and standalone bills for this patient will appear here.</p></div>';
}

function patientPrescriptionEditUrl(prescriptionId) {
  const url = new URL("/prescriptions.html", location.origin);
  url.searchParams.set("editId", prescriptionId);
  url.searchParams.set("patientId", patientDetailsId);
  url.searchParams.set("returnTo", patientDetailsReturnUrl);
  url.hash = "edit";
  return `${url.pathname}${url.search}${url.hash}`;
}

function renderPatientBills(visits) {
  const bills = visits
    .filter(visit => visit.bill?.billNumber)
    .sort((left, right) =>
      new Date(right.bill.issuedAt || right.visitDate) - new Date(left.bill.issuedAt || left.visitDate)
    );
  const host = document.getElementById("patientBills");
  host.innerHTML = bills.length ? bills.map(visit => {
    const bill = visit.bill;
    const total = bill.diagnosisFee + (bill.medicineItems || [])
      .reduce((sum, item) => sum + item.price, 0);
    return `
      <article class="patient-bill-card">
        <div><strong>${escapeHTML(bill.billNumber)}</strong><small>${formatDate(bill.issuedAt || visit.visitDate)}</small></div>
        <strong class="patient-bill-total">${formatPatientBillCurrency(total)}</strong>
        <a class="prescription-action" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(visit._id)}`, patientDetailsReturnUrl)}">View bill</a>
      </article>
    `;
  }).join("") : '<div class="patient-empty-bills"><strong>No bills recorded yet</strong><p class="muted">Bills for this patient will appear here.</p></div>';
}

function renderPatientSessions(sessions) {
  const host = document.getElementById("patientSessions");
  host.innerHTML = sessions.length ? sessions.map(session => {
    const days = [...(session.sessionDays || [])].sort((left, right) =>
      new Date(left.date) - new Date(right.date)
    );
    const total = days.reduce((sum, day) => sum +
      (day.therapies || []).reduce((dayTotal, therapy) => dayTotal + Number(therapy.charges || 0), 0), 0);
    const startDate = formatDate(session.startDate);
    const endDate = formatDate(session.endDate);
    const dateRange = startDate === endDate ? startDate : `${startDate} – ${endDate}`;
    return `
      <details class="patient-visit-card patient-session-record">
        <summary class="patient-visit-head">
          <div><p class="eyebrow">PANCHAKARMA SESSION</p><h4>${days.length} session ${days.length === 1 ? "date" : "dates"}</h4></div>
          <time>${escapeHTML(dateRange)}</time>
        </summary>
        <div class="patient-visit-summary">
          <p><strong>Session dates</strong><span>${days.length}</span></p>
          <p><strong>Total charges</strong><span>${formatPatientBillCurrency(total)}</span></p>
        </div>
        <div class="patient-session-days">
          ${days.map(day => `
            <section class="patient-session-day">
              <h5>${escapeHTML(formatDate(day.date))}</h5>
              ${(day.therapies || []).length ? `<ul class="patient-session-therapy-list">${day.therapies.map(therapy => {
                const details = [therapy.time, therapy.therapistId ? `Therapist: ${therapy.therapistId}` : ""]
                  .filter(Boolean).join(" · ");
                return `<li><div><strong>${escapeHTML(therapy.therapyName || "Therapy")}</strong><small>${escapeHTML(details)}</small></div><strong>${formatPatientBillCurrency(Number(therapy.charges || 0))}</strong></li>`;
              }).join("")}</ul>` : '<p class="muted">No therapies recorded for this date.</p>'}
            </section>
          `).join("")}
        </div>
        <div class="patient-visit-actions">
          <a class="prescription-action" href="${withReturnTo(`/panchakarma-session-view.html?id=${encodeURIComponent(session._id)}`, patientDetailsReturnUrl)}">View / print session</a>
          ${session.billRecord ? `<a class="prescription-action" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(session.billRecord)}`, patientDetailsReturnUrl)}">View bill</a>` : ""}
        </div>
      </details>
    `;
  }).join("") : '<div class="patient-empty-visits"><span class="quick-icon green">✚</span><strong>No Panchakarma sessions booked</strong><p class="muted">Booked sessions for this patient will appear here.</p></div>';
}

function formatPatientBillCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
  }).format(amount);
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
