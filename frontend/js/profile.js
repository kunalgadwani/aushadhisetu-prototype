const profileForm = document.getElementById("profileForm");
const clinicHoursInput = initializeClinicHoursInput(profileForm);
const deleteAccountForm = document.getElementById("deleteAccountForm");
const profileFields = [
  "name",
  "email",
  "mobile",
  "qualification",
  "specialization",
  "clinicName",
  "clinicAddress",
  "registrationNumber"
];

if (requireLogin()) initProfile();

async function initProfile() {
  const cachedDoctor = savedDoctor();
  if (cachedDoctor) populateProfile(cachedDoctor);

  try {
    const doctor = await api("/auth/profile");
    setSession({ token: token(), doctor });
    populateProfile(doctor);
    updateSidebarDoctor(doctor);
  } catch (error) {
    showAlert("profileAlert", `Could not refresh your profile: ${error.message}`);
  }

  profileForm.addEventListener("submit", saveProfile);
  deleteAccountForm.addEventListener("submit", deleteAccount);
}

function populateProfile(doctor) {
  profileFields.forEach(name => {
    profileForm.elements[name].value = doctor[name] || "";
  });
  clinicHoursInput.setValue(doctor.clinicHours || "");
  document.getElementById("profileClinicId").textContent = doctor.clinicId || "—";
}

async function saveProfile(event) {
  event.preventDefault();
  const button = profileForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Saving…";

  try {
    const doctor = await api("/auth/profile", {
      method: "PUT",
      body: JSON.stringify(Object.fromEntries(new FormData(profileForm)))
    });
    setSession({ token: token(), doctor });
    populateProfile(doctor);
    updateSidebarDoctor(doctor);
    showAlert("profileAlert", "Profile updated.", "success");
  } catch (error) {
    showAlert("profileAlert", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Save profile";
  }
}

async function deleteAccount(event) {
  event.preventDefault();
  const values = Object.fromEntries(new FormData(deleteAccountForm));
  if (values.confirmation !== "DELETE") {
    showAlert("profileAlert", "Type DELETE exactly to confirm account and clinic data removal.");
    deleteAccountForm.elements.confirmation.focus();
    return;
  }

  const button = deleteAccountForm.querySelector('button[type="submit"]');
  button.disabled = true;
  button.textContent = "Deleting account and clinic data…";
  try {
    await api("/auth/account", {
      method: "DELETE",
      body: JSON.stringify(values)
    });
    logout();
  } catch (error) {
    showAlert("profileAlert", error.message);
  } finally {
    button.disabled = false;
    button.textContent = "Permanently delete account and clinic data";
  }
}
