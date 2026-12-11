initializeWeekCalendar(document.querySelector(".dashboard-calendar"));
initializeDashboardAppointments();
if (requireLogin()) {
  loadDashboard();
  startWaitingRoomRealtime();
}

let dashboardAppointments = new Map();
let activeDashboardAppointment = null;

function initializeDashboardAppointments() {
  const host = document.getElementById("upcomingAppointments");
  const dialog = document.getElementById("dashboardAppointmentDialog");
  const editForm = document.getElementById("dashboardAppointmentEditForm");
  if (!host || !dialog || !editForm) return;

  host.addEventListener("click", event => {
    const button = event.target.closest("[data-view-appointment], [data-edit-appointment], [data-complete-appointment], [data-delete-appointment]");
    if (!button) return;

    const appointment = dashboardAppointments.get(button.dataset.viewAppointment ||
      button.dataset.editAppointment || button.dataset.completeAppointment || button.dataset.deleteAppointment);
    if (!appointment) return;
    if (button.hasAttribute("data-view-appointment")) {
      showDashboardAppointment(appointment);
    } else if (button.hasAttribute("data-edit-appointment")) {
      showDashboardAppointment(appointment, true);
    } else {
      removeDashboardAppointment(appointment, button.hasAttribute("data-complete-appointment"), button);
    }
  });

  document.querySelectorAll("[data-close-dashboard-appointment]").forEach(button => {
    button.addEventListener("click", () => dialog.close());
  });
  document.getElementById("editDashboardAppointment").addEventListener("click", () => {
    if (activeDashboardAppointment) showDashboardAppointment(activeDashboardAppointment, true);
  });
  document.getElementById("cancelDashboardAppointmentEdit").addEventListener("click", () => {
    if (activeDashboardAppointment) showDashboardAppointment(activeDashboardAppointment);
  });
  editForm.addEventListener("submit", saveDashboardAppointment);
}

function localDateString(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}

function appointmentDateParts(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatAppointmentDate(value, options = { day: "numeric", month: "long", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-IN", options).format(appointmentDateParts(value));
}

function renderWaitingPatients(patients = []) {
  const host = document.getElementById("waitingPatients");
  const count = document.getElementById("waitingPatientCount");
  if (count) count.textContent = String(patients.length);
  if (!host) return;
  host.innerHTML = patients.length ? patients.map(patient => `
    <div class="person-row waiting-patient-row">
      <div class="person-main"><div class="avatar">${escapeHTML((patient.name || "P").charAt(0).toUpperCase())}</div>
        <div><strong>${escapeHTML(patient.name || "Patient")}</strong><small>${escapeHTML(patient.patientNumber || "")}${patient.mobile ? " · " + escapeHTML(patient.mobile) : ""}</small></div>
      </div>
      <span class="person-meta">Waiting</span>
    </div>
  `).join("") : '<div class="upcoming-empty" role="status"><span class="upcoming-empty-icon" aria-hidden="true">◷</span><strong>No patients waiting</strong><p>Receptionist check-ins will appear here.</p></div>';
}
function renderDashboardAppointments(appointments) {
  const host = document.getElementById("upcomingAppointments");
  const sortedAppointments = [...appointments].sort((first, second) =>
    first.scheduledDate.localeCompare(second.scheduledDate)
  );
  dashboardAppointments = new Map(sortedAppointments.map(appointment => [appointment._id, appointment]));
  if (!sortedAppointments.length) {
    host.innerHTML = '<div class="upcoming-empty" role="status"><span class="upcoming-empty-icon" aria-hidden="true">▦</span><strong>No appointments or sessions scheduled</strong><p>Newly booked appointments and sessions will appear here.</p></div>';
    return;
  }

  host.innerHTML = sortedAppointments.map(appointment => {
    const patient = appointment.patient || {};
    const patientName = patient.name || "Patient";
    const isPanchakarmaSession = appointment.source === "panchakarma";
    const visitType = isPanchakarmaSession ? "Panchakarma session" : appointment.type === "session" ? "Session" : "Appointment";
    const overdue = appointment.scheduledDate < localDateString();
    const date = appointmentDateParts(appointment.scheduledDate);
    const appointmentId = escapeHTML(appointment._id);
    const sessionTherapies = (appointment.therapies || []).map(therapy =>
      `${therapy.therapyName}${therapy.time ? ` · ${therapy.time}` : ""}`
    ).join("; ");
    return `
      <article class="upcoming-appointment-card${overdue ? " overdue" : ""}">
        <button class="upcoming-appointment-main" type="button" data-view-appointment="${appointmentId}" aria-label="View ${escapeHTML(visitType.toLowerCase())} for ${escapeHTML(patientName)} on ${escapeHTML(formatAppointmentDate(appointment.scheduledDate))}">
          <span class="upcoming-date-badge"><small>${escapeHTML(formatAppointmentDate(appointment.scheduledDate, { weekday: "short" }))}</small><strong>${date.getDate()}</strong></span>
          <span class="upcoming-appointment-copy"><strong>${escapeHTML(patientName)}</strong><small>${overdue ? "Past due · " : ""}${escapeHTML(visitType)} · ${escapeHTML(formatAppointmentDate(appointment.scheduledDate))}</small>${isPanchakarmaSession ? `<span class="upcoming-appointment-note"><strong>Therapies:</strong> ${escapeHTML(sessionTherapies)}</span>` : appointment.notes ? `<span class="upcoming-appointment-note">${escapeHTML(appointment.notes)}</span>` : ""}</span>
        </button>
        ${isPanchakarmaSession ? "" : `<div class="upcoming-appointment-actions">
          <button type="button" class="prescription-action" data-edit-appointment="${appointmentId}" aria-label="Edit or reschedule ${escapeHTML(patientName)}">Edit</button>
          <button type="button" class="prescription-action appointment-complete" data-complete-appointment="${appointmentId}" aria-label="Mark ${escapeHTML(patientName)} ${escapeHTML(visitType.toLowerCase())} completed">Complete</button>
          <button type="button" class="prescription-action danger" data-delete-appointment="${appointmentId}" aria-label="Delete ${escapeHTML(patientName)} appointment">Delete</button>
        </div>`}
      </article>
    `;
  }).join("");
}

function showDashboardAppointment(appointment, editing = false) {
  const dialog = document.getElementById("dashboardAppointmentDialog");
  const editForm = document.getElementById("dashboardAppointmentEditForm");
  const patient = appointment.patient || {};
  const isPanchakarmaSession = appointment.source === "panchakarma";
  activeDashboardAppointment = appointment;

  document.getElementById("dashboardAppointmentTitle").textContent =
    editing ? "Edit / reschedule visit" : "Appointment details";
  document.getElementById("dashboardAppointmentPatient").textContent =
    `${patient.name || "Patient"}${patient.patientNumber ? ` · ${patient.patientNumber}` : ""}`;
  document.getElementById("dashboardAppointmentDate").textContent = formatAppointmentDate(appointment.scheduledDate);
  document.getElementById("dashboardAppointmentType").textContent =
    isPanchakarmaSession ? "Panchakarma session" : appointment.type === "session" ? "Session" : "Appointment";
  document.getElementById("dashboardAppointmentNotes").textContent = appointment.notes || "No notes";
  document.getElementById("dashboardAppointmentNotesRow").hidden = isPanchakarmaSession;
  document.getElementById("dashboardSessionTherapiesRow").hidden = !isPanchakarmaSession;
  document.getElementById("dashboardSessionTherapies").textContent = (appointment.therapies || [])
    .map(therapy => `${therapy.therapyName}${therapy.time ? ` · ${therapy.time}` : ""}${therapy.therapistId ? ` · Therapist: ${therapy.therapistId}` : ""}`)
    .join("; ");
  document.getElementById("dashboardAppointmentPatientLink").href =
    `/patient-details.html?id=${encodeURIComponent(patient._id || appointment.patient)}`;
  const sessionLink = document.getElementById("dashboardSessionLink");
  sessionLink.hidden = !isPanchakarmaSession;
  if (isPanchakarmaSession) sessionLink.href = `/panchakarma-session-view.html?id=${encodeURIComponent(appointment.sessionId)}`;
  document.getElementById("dashboardAppointmentDetails").hidden = editing;
  editForm.hidden = !editing;
  document.getElementById("editDashboardAppointment").hidden = editing || isPanchakarmaSession;
  document.getElementById("cancelDashboardAppointmentEdit").hidden = !editing || isPanchakarmaSession;
  document.getElementById("saveDashboardAppointment").hidden = !editing || isPanchakarmaSession;
  document.getElementById("dashboardAppointmentAlert").classList.add("hidden");

  if (editing) {
    editForm.elements.scheduledDate.min = localDateString();
    editForm.elements.scheduledDate.value = appointment.scheduledDate;
    editForm.elements.type.value = appointment.type;
    editForm.elements.notes.value = appointment.notes || "";
  }
  if (!dialog.open) dialog.showModal();
}

async function saveDashboardAppointment(event) {
  event.preventDefault();
  if (!activeDashboardAppointment || !event.currentTarget.reportValidity()) return;

  const form = event.currentTarget;
  const saveButton = document.getElementById("saveDashboardAppointment");
  saveButton.disabled = true;
  try {
    const updatedAppointment = await api(`/appointments/${encodeURIComponent(activeDashboardAppointment._id)}`, {
      method: "PUT",
      body: JSON.stringify({
        scheduledDate: form.elements.scheduledDate.value,
        type: form.elements.type.value,
        notes: form.elements.notes.value
      })
    });
    const appointments = [...dashboardAppointments.values()].map(appointment =>
      appointment._id === updatedAppointment._id ? updatedAppointment : appointment
    );
    renderDashboardAppointments(appointments);
    document.getElementById("dashboardAppointmentDialog").close();
    showAlert("appointmentAlert", "Appointment updated successfully.", "success");
  } catch (error) {
    showAlert("dashboardAppointmentAlert", error.message);
  } finally {
    saveButton.disabled = false;
  }
}

async function removeDashboardAppointment(appointment, completed, button) {
  const patientName = appointment.patient?.name || "this patient";
  const visitType = appointment.type === "session" ? "session" : "appointment";
  const confirmation = completed
    ? `Mark ${patientName}'s ${visitType} as completed? It will be removed from upcoming appointments.`
    : `Delete ${patientName}'s ${visitType}? This action cannot be undone.`;
  if (!window.confirm(confirmation)) return;

  button.disabled = true;
  try {
    await api(`/appointments/${encodeURIComponent(appointment._id)}`, { method: "DELETE" });
    renderDashboardAppointments([...dashboardAppointments.values()].filter(item => item._id !== appointment._id));
    showAlert("appointmentAlert", completed
      ? `${visitType[0].toUpperCase()}${visitType.slice(1)} completed and removed.`
      : `${visitType[0].toUpperCase()}${visitType.slice(1)} deleted.`, "success");
  } catch (error) {
    showAlert("appointmentAlert", error.message);
    button.disabled = false;
  }
}

async function loadDashboard() {
  const doctor = savedDoctor();
  document.getElementById("welcomeName").textContent = doctor?.name || "Doctor";
  document.getElementById("welcomeTitle").textContent = `Welcome back, ${doctor?.name?.split(" ")[0] || "Doctor"}`;
  document.getElementById("clinicId").textContent = doctor?.clinicId || "—";
  try {
    const data = await api("/dashboard/summary");
    document.getElementById("patientCount").textContent = data.patients;
    document.getElementById("prescriptionCount").textContent = data.prescriptions;
    const host = document.getElementById("recentPatients");
    host.innerHTML = data.recentPatients.length ? data.recentPatients.map(p => `
      <div class="person-row"><div class="person-main"><div class="avatar">${escapeHTML(p.name.charAt(0).toUpperCase())}</div><div><strong>${escapeHTML(p.name)}</strong><small>${escapeHTML(p.patientNumber)}</small></div></div><span class="person-meta">${formatDate(p.createdAt)}</span></div>
    `).join("") : '<p class="muted">No patients yet. Add your first patient to get started.</p>';
  } catch (error) { showAlert(document.querySelector(".welcome-panel"), error.message); }
  try {
    const [appointments, waitingPatients] = await Promise.all([
      api("/appointments"),
      api("/dashboard/waiting-patients")
    ]);
    renderWaitingPatients(waitingPatients);
    renderDashboardAppointments(appointments);
  } catch (error) {
    showAlert("appointmentAlert", error.message);
  }
}


function startWaitingRoomRealtime() {
  if (localStorage.getItem("as_role") === "receptionist" || typeof window.io !== "function") return;

  const socket = window.io({
    auth: { token: token() }
  });

  async function refreshWaitingPatients() {
    try {
      const patients = await api("/dashboard/waiting-patients");
      renderWaitingPatients(patients);
    } catch (error) {
      console.error("Could not refresh waiting patients:", error.message);
    }
  }

  socket.on("connect", refreshWaitingPatients);
  socket.on("waiting-patients:updated", refreshWaitingPatients);
  socket.on("connect_error", error => {
    console.error("Waiting-room live connection failed:", error.message);
  });
}
