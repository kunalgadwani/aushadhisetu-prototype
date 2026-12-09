const patientDetailsReturnUrl = `${location.pathname}${location.search}`;
const patientDetailsId = new URLSearchParams(location.search).get("id");
const pastHistoryDialog = document.getElementById("pastHistoryDialog");
const pastHistoryForm = document.getElementById("pastHistoryForm");
const pastHistoryAlert = document.getElementById("pastHistoryAlert");
const historyDiseaseLanguages = ["english", "hindi", "marathi", "sanskrit"];
let historyDiseaseCatalogue = [];
let currentPatientGender = "";
let historyEnglishDiseaseNames = new Map();
const historyDiseasePickers = [];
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

document.getElementById("openPastHistory").addEventListener("click", openPastHistoryForm);
document.querySelectorAll("[data-close-past-history]").forEach(button => {
  button.addEventListener("click", () => pastHistoryDialog.close());
});
pastHistoryForm.addEventListener("submit", savePastHistory);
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

async function initPatientDetails() {
  const patientId = patientDetailsId;
  if (!patientId) {
    document.getElementById("openPariksha").classList.add("hidden");
    document.getElementById("openPastHistory").classList.add("hidden");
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
    const [patient, visits] = await Promise.all([
      api(`/patients/${encodedId}`),
      api(`/patients/${encodedId}/prescriptions`)
    ]);
    renderPatient(patient);
    const newSessionUrl = new URL("/panchakarma.html", location.origin);
    newSessionUrl.searchParams.set("patientId", patientId);
    document.getElementById("newSessionLink").href = `${newSessionUrl.pathname}${newSessionUrl.search}`;
    document.getElementById("newSessionLink").classList.remove("hidden");
    document.getElementById("appointmentBookingPatient").textContent = patient.name;
    document.getElementById("bookNextAppointment").disabled = false;
    document.getElementById("openPariksha").disabled = false;
    document.getElementById("openPastHistory").disabled = false;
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

async function loadHistoryDiseaseCatalogue() {
  if (historyDiseaseCatalogue.length) return;
  const response = await fetch("/data/diseases.json");
  if (!response.ok) throw new Error("Could not load disease options.");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Disease options are not in a valid list format.");
  historyDiseaseCatalogue = data.filter(entry =>
    entry && typeof entry.name === "string" &&
    Number.isInteger(entry.index) && entry.index >= 1 && entry.index <= 60 &&
    historyDiseaseLanguages.includes(entry.sub_category)
  );
  if (historyDiseaseCatalogue.length !== 240) throw new Error("Disease options must include 60 indexed diseases in each language.");
  for (const language of historyDiseaseLanguages) {
    const entries = historyDiseaseCatalogue.filter(entry => entry.sub_category === language);
    if (entries.length !== 60 || new Set(entries.map(entry => entry.index)).size !== 60) {
      throw new Error(`${language} disease options must have unique indexes from 1 to 60.`);
    }
  }
  historyEnglishDiseaseNames = new Map(historyDiseaseCatalogue
    .filter(entry => entry.sub_category === "english")
    .map(entry => [entry.index, entry.name]));
  initializeHistoryDiseasePickers();
}

function initializeHistoryDiseasePickers() {
  document.querySelectorAll("[data-history-disease-picker]").forEach(picker => {
    const fieldName = picker.dataset.historyDiseasePicker;
    const control = {
      picker, fieldName, field: pastHistoryForm.elements[fieldName],
      toggle: picker.querySelector(".disease-picker-toggle"),
      panel: picker.querySelector(".disease-picker-panel"),
      search: picker.querySelector(".disease-picker-search"),
      tabs: picker.querySelector(".disease-picker-languages"),
      options: picker.querySelector(".disease-picker-options"),
      activeLanguage: "english"
    };
    control.tabs.innerHTML = historyDiseaseLanguages.map(language =>
      `<button type="button" class="catalog-category${language === "english" ? " active" : ""}" role="tab" aria-selected="${language === "english"}" data-language="${language}">${language[0].toUpperCase() + language.slice(1)}</button>`
    ).join("");
    control.tabs.addEventListener("click", event => {
      const tab = event.target.closest("[data-language]");
      if (!tab) return;
      control.activeLanguage = tab.dataset.language;
      control.tabs.querySelectorAll("[data-language]").forEach(button => {
        const active = button === tab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
      });
      renderHistoryDiseaseOptions(control);
    });
    control.search.addEventListener("input", () => renderHistoryDiseaseOptions(control));
    control.toggle.addEventListener("click", () => {
      const open = control.panel.classList.contains("hidden");
      historyDiseasePickers.forEach(item => {
        item.panel.classList.add("hidden");
        item.toggle.setAttribute("aria-expanded", "false");
      });
      control.panel.classList.toggle("hidden", !open);
      control.toggle.setAttribute("aria-expanded", String(open));
      if (open) { renderHistoryDiseaseOptions(control); control.search.focus(); }
    });
    control.options.addEventListener("click", event => {
      const option = event.target.closest("[data-disease]");
      if (!option) return;
      control.field.value = option.dataset.disease;
      control.toggle.textContent = option.dataset.disease
        ? `#${option.dataset.index} · ${option.dataset.disease}` : "Select disease";
      control.search.value = "";
      control.panel.classList.add("hidden");
      control.toggle.setAttribute("aria-expanded", "false");
    });
    historyDiseasePickers.push(control);
  });
  document.addEventListener("click", event => historyDiseasePickers.forEach(control => {
    if (!control.picker.contains(event.target)) {
      control.panel.classList.add("hidden");
      control.toggle.setAttribute("aria-expanded", "false");
    }
  }));
}

function renderHistoryDiseaseOptions(control) {
  const query = control.search.value.trim().toLocaleLowerCase();
  const entries = historyDiseaseCatalogue.filter(entry =>
    entry.sub_category === control.activeLanguage &&
    (entry.name.toLocaleLowerCase().includes(query) ||
     historyEnglishDiseaseNames.get(entry.index).toLocaleLowerCase().includes(query) ||
     String(entry.index) === query)
  );
  control.options.replaceChildren();
  if (control.field.value) {
    const clear = document.createElement("button");
    clear.type = "button"; clear.className = "disease-picker-option";
    clear.setAttribute("role", "option"); clear.dataset.disease = "";
    clear.textContent = "Clear selection"; control.options.appendChild(clear);
  }
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "disease-picker-empty"; empty.textContent = "No matching diseases.";
    control.options.appendChild(empty); return;
  }
  entries.forEach(entry => {
    const option = document.createElement("button");
    option.type = "button"; option.className = "disease-picker-option";
    option.setAttribute("role", "option");
    option.dataset.disease = entry.name; option.dataset.index = entry.index;
    option.textContent = `#${entry.index} · ${entry.name}`;
    control.options.appendChild(option);
  });
}

function setHistoryDiseaseValue(fieldName, value) {
  const control = historyDiseasePickers.find(item => item.fieldName === fieldName);
  if (!control) return;
  control.field.value = value || "";
  const entry = historyDiseaseCatalogue.find(item => item.name === value);
  control.toggle.textContent = entry ? `#${entry.index} · ${value}` : value || "Select disease";
}

async function openPastHistoryForm() {
  pastHistoryAlert.classList.add("hidden");
  document.getElementById("savePastHistory").disabled = true;
  pastHistoryForm.reset();
  document.getElementById("menstrualObstetricalHistoryField").classList.toggle("hidden", currentPatientGender !== "Female");
  pastHistoryDialog.showModal();
  try {
    await loadHistoryDiseaseCatalogue();
    const details = await api(`/patients/${encodeURIComponent(patientDetailsId)}/past-history`);
    setHistoryDiseaseValue("pastHistoryDisease", details?.pastHistoryDisease);
    setHistoryDiseaseValue("familyHistoryDisease", details?.familyHistoryDisease);
    for (const field of ["pastHistory", "familyHistory", "notes", "menstrualObstetricalHistory", "weight", "bloodPressure", "spo2", "bloodGroup"]) {
      pastHistoryForm.elements[field].value = details?.[field] || "";
    }
    const legacyHeight = String(details?.height || "").trim().match(/^([0-9]+(?:[.,][0-9]+)?)\s*(cm|m|meter(?:s)?|ft|feet|foot(?:s)?)?$/i);
    pastHistoryForm.elements.height.value = legacyHeight ? legacyHeight[1].replace(",", ".") : (details?.height || "");
    const legacyUnit = String(details?.heightUnit || legacyHeight?.[2] || "cm").toLowerCase();
    pastHistoryForm.elements.heightUnit.value =
      ["m", "meter", "meters", "meter(s)"].includes(legacyUnit) ? "m" :
      ["ft", "feet", "foot", "feet/foot(s)"].includes(legacyUnit) ? "ft" : "cm";
  } catch (error) {
    showAlert(pastHistoryAlert, error.message);
  } finally {
    document.getElementById("savePastHistory").disabled = false;
  }
}

async function savePastHistory(event) {
  event.preventDefault();
  const submitButton = document.getElementById("savePastHistory");
  submitButton.disabled = true;
  pastHistoryAlert.classList.add("hidden");
  const details = Object.fromEntries(
    ["pastHistoryDisease", "pastHistory", "familyHistoryDisease", "familyHistory", "notes", "menstrualObstetricalHistory", "height", "heightUnit", "weight", "bloodPressure", "spo2", "bloodGroup"]
      .map(field => [field, pastHistoryForm.elements[field].value.trim()])
  );
  try {
    await api(`/patients/${encodeURIComponent(patientDetailsId)}/past-history`, {
      method: "PUT",
      body: JSON.stringify(details)
    });
    pastHistoryDialog.close();
    showAlert("alert", "Past history, family history, notes and patient measurements saved successfully.", "success");
  } catch (error) {
    showAlert(pastHistoryAlert, error.message);
  } finally {
    submitButton.disabled = false;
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
  const isReceptionist = localStorage.getItem("as_role") === "receptionist";
  currentPatientGender = patient.gender || "";
  document.getElementById("menstrualObstetricalHistoryField").classList.toggle("hidden", currentPatientGender !== "Female");
  document.getElementById("openPastHistory").classList.toggle("hidden", isReceptionist);
  const fields = [
    ["Patient ID", patient.patientNumber || "—"],
    ["Date of birth", formatDateOfBirth(patient.dateOfBirth) || "—"],
    ["Age", formatPatientAge(patient.age)],
    ["Gender", patient.gender || "—"],
    ["Mobile", patient.mobile || "—"],
    ["Address", patient.address || "—"],
    ["Registered", patient.createdAt ? formatDate(patient.createdAt) : "—"]
  ];

  document.getElementById("patientProfile").innerHTML = `
    <div class="patient-profile-head">
      <div class="avatar patient-avatar">${escapeHTML((patient.name || "P").charAt(0).toUpperCase())}</div>
      <div><p class="eyebrow">PATIENT PROFILE</p><h2>${escapeHTML(patient.name || "Patient")}</h2><p class="muted">Registered in your clinic</p></div>
    </div>
    <div class="patient-info-grid">
      ${fields.map(([label, value]) => `<div class="patient-info-item${["Address", "Menstrual/obstetrical history", "Relevant notes"].includes(label) ? " patient-info-wide" : ""}"><small>${escapeHTML(label)}</small><span>${escapeHTML(value)}</span></div>`).join("")}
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
            <a class="prescription-action" href="/bills.html?editId=${encodeURIComponent(visit._id)}">Edit bill</a>
            <button type="button" class="prescription-action danger" data-delete-visit="${escapeHTML(visit._id)}" data-record-type="bill" data-has-bill="true">Delete bill</button>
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
            ? `<a class="prescription-action" href="${withReturnTo(`/prescription-view.html?id=${encodeURIComponent(visit._id)}`, patientDetailsReturnUrl)}">View prescription</a><a class="prescription-action" href="${patientPrescriptionEditUrl(visit._id)}">Edit</a>`
            : visit.bill?.billNumber
              ? `<a class="prescription-action" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(visit._id)}`, patientDetailsReturnUrl)}">View bill</a><a class="prescription-action" href="/bills.html?editId=${encodeURIComponent(visit._id)}">Edit bill</a>`
              : ""}
          <button type="button" class="prescription-action danger" data-delete-visit="${escapeHTML(visit._id)}" data-record-type="visit" data-has-bill="${Boolean(visit.bill?.billNumber)}">Delete</button>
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
