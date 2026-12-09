const API = "";
let splashAssetsLoaded = document.readyState === "complete";
let splashMinimumDurationElapsed = false;
let splashTimer;
function removeSplashWhenReady() {
  if (splashAssetsLoaded && splashMinimumDurationElapsed) {
    document.getElementById("splash-screen")?.remove();
  }
}
function showSplash() {
  let splash = document.getElementById("splash-screen");
  if (!splash) {
    splash = document.createElement("div");
    splash.id = "splash-screen";
    splash.className = "splash-screen";
    splash.setAttribute("role", "status");
    splash.setAttribute("aria-live", "polite");
    const logo = document.createElement("img");
    logo.className = "splash-logo";
    logo.src = "https://res.cloudinary.com/bvvg5zgm/image/upload/f_auto,q_auto/Logo";
    logo.alt = "AushadhiSetu logo";
    const welcome = document.createElement("p");
    welcome.className = "splash-welcome";
    welcome.textContent = "Welcome to AushadhiSetu";
    splash.append(logo, welcome);
    document.body.prepend(splash);
  }

  splashMinimumDurationElapsed = false;
  window.clearTimeout(splashTimer);
  splashTimer = window.setTimeout(() => {
    splashMinimumDurationElapsed = true;
    removeSplashWhenReady();
  }, 5000);
}
if (["/", "/index.html"].includes(location.pathname)) {
  if (!splashAssetsLoaded) {
    window.addEventListener("load", () => {
      splashAssetsLoaded = true;
      removeSplashWhenReady();
    }, { once: true });
  }
  showSplash();
}
const token = () => localStorage.getItem("as_token");
const savedDoctor = () => {
  try { return JSON.parse(localStorage.getItem("as_doctor") || "null"); } catch { return null; }
};
function setSession(data) {
  localStorage.setItem("as_token", data.token);
  localStorage.setItem("as_doctor", JSON.stringify(data.doctor));
  if (data.receptionist) {
    localStorage.setItem("as_role", "receptionist");
    localStorage.setItem("as_receptionist", JSON.stringify(data.receptionist));
  }
  else if (data.role) localStorage.setItem("as_role", data.role);
  else if (!localStorage.getItem("as_role")) localStorage.setItem("as_role", "doctor");
}
function logout() {
  localStorage.removeItem("as_token");
  localStorage.removeItem("as_doctor");
  localStorage.removeItem("as_role");
  localStorage.removeItem("as_receptionist");
  window.location.href = "/";
}
function updateSidebarDoctor(doctor) {
  document.querySelectorAll("#sideName").forEach(el => el.textContent = doctor?.name || "Doctor");
  document.querySelectorAll("#sideClinic").forEach(el => el.textContent = doctor?.clinicId || "Clinic");
  document.querySelectorAll("#sideAvatar").forEach(el => el.textContent = (doctor?.name || "D").charAt(0).toUpperCase());
}
document.querySelectorAll(".sidebar nav").forEach(nav => {
  let billsLink = nav.querySelector('a[href="/bills.html"]');
  if (!billsLink) {
    const prescriptionsLink = nav.querySelector('a[href="/prescriptions.html"]');
    if (!prescriptionsLink) return;
    billsLink = document.createElement("a");
    billsLink.className = "nav-link";
    billsLink.href = "/bills.html";
    billsLink.innerHTML = '▣ <span>Bills</span>';
    prescriptionsLink.insertAdjacentElement("afterend", billsLink);
  }
  let panchakarmaLink = nav.querySelector('a[href="/panchakarma.html"]');
  if (!panchakarmaLink) {
    panchakarmaLink = document.createElement("a");
    panchakarmaLink.className = "nav-link";
    panchakarmaLink.href = "/panchakarma.html";
    panchakarmaLink.innerHTML = '✚ <span>Panchakarma &amp; Therapies</span>';
    billsLink.insertAdjacentElement("afterend", panchakarmaLink);
  }
  if (location.pathname === "/bills.html") {
    nav.querySelectorAll(".nav-link").forEach(link => link.classList.remove("active"));
    billsLink.classList.add("active");
  } else if (location.pathname === "/panchakarma.html") {
    nav.querySelectorAll(".nav-link").forEach(link => link.classList.remove("active"));
    panchakarmaLink.classList.add("active");
  }
  let receptionistsLink = nav.querySelector('a[href="/receptionists.html"]');
  if (!receptionistsLink) {
    receptionistsLink = document.createElement("a");
    receptionistsLink.className = "nav-link";
    receptionistsLink.href = "/receptionists.html";
    receptionistsLink.innerHTML = '♙ <span>Receptionists</span>';
    panchakarmaLink.insertAdjacentElement("afterend", receptionistsLink);
  }
  if (location.pathname === "/receptionists.html") {
    nav.querySelectorAll(".nav-link").forEach(link => link.classList.remove("active"));
    receptionistsLink.classList.add("active");
  }
  if (localStorage.getItem("as_role") === "receptionist") receptionistsLink.hidden = true;
});
function applyReceptionistShell() {
  let receptionist = {};
  try {
    receptionist = JSON.parse(localStorage.getItem("as_receptionist") || "{}") || {};
  } catch {
    receptionist = {};
  }

  const allowedPages = [
    "/patients.html", "/patient-details.html", "/panchakarma.html", "/panchakarma-session-view.html", "/bills.html"
  ];
  if (location.pathname === "/dashboard.html" || location.pathname === "/") {
    window.location.replace("/patients.html");
    return false;
  }
  if (!allowedPages.includes(location.pathname)) {
    window.location.replace("/patients.html");
    return false;
  }

  document.body.classList.add("receptionist-mode");
  document.querySelectorAll(".sidebar nav").forEach(nav => {
    nav.querySelectorAll("a.nav-link").forEach(link => {
      const href = link.getAttribute("href");
      const visible = ["/patients.html", "/panchakarma.html", "/bills.html"].includes(href);
      link.style.display = visible ? "flex" : "none";
      link.hidden = !visible;
    });
    const label = nav.querySelector(".nav-label");
    if (label) label.style.display = "none";
  });

  document.querySelectorAll(".side-brand").forEach(brand => {
    brand.href = "/patients.html";
  });
  document.querySelectorAll(".side-doctor").forEach(profile => {
    profile.style.display = "none";
  });

  const moveAction = (buttonId, targetSelector) => {
    const button = document.getElementById(buttonId);
    const target = document.querySelector(targetSelector);
    if (button && target) target.appendChild(button);
  };
  moveAction("showNewBill", "#billList") ;
  const billButton = document.getElementById("showNewBill");
  if (billButton) {
    const panelHead = billButton.closest(".panel")?.querySelector(".panel-head");
    if (panelHead) panelHead.appendChild(billButton);
  }
  const sessionButton = document.getElementById("showNewSession");
  if (sessionButton) {
    const panelHead = document.getElementById("panchakarmaSessionList")?.closest(".panel")?.querySelector(".panel-head");
    if (panelHead) panelHead.appendChild(sessionButton);
  }

  const topbar = document.querySelector(".main-content > .topbar");
  if (topbar) {
    const date = new Date().toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric"
    });
    const dateLabel = document.createElement("span");
    dateLabel.className = "receptionist-date";
    dateLabel.textContent = date;
    const idLabel = document.createElement("strong");
    idLabel.className = "receptionist-id";
    idLabel.textContent = `Receptionist ID: ${receptionist.receptionistId || "Unavailable"}`;
    const clinicLabel = document.createElement("strong");
    clinicLabel.className = "receptionist-clinic-id";
    clinicLabel.textContent = `Clinic ID: ${savedDoctor()?.clinicId || "Unavailable"}`;
    topbar.classList.add("receptionist-topbar");
    topbar.replaceChildren(dateLabel, clinicLabel, idLabel);
  }

  if (location.pathname === "/patients.html") {
    const directoryHeader = document.getElementById("patientRows")?.closest(".panel")?.querySelector(".panel-head");
    if (directoryHeader) {
      let addPatientButton = document.getElementById("showAdd");
      if (!addPatientButton) {
        addPatientButton = document.createElement("button");
        addPatientButton.type = "button";
        addPatientButton.id = "showAdd";
        addPatientButton.className = "btn primary";
        addPatientButton.textContent = "＋ Add patient";
      }
      directoryHeader.appendChild(addPatientButton);
    }
  }

  return true;
}

function requireLogin() {
  if (!token()) { window.location.href = "/"; return false; }
  const role = localStorage.getItem("as_role") || "doctor";
  if (role === "receptionist" && !applyReceptionistShell()) return false;
  updateSidebarDoctor(savedDoctor());
  return true;
}
async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token()) headers.Authorization = `Bearer ${token()}`;
  const response = await fetch(`${API}/api${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (response.status === 401 && token()) logout();
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}
function showAlert(target, message, type = "error") {
  const el = typeof target === "string" ? document.getElementById(target) : target;
  if (!el) return;
  el.textContent = message;
  el.className = `alert ${type === "success" ? "success" : ""}`;
}
function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]));
}
function localReturnPath(value, fallback) {
  if (!value) return fallback;
  try {
    const url = new URL(value, location.origin);
    const allowedPaths = ["/prescriptions.html", "/bills.html", "/patient-details.html", "/prescription-view.html"];
    if (url.origin !== location.origin || !allowedPaths.includes(url.pathname)) return fallback;
    if (!["/prescriptions.html", "/bills.html"].includes(url.pathname) && !url.searchParams.has("id")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
function returnLinkText(value) {
  const pathname = new URL(value, location.origin).pathname;
  if (pathname === "/patient-details.html") return "← Back to patient details";
  if (pathname === "/prescription-view.html") return "← Back to prescription";
  if (pathname === "/bills.html") return "← Back to bills";
  return "← Back to prescriptions";
}
function withReturnTo(path, returnTo) {
  const url = new URL(path, location.origin);
  if (url.origin !== location.origin) throw new Error("Return links must stay within this site.");
  url.searchParams.set("returnTo", returnTo);
  return `${url.pathname}${url.search}${url.hash}`;
}
function formatDate(value) {
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}
function formatDateOfBirth(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getUTCFullYear()}`;
}
function formatPatientAge(age) {
  if (age == null || !Number.isFinite(Number(age))) return "—";
  const years = Number(age);
  return `${years} ${years === 1 ? "year" : "years"}`;
}
function parseClinicHours(value) {
  const match = /^\s*(\d{1,2})(?::(\d{1,2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)\s*(?:-\s*to\s*-|-\s*|to\s+)\s*(\d{1,2})(?::(\d{1,2}))?\s*(a\.?\s*m\.?|p\.?\s*m\.?)\s*$/i.exec(value);
  if (!match) return null;
  const startHour = Number(match[1]);
  const startMinute = Number(match[2] || 0);
  const endHour = Number(match[4]);
  const endMinute = Number(match[5] || 0);
  if (startHour < 1 || startHour > 12 || endHour < 1 || endHour > 12 ||
      startMinute !== 0 || endMinute !== 0) return null;
  return {
    startHour: String(startHour),
    startPeriod: /^a/i.test(match[3]) ? "AM" : "PM",
    endHour: String(endHour),
    endPeriod: /^a/i.test(match[6]) ? "AM" : "PM"
  };
}
function formatClinicHours(values) {
  const formatTime = (hour, period) =>
    `${Number(hour)}:00 ${period === "AM" ? "a.m." : "p.m."}`;
  return `${formatTime(values.startHour, values.startPeriod)} - to - ${formatTime(values.endHour, values.endPeriod)}`;
}
function initializeClinicHoursInput(form) {
  const group = form.querySelector("[data-clinic-hours]");
  const intervalsContainer = group.querySelector("[data-clinic-hours-intervals]");
  const intervalTemplate = intervalsContainer.querySelector("[data-clinic-hours-interval]").cloneNode(true);
  const addButton = group.querySelector("[data-clinic-hours-add]");
  const hiddenInput = group.querySelector('input[name="clinicHours"]');
  const hoursOutput = group.querySelector("[data-clinic-hours-output]");
  const savedHoursNotice = group.querySelector("[data-clinic-hours-notice]");
  const clearButton = group.querySelector("[data-clinic-hours-clear]");
  let edited = false;

  function intervalValues(interval) {
    return Object.fromEntries([...interval.querySelectorAll("[data-clinic-time-part]")].map(input => [
      input.dataset.clinicTimePart,
      input.value
    ]));
  }

  function updateRemoveButtons() {
    const intervals = [...intervalsContainer.querySelectorAll("[data-clinic-hours-interval]")];
    intervals.forEach(interval => {
      interval.querySelector("[data-clinic-hours-remove]")?.remove();
      if (intervals.length < 2) return;
      const removeButton = document.createElement("button");
      removeButton.type = "button";
      removeButton.className = "clinic-hours-remove";
      removeButton.dataset.clinicHoursRemove = "";
      removeButton.setAttribute("aria-label", "Remove clinic hours interval");
      removeButton.textContent = "−";
      removeButton.addEventListener("click", () => {
        interval.remove();
        if (!intervalsContainer.querySelector("[data-clinic-hours-interval]")) {
          renderIntervals([null]);
        } else {
          updateRemoveButtons();
        }
        edited = true;
        updateValue();
      });
      interval.appendChild(removeButton);
    });
  }

  function bindInterval(interval) {
    interval.querySelectorAll("[data-clinic-time-part]").forEach(input => {
      const handleChange = () => {
        edited = true;
        updateValue();
      };
      input.addEventListener("input", handleChange);
      input.addEventListener("change", handleChange);
    });
  }

  function renderIntervals(valuesList) {
    intervalsContainer.innerHTML = "";
    valuesList.forEach(values => {
      const interval = intervalTemplate.cloneNode(true);
      interval.querySelectorAll("[data-clinic-time-part]").forEach(input => {
        input.value = values ? values[input.dataset.clinicTimePart] || "" : "";
        input.setCustomValidity("");
      });
      intervalsContainer.appendChild(interval);
      bindInterval(interval);
    });
    updateRemoveButtons();
  }

  function setValue(value = "") {
    const parsed = value ? value.split(/\s*;\s*/).map(parseClinicHours) : [];
    const validIntervals = parsed.length && parsed.every(Boolean) ? parsed : null;
    renderIntervals(validIntervals || [null]);
    hiddenInput.value = validIntervals
      ? validIntervals.map(formatClinicHours).join("; ")
      : value;
    hoursOutput.textContent = validIntervals ? hiddenInput.value : "";
    savedHoursNotice.textContent = value && !validIntervals
      ? `Saved hours: ${value}. Enter a new interval to replace them.`
      : "";
    savedHoursNotice.hidden = !savedHoursNotice.textContent;
    edited = false;
  }

  function updateValue() {
    const intervals = [...intervalsContainer.querySelectorAll("[data-clinic-hours-interval]")];
    intervals.forEach(interval => {
      interval.querySelectorAll("[data-clinic-time-part]").forEach(input => input.setCustomValidity(""));
    });
    savedHoursNotice.hidden = true;
    const valuesList = [];
    let invalid = false;
    intervals.forEach((interval, index) => {
      const inputs = [...interval.querySelectorAll("[data-clinic-time-part]")];
      const hasValue = inputs.some(input => input.value !== "");
      if (!hasValue && intervals.length === 1 && index === 0) return;
      if (!hasValue) {
        inputs[0].setCustomValidity("Complete this interval or remove it.");
        invalid = true;
        return;
      }
      const missingInput = inputs.find(input => input.value === "");
      if (missingInput) {
        missingInput.setCustomValidity("Complete both clinic hours or remove this interval.");
        invalid = true;
        return;
      }
      if (inputs.some(input => !input.checkValidity())) {
        invalid = true;
        return;
      }
      valuesList.push(intervalValues(interval));
    });
    if (invalid) {
      hiddenInput.value = "";
      hoursOutput.textContent = "";
      return;
    }

    hiddenInput.value = valuesList.map(formatClinicHours).join("; ");
    hoursOutput.textContent = hiddenInput.value;
  }

  addButton.addEventListener("click", () => {
    const currentIntervals = [...intervalsContainer.querySelectorAll("[data-clinic-hours-interval]")]
      .map(intervalValues);
    renderIntervals([...currentIntervals, null]);
    edited = true;
    updateValue();
  });
  clearButton.addEventListener("click", () => {
    edited = true;
    renderIntervals([null]);
    updateValue();
  });
  form.addEventListener("submit", () => {
    if (edited) updateValue();
  });

  return { setValue };
}
const referenceLinks = [
  { label: "Medicines", dataset: "medicines", icon: "✚" },
  { label: "Diseases", dataset: "diseases", icon: "⚕" },
  { label: "Symptoms", dataset: "symptoms", icon: "⌕" },
  { label: "Tests", dataset: "tests", icon: "▣" }
];
document.querySelectorAll(".side-doctor").forEach(profile => {
  const link = document.createElement("a");
  link.className = `${profile.className} side-doctor-link`;
  link.href = "/profile.html";
  link.setAttribute("aria-label", "View and edit doctor profile");
  link.innerHTML = profile.innerHTML;
  profile.replaceWith(link);
});
document.querySelectorAll(".sidebar nav").forEach(nav => {
  const formsLink = document.createElement("a");
  formsLink.className = `nav-link${location.pathname === "/forms.html" ? " active" : ""}`;
  formsLink.href = "/forms.html";
  formsLink.innerHTML = '▧ <span>Forms</span>';
  nav.appendChild(formsLink);
  referenceLinks.forEach(({ label, dataset, icon }) => {
    const link = document.createElement("a");
    link.className = "nav-link";
    link.href = `/reference.html?dataset=${dataset}`;
    link.innerHTML = `${icon} <span>${label}</span>`;
    if (location.pathname === "/reference.html" && new URLSearchParams(location.search).get("dataset") === dataset) {
      link.classList.add("active");
    }
    nav.appendChild(link);
  });
  nav.querySelectorAll(".nav-link").forEach(link => {
    const label = link.querySelector("span")?.textContent.trim();
    if (label) {
      link.setAttribute("aria-label", label);
      link.title = label;
    }
  });
});
document.querySelectorAll(".sidebar").forEach(sidebar => {
  const layout = sidebar.closest(".app-layout");
  if (!layout) return;
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "sidebar-toggle";
  toggle.setAttribute("aria-controls", "sidebar-navigation");
  sidebar.querySelector("[data-logout]")?.setAttribute("aria-label", "Sign out");
  toggle.addEventListener("click", () => {
    const collapsed = layout.classList.toggle("sidebar-collapsed");
    localStorage.setItem("as_sidebar_collapsed", String(collapsed));
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
    toggle.textContent = collapsed ? "›" : "‹";
  });
  sidebar.querySelector("nav").id = "sidebar-navigation";
  sidebar.appendChild(toggle);
  const collapsed = localStorage.getItem("as_sidebar_collapsed") === "true";
  layout.classList.toggle("sidebar-collapsed", collapsed);
  toggle.setAttribute("aria-expanded", String(!collapsed));
  toggle.setAttribute("aria-label", collapsed ? "Expand sidebar" : "Collapse sidebar");
  toggle.textContent = collapsed ? "›" : "‹";
});
document.addEventListener("click", event => {
  if (event.target.closest("[data-logout]")) {
    logout();
  }
});

function initializeWeekCalendar(container, options = {}) {
  if (!container) return null;

  const daysContainer = container.querySelector(".calendar-days");
  const monthLabel = container.querySelector("[data-calendar-month]");
  const selectedDateLabel = container.querySelector("[data-calendar-selected-date]");
  if (!daysContainer || !monthLabel || !selectedDateLabel) return null;

  const startOfDay = date => new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const addDays = (date, days) => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  };
  const startOfWeek = date => {
    const result = startOfDay(date);
    result.setDate(result.getDate() - (result.getDay() + 6) % 7);
    return result;
  };
  const sameDay = (first, second) =>
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate();
  const weekdayFormatter = new Intl.DateTimeFormat("en-IN", { weekday: "short" });
  const fullDateFormatter = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });
  const monthFormatter = new Intl.DateTimeFormat("en-IN", { month: "short" });
  const monthYearFormatter = new Intl.DateTimeFormat("en-IN", { month: "short", year: "numeric" });
  const minDate = options.minDate ? startOfDay(options.minDate) : null;
  let selectedDate = startOfDay(options.initialDate || new Date());
  if (minDate && selectedDate < minDate) selectedDate = minDate;
  let weekStart = startOfWeek(selectedDate);

  function renderCalendar() {
    const weekEnd = addDays(weekStart, 6);
    if (weekStart.getFullYear() === weekEnd.getFullYear()) {
      const startMonth = monthFormatter.format(weekStart);
      const endMonth = monthFormatter.format(weekEnd);
      monthLabel.textContent = startMonth === endMonth
        ? `${startMonth} ${weekEnd.getFullYear()}`
        : `${startMonth} – ${endMonth} ${weekEnd.getFullYear()}`;
    } else {
      monthLabel.textContent = `${monthYearFormatter.format(weekStart)} – ${monthYearFormatter.format(weekEnd)}`;
    }

    selectedDateLabel.textContent = fullDateFormatter.format(selectedDate);
    const today = startOfDay(new Date());
    daysContainer.replaceChildren();

    for (let index = 0; index < 7; index += 1) {
      const date = addDays(weekStart, index);
      const isToday = sameDay(date, today);
      const dayButton = document.createElement("button");
      dayButton.type = "button";
      dayButton.className = "calendar-day";
      dayButton.disabled = Boolean(minDate && date < minDate);
      dayButton.setAttribute("aria-label", fullDateFormatter.format(date));
      dayButton.setAttribute("aria-pressed", String(sameDay(date, selectedDate)));
      if (isToday) dayButton.setAttribute("aria-current", "date");
      dayButton.innerHTML = `<span class="calendar-weekday">${weekdayFormatter.format(date)}</span><strong class="calendar-day-number">${date.getDate()}</strong><span class="calendar-day-indicator">${isToday ? "Today" : ""}</span>`;
      dayButton.addEventListener("click", () => {
        selectedDate = date;
        renderCalendar();
        options.onSelect?.(new Date(selectedDate));
      });
      daysContainer.appendChild(dayButton);
    }

    const previousWeek = container.querySelector('[data-calendar-step="-1"]');
    if (previousWeek && minDate) previousWeek.disabled = weekStart <= startOfWeek(minDate);
  }

  container.querySelectorAll("[data-calendar-step]").forEach(button => {
    button.addEventListener("click", () => {
      const days = Number(button.dataset.calendarStep) * 7;
      const nextWeekStart = addDays(weekStart, days);
      if (minDate && nextWeekStart < startOfWeek(minDate)) return;
      weekStart = nextWeekStart;
      selectedDate = addDays(selectedDate, days);
      renderCalendar();
      options.onSelect?.(new Date(selectedDate));
    });
  });
  container.querySelector("[data-calendar-today]")?.addEventListener("click", () => {
    selectedDate = startOfDay(new Date());
    weekStart = startOfWeek(selectedDate);
    renderCalendar();
    options.onSelect?.(new Date(selectedDate));
  });

  renderCalendar();
  options.onSelect?.(new Date(selectedDate));
  return {
    setSelectedDate(date) {
      selectedDate = startOfDay(date);
      if (minDate && selectedDate < minDate) selectedDate = minDate;
      weekStart = startOfWeek(selectedDate);
      renderCalendar();
      options.onSelect?.(new Date(selectedDate));
    }
  };
}
