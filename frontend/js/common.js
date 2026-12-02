const API = "";
let splashAssetsLoaded = document.readyState === "complete";
let splashMinimumDurationElapsed = false;
let splashTimer;
function removeSplashWhenReady() {
  if (splashAssetsLoaded && splashMinimumDurationElapsed) {
    document.getElementById("splash-screen")?.remove();
  }
}
function showSplash(navigation = false) {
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

  splash.classList.toggle("splash-screen--navigation", navigation);
  splashMinimumDurationElapsed = false;
  window.clearTimeout(splashTimer);
  splashTimer = window.setTimeout(() => {
    splashMinimumDurationElapsed = true;
    removeSplashWhenReady();
  }, 5000);
}
if (!splashAssetsLoaded) {
  window.addEventListener("load", () => {
    splashAssetsLoaded = true;
    removeSplashWhenReady();
  }, { once: true });
}
const isSidebarNavigation = sessionStorage.getItem("as_splash_navigation") === "true";
sessionStorage.removeItem("as_splash_navigation");
showSplash(isSidebarNavigation);
const token = () => localStorage.getItem("as_token");
const savedDoctor = () => {
  try { return JSON.parse(localStorage.getItem("as_doctor") || "null"); } catch { return null; }
};
function setSession(data) {
  localStorage.setItem("as_token", data.token);
  localStorage.setItem("as_doctor", JSON.stringify(data.doctor));
}
function logout() {
  localStorage.removeItem("as_token");
  localStorage.removeItem("as_doctor");
  window.location.href = "/";
}
function updateSidebarDoctor(doctor) {
  document.querySelectorAll("#sideName").forEach(el => el.textContent = doctor?.name || "Doctor");
  document.querySelectorAll("#sideClinic").forEach(el => el.textContent = doctor?.clinicId || "Clinic");
  document.querySelectorAll("#sideAvatar").forEach(el => el.textContent = (doctor?.name || "D").charAt(0).toUpperCase());
}
function requireLogin() {
  if (!token()) { window.location.href = "/"; return false; }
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
  const hiddenInput = group.querySelector('input[name="clinicHours"]');
  const timeInputs = [...group.querySelectorAll("[data-clinic-time-part]")];
  const hoursOutput = group.querySelector("[data-clinic-hours-output]");
  const savedHoursNotice = group.querySelector("[data-clinic-hours-notice]");
  const clearButton = group.querySelector("[data-clinic-hours-clear]");
  let edited = false;

  function setValue(value = "") {
    const parsed = parseClinicHours(value);
    hiddenInput.value = parsed ? formatClinicHours(parsed) : value;
    timeInputs.forEach(input => {
      input.value = parsed ? parsed[input.dataset.clinicTimePart] : "";
      input.setCustomValidity("");
    });
    hoursOutput.textContent = parsed ? formatClinicHours(parsed) : "";
    savedHoursNotice.textContent = value && !parsed
      ? `Saved hours: ${value}. Enter a new interval to replace them.`
      : "";
    savedHoursNotice.hidden = !savedHoursNotice.textContent;
    edited = false;
  }

  function updateValue() {
    timeInputs.forEach(input => input.setCustomValidity(""));
    savedHoursNotice.hidden = true;
    const hasValue = timeInputs.some(input => input.value !== "");
    if (!hasValue) {
      hiddenInput.value = "";
      hoursOutput.textContent = "";
      savedHoursNotice.hidden = true;
      return;
    }

    const missingInput = timeInputs.find(input => input.value === "");
    if (missingInput) {
      hiddenInput.value = "";
      hoursOutput.textContent = "";
      missingInput.setCustomValidity("Complete both clinic hours or clear them.");
      return;
    }

    if (timeInputs.some(input => !input.checkValidity())) {
      hiddenInput.value = "";
      hoursOutput.textContent = "";
      return;
    }

    const values = Object.fromEntries(timeInputs.map(input => [
      input.dataset.clinicTimePart,
      input.value
    ]));
    hiddenInput.value = formatClinicHours(values);
    hoursOutput.textContent = hiddenInput.value;
    savedHoursNotice.hidden = true;
  }

  timeInputs.forEach(input => {
    const handleChange = () => {
      edited = true;
      updateValue();
    };
    input.addEventListener("input", handleChange);
    input.addEventListener("change", handleChange);
  });
  clearButton.addEventListener("click", () => {
    edited = true;
    timeInputs.forEach(input => { input.value = ""; });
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
});
document.addEventListener("click", event => {
  if (event.target.closest("[data-logout]")) {
    logout();
    return;
  }
  const navLink = event.target.closest(".sidebar nav a[href]");
  if (!navLink || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      (navLink.target && navLink.target !== "_self") || navLink.hasAttribute("download") ||
      new URL(navLink.href, location.href).origin !== location.origin) return;
  sessionStorage.setItem("as_splash_navigation", "true");
  showSplash(true);
});
