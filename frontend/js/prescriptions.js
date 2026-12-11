if (requireLogin()) initPrescriptions();
const newPanel = document.getElementById("newPanel");
document.getElementById("showNew").addEventListener("click", () => {
  openNewPrescription();
});
document.getElementById("closeNew").addEventListener("click", () => newPanel.classList.add("hidden"));
document.getElementById("addMedicine").addEventListener("click", () => addMedicineRow());
document.getElementById("addComposition").addEventListener("click", () => addCompositionRow());
document.getElementById("addPrescribedTest").addEventListener("click", () => addPrescribedTestRow());
const medicineRowsElement = document.getElementById("medicineRows");
const prescriptionItemsEmpty = document.getElementById("prescriptionItemsEmpty");
const prescribedTestRowsElement = document.getElementById("prescribedTestRows");
let allMedicines = [];
let allUnits = [];
let allDurations = [];
let allComponents = [];
let allInstructions = [];
let prescribedTestCatalogue = [];
let symptomCatalogue = [];
let symptomPickerControls = [];
let allPrescriptions = [];
let editingPrescriptionId = null;
const prescriptionLaunchParams = new URLSearchParams(location.search);
const requestedPatientId = prescriptionLaunchParams.get("patientId");
const requestedPrescriptionId = prescriptionLaunchParams.get("editId");
const prescriptionLaunchReturnUrl = localReturnPath(
  prescriptionLaunchParams.get("returnTo"),
  "/prescriptions.html"
);
const prescriptionLaunchReturn = new URL(prescriptionLaunchReturnUrl, location.origin);
const launchedFromPatientDetails = Boolean(
  requestedPatientId &&
  prescriptionLaunchReturn.pathname === "/patient-details.html" &&
  prescriptionLaunchReturn.searchParams.get("id") === requestedPatientId
);
let catalogsLoaded = false;
let medicineRowNumber = 0;
let compositionRowNumber = 0;
let compositionIngredientNumber = 0;
let symptomRowNumber = 0;
const unitCategories = ["hindi", "english", "marathi"];
const symptomPickerLanguages = ["english", "hindi", "marathi", "sanskrit"];
const complaintsInput = document.getElementById("complaintsInput");
const complaintsVoiceLanguage = document.getElementById("complaintsVoiceLanguage");
const complaintsMicButton = document.getElementById("complaintsMic");
const complaintsVoiceStatus = document.getElementById("complaintsVoiceStatus");
const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
let activeComplaintsRecognition = null;
const symptomAssessmentRows = document.getElementById("symptomAssessmentRows");

initializeComplaintsVoiceTyping();
addSymptomAssessmentRow();
document.getElementById("addSymptomAssessment").addEventListener("click", () => addSymptomAssessmentRow());
document.addEventListener("click", event => {
  symptomPickerControls.forEach(control => {
    if (!control.picker.contains(event.target)) {
      control.panel.classList.add("hidden");
      control.toggle.setAttribute("aria-expanded", "false");
    }
  });
});

function initializeComplaintsVoiceTyping() {
  if (!SpeechRecognitionApi) {
    complaintsMicButton.disabled = true;
    setComplaintsVoiceStatus("Voice typing is not supported by this browser. Use Chrome to dictate complaints.");
    return;
  }

  setComplaintsVoiceStatus("Chrome speech recognition processes microphone audio using its speech service; internet access may be required.");
  complaintsMicButton.addEventListener("click", toggleComplaintsVoiceTyping);
}

function toggleComplaintsVoiceTyping() {
  if (activeComplaintsRecognition) {
    complaintsMicButton.disabled = true;
    setComplaintsVoiceStatus("Stopping voice typing…");
    activeComplaintsRecognition.stop();
    return;
  }

  const recognition = new SpeechRecognitionApi();
  recognition.lang = complaintsVoiceLanguage.value;
  recognition.continuous = !/Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  recognition.interimResults = true;
  let recognitionError = "";
  complaintsVoiceLanguage.disabled = true;
  setComplaintsVoiceStatus(`Listening in ${getComplaintsVoiceLanguageName()}…`);

  recognition.onstart = () => {
    complaintsMicButton.setAttribute("aria-pressed", "true");
    complaintsMicButton.querySelector("span").textContent = "Stop voice typing";
    setComplaintsVoiceStatus(`Listening in ${getComplaintsVoiceLanguageName()}. Click stop when finished.`);
  };
  recognition.onresult = event => {
    let finalTranscript = "";
    let interimTranscript = "";
    for (let index = event.resultIndex; index < event.results.length; index++) {
      const transcript = event.results[index][0].transcript;
      if (event.results[index].isFinal) finalTranscript += transcript;
      else interimTranscript += transcript;
    }
    if (finalTranscript) insertComplaintsTranscript(finalTranscript);
    setComplaintsVoiceStatus(interimTranscript
      ? `Listening: ${interimTranscript}`
      : `Listening in ${getComplaintsVoiceLanguageName()}. Click stop when finished.`);
  };
  recognition.onerror = event => {
    recognitionError = getComplaintsVoiceError(event.error);
    setComplaintsVoiceStatus(recognitionError, true);
  };
  recognition.onend = () => {
    activeComplaintsRecognition = null;
    complaintsMicButton.disabled = false;
    complaintsVoiceLanguage.disabled = false;
    complaintsMicButton.setAttribute("aria-pressed", "false");
    complaintsMicButton.querySelector("span").textContent = "Start voice typing";
    setComplaintsVoiceStatus(recognitionError || "Voice typing stopped.", Boolean(recognitionError));
  };

  activeComplaintsRecognition = recognition;
  try {
    recognition.start();
  } catch (error) {
    activeComplaintsRecognition = null;
    complaintsMicButton.disabled = false;
    complaintsVoiceLanguage.disabled = false;
    const message = error.name === "NotAllowedError"
      ? getComplaintsVoiceError("not-allowed")
      : error.message || "Voice typing could not start.";
    setComplaintsVoiceStatus(message, true);
  }
}

function insertComplaintsTranscript(transcript) {
  const text = transcript.trim();
  if (!text) return;

  const start = complaintsInput.selectionStart;
  const end = complaintsInput.selectionEnd;
  const before = complaintsInput.value.slice(0, start);
  const after = complaintsInput.value.slice(end);
  const leadingSpace = before && !/\s$/.test(before) ? " " : "";
  const trailingSpace = after && !/^\s/.test(after) ? " " : "";
  const insertion = `${leadingSpace}${text}${trailingSpace}`;
  complaintsInput.value = `${before}${insertion}${after}`;
  const cursor = before.length + leadingSpace.length + text.length;
  complaintsInput.setSelectionRange(cursor, cursor);
  complaintsInput.dispatchEvent(new Event("input", { bubbles: true }));
}

function getComplaintsVoiceLanguageName() {
  return complaintsVoiceLanguage.selectedOptions[0].textContent;
}

function getComplaintsVoiceError(error) {
  const messages = {
    "not-allowed": "Microphone access was denied. Allow microphone access to use voice typing.",
    "service-not-allowed": "Chrome's speech recognition service is unavailable.",
    "language-not-supported": `${getComplaintsVoiceLanguageName()} recognition is unavailable in Chrome.`,
    "no-speech": "No speech was detected. Try speaking again.",
    "audio-capture": "No microphone is available.",
    "network": "Chrome's speech recognition service could not be reached."
  };
  return messages[error] || "Voice typing stopped unexpectedly.";
}

function setComplaintsVoiceStatus(message, isError = false) {
  complaintsVoiceStatus.textContent = message;
  complaintsVoiceStatus.classList.toggle("is-error", isError);
}

function prepareNewPrescription() {
  editingPrescriptionId = null;
  medicineRowNumber = 0;
  compositionRowNumber = 0;
  compositionIngredientNumber = 0;
  const form = document.getElementById("prescriptionForm");
  form.reset();
  symptomAssessmentRows.replaceChildren();
  symptomPickerControls = [];
  symptomRowNumber = 0;
  addSymptomAssessmentRow();
  prescribedTestRowsElement.replaceChildren();
  if (prescribedTestCatalogue.length) addPrescribedTestRow();
  medicineRowsElement.innerHTML = "";
  medicineRowsElement.appendChild(prescriptionItemsEmpty);
  updatePrescriptionItemsEmpty();
  form.querySelector('button[type="submit"]').textContent = "Save prescription";
}

function openNewPrescription() {
  prepareNewPrescription();
  const patientSelect = document.getElementById("patientSelect");
  if (requestedPatientId) {
    const patientOptionExists = [...patientSelect.options]
      .some(option => option.value === requestedPatientId);
    if (patientOptionExists) {
      patientSelect.value = requestedPatientId;
    } else {
      showAlert("alert", "The patient selected for this visit is unavailable. Choose a patient before saving.");
    }
  }
  newPanel.classList.remove("hidden");
}

function openRequestedPrescriptionForEdit() {
  if (location.hash !== "#edit" || !requestedPrescriptionId) return;
  const prescription = allPrescriptions.find(item => item._id === requestedPrescriptionId);
  if (!prescription) {
    showAlert("alert", "This prescription is unavailable or has already been deleted.");
    return;
  }
  const prescriptionPatientId = prescription.patient?._id || prescription.patient;
  if (requestedPatientId && prescriptionPatientId !== requestedPatientId) {
    showAlert("alert", "This prescription does not belong to the selected patient.");
    return;
  }
  populatePrescriptionForm(prescription);
}

function addPrescribedTestRow(prescribedTest = {}) {
  const row = document.createElement("div");
  row.className = "prescribed-test-row";
  row.innerHTML = `
    <label class="prescribed-test-name">Test
      <select class="prescribed-test-select" aria-label="Prescribed test">
        <option value="">Select a test</option>
      </select>
    </label>
    <label class="prescribed-test-subcategory hidden">Subcategory
      <select class="prescribed-test-subcategory-select" aria-label="Test subcategory"></select>
    </label>
    <button class="icon-btn remove-prescribed-test" type="button" aria-label="Remove test" title="Remove test">×</button>
  `;
  const testSelect = row.querySelector(".prescribed-test-select");
  prescribedTestCatalogue.forEach(test => {
    const option = document.createElement("option");
    option.value = test.name;
    option.textContent = test.name;
    testSelect.appendChild(option);
  });
  testSelect.value = prescribedTest.name || "";
  testSelect.addEventListener("change", () => updatePrescribedTestSubcategories(row));
  row.querySelector(".remove-prescribed-test").addEventListener("click", () => row.remove());
  prescribedTestRowsElement.appendChild(row);
  updatePrescribedTestSubcategories(row, prescribedTest.subcategory || "");
}

function updatePrescribedTestSubcategories(row, selectedSubcategory = "") {
  const testSelect = row.querySelector(".prescribed-test-select");
  const subcategoryLabel = row.querySelector(".prescribed-test-subcategory");
  const subcategorySelect = row.querySelector(".prescribed-test-subcategory-select");
  const selectedTest = prescribedTestCatalogue.find(test => test.name === testSelect.value);
  const subcategories = selectedTest
    ? selectedTest.subcategories.filter(subcategory => subcategory.trim().toLowerCase() !== "standard")
    : [];
  subcategorySelect.replaceChildren();
  subcategorySelect.required = false;
  if (!subcategories.length) {
    subcategoryLabel.classList.add("hidden");
    return;
  }

  const placeholder = document.createElement("option");
  placeholder.value = "";
  placeholder.textContent = "Select a subcategory";
  subcategorySelect.appendChild(placeholder);
  subcategories.forEach(subcategory => {
    const option = document.createElement("option");
    option.value = subcategory;
    option.textContent = subcategory;
    subcategorySelect.appendChild(option);
  });
  subcategoryLabel.classList.remove("hidden");
  subcategorySelect.value = subcategories.includes(selectedSubcategory) ? selectedSubcategory : "";
}

function addMedicineRow() {
  const row = document.createElement("div");
  row.className = "prescription-item-card medicine-row";
  row.dataset.prescriptionItem = "medicine";
  const medicineNameId = `medicineName${++medicineRowNumber}`;
  row.innerHTML = `
    <div class="medicine-row-header">
      <strong>Medicine ${medicineRowNumber}</strong>
      <button type="button" class="remove-med" aria-label="Remove medicine ${medicineRowNumber}" title="Remove medicine">×</button>
    </div>
    <div class="medicine-field medicine-name-field">
      <label for="${medicineNameId}">Medicine name *</label>
      <div class="medicine-picker">
        <input id="${medicineNameId}" name="medicineName" required placeholder="Search or enter a medicine" autocomplete="off" aria-label="Medicine name">
        <div class="medicine-dropdown hidden">
          <input class="medicine-search" type="search" placeholder="Search medicines…" aria-label="Search medicines">
          <div class="medicine-options"></div>
          <div class="clinic-medicine-add hidden">
            <p>Not listed? Add it to this clinic.</p>
            <div class="clinic-medicine-add-controls">
              <input type="text" maxlength="150" placeholder="Enter medicine name" aria-label="New clinic medicine name">
              <button type="button" class="btn secondary small-btn">Add medicine</button>
            </div>
            <small>This medicine will only be available to your clinic.</small>
          </div>
        </div>
      </div>
    </div>
    <div class="medicine-field dosage-field">
      <span class="medicine-field-label">Dose</span>
      <div class="dosage-picker">
        <input name="dosageQuantity" type="number" min="0" step="any" placeholder="Amount" aria-label="Dose amount">
        <button type="button" class="unit-trigger" aria-label="Choose dose unit" aria-haspopup="true" aria-expanded="false">Unit</button>
        <div class="unit-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Unit language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="unit-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field take-with-field">
      <span class="medicine-field-label">Take with</span>
      <div class="take-with-picker dosage-picker">
        <input name="takeWithAmount" type="text" maxlength="40" placeholder="Amount" aria-label="Take with amount">
        <button type="button" class="unit-trigger" aria-label="Choose take with unit" aria-haspopup="true" aria-expanded="false">Unit</button>
        <div class="unit-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Take with unit language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="unit-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field component-picker-field">
      <span class="medicine-field-label">Anupan</span>
      <div class="component-picker">
        <button type="button" class="component-trigger" aria-label="Choose an anupan" aria-haspopup="true" aria-expanded="false">Pick Anupan</button>
        <div class="component-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Component language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="component-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field duration-field">
      <span class="medicine-field-label">Daily timing</span>
      <div class="duration-picker">
        <div class="duration-slots"></div>
        <button type="button" class="add-duration" aria-label="Add another daily time" title="Add another daily time" disabled>+</button>
      </div>
    </div>
    <div class="medicine-field instructions-field">
      <span class="medicine-field-label">Instructions</span>
      <div class="instructions-picker">
        <button type="button" class="instructions-trigger" aria-label="Choose medicine instructions" aria-haspopup="true" aria-expanded="false">Optional instructions</button>
        <div class="instructions-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Instruction language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="instructions-options"></div>
        </div>
      </div>
    </div>
  `;
  initializeMedicinePicker(row.querySelector(".medicine-picker"));
  const dosagePicker = row.querySelector(".dosage-picker");
  const componentPicker = row.querySelector(".component-picker");
  const componentTrigger = row.querySelector(".component-trigger");
  const componentDropdown = row.querySelector(".component-dropdown");
  initializeUnitPicker(dosagePicker);
  initializeUnitPicker(row.querySelector(".take-with-picker"));
  componentTrigger.addEventListener("click", () => {
    const isOpen = !componentDropdown.classList.contains("hidden");
    closeUnitDropdowns();
    closeDurationDropdowns();
    closeInstructionsDropdowns();
    closeComponentDropdowns(componentDropdown);
    componentDropdown.classList.toggle("hidden", isOpen);
    componentTrigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderComponentOptions(componentDropdown, "hindi");
  });
  componentPicker.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderComponentOptions(componentDropdown, tab.dataset.category));
  });
  initializeInstructionsPicker(row);
  initializeDurationPicker(row);

  row.querySelector(".remove-med").addEventListener("click", () => {
    row.remove();
    updatePrescriptionItemsEmpty();
  });
  medicineRowsElement.appendChild(row);
  updatePrescriptionItemsEmpty();
  return row;
}

function addCompositionRow() {
  const row = document.createElement("section");
  row.className = "prescription-item-card composition-row";
  row.dataset.prescriptionItem = "composition";
  const rowNumber = ++compositionRowNumber;
  row.innerHTML = `
    <div class="composition-row-header">
      <div><strong>Composition ${rowNumber}</strong><small>Combine two or more medicines or herbs.</small></div>
      <button type="button" class="remove-med" aria-label="Remove composition ${rowNumber}" title="Remove composition">×</button>
    </div>
    <label class="composition-name-field">Composition name *
      <input name="compositionName" required maxlength="150" placeholder="e.g. Herbal blend">
    </label>
    <div class="composition-ingredients-section">
      <div class="composition-ingredients-heading">
        <div><strong>Ingredients</strong><small>Add at least two and specify each quantity and unit.</small></div>
        <button type="button" class="btn secondary small-btn add-composition-ingredient">＋ Add ingredient</button>
      </div>
      <div class="composition-ingredient-list"></div>
    </div>
    <div class="medicine-field composition-dose-field">
      <span class="medicine-field-label">Dose</span>
      <div class="dosage-picker">
        <input name="compositionDosageQuantity" type="number" min="0" step="any" placeholder="Amount" aria-label="Composition dose amount">
        <button type="button" class="unit-trigger" aria-label="Choose composition dose unit" aria-haspopup="true" aria-expanded="false">Unit</button>
        <div class="unit-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Dose unit language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="unit-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field composition-take-with-field">
      <span class="medicine-field-label">Take with</span>
      <div class="take-with-picker dosage-picker">
        <input name="compositionTakeWithAmount" type="text" maxlength="40" placeholder="Amount" aria-label="Composition take with amount">
        <button type="button" class="unit-trigger" aria-label="Choose take with unit" aria-haspopup="true" aria-expanded="false">Unit</button>
        <div class="unit-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Take with unit language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="unit-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field composition-anupan-field">
      <span class="medicine-field-label">Anupan</span>
      <div class="component-picker">
        <button type="button" class="component-trigger" aria-label="Choose composition anupan" aria-haspopup="true" aria-expanded="false">Pick Anupan</button>
        <div class="component-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Anupan language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="component-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field composition-timing-field">
      <span class="medicine-field-label">Shared daily timing</span>
      <div class="duration-picker">
        <div class="duration-slots"></div>
        <button type="button" class="add-duration" aria-label="Add another daily time" title="Add another daily time" disabled>+</button>
      </div>
    </div>
    <div class="medicine-field composition-instructions-field">
      <span class="medicine-field-label">Shared instructions</span>
      <div class="instructions-picker">
        <button type="button" class="instructions-trigger" aria-label="Choose composition instructions" aria-haspopup="true" aria-expanded="false">Optional instructions</button>
        <div class="instructions-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Instruction language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="instructions-options"></div>
        </div>
      </div>
    </div>
  `;

  row.querySelector(".remove-med").addEventListener("click", () => {
    row.remove();
    updatePrescriptionItemsEmpty();
  });
  row.querySelector(".add-composition-ingredient").addEventListener("click", () => {
    addCompositionIngredientRow(row);
  });
  addCompositionIngredientRow(row);
  addCompositionIngredientRow(row);
  initializeDurationPicker(row);
  initializeInstructionsPicker(row);
  initializeUnitPicker(row.querySelector(".composition-dose-field .dosage-picker"));
  initializeUnitPicker(row.querySelector(".composition-take-with-field .take-with-picker"));
  initializeCompositionAnupanPicker(row);
  medicineRowsElement.appendChild(row);
  updatePrescriptionItemsEmpty();
  return row;
}

function initializeCompositionAnupanPicker(row) {
  const picker = row.querySelector(".composition-anupan-field .component-picker");
  const trigger = picker.querySelector(".component-trigger");
  const dropdown = picker.querySelector(".component-dropdown");
  trigger.addEventListener("click", () => {
    const isOpen = !dropdown.classList.contains("hidden");
    closeUnitDropdowns();
    closeDurationDropdowns();
    closeInstructionsDropdowns();
    closeComponentDropdowns(dropdown);
    dropdown.classList.toggle("hidden", isOpen);
    trigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderComponentOptions(dropdown, "hindi");
  });
  picker.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderComponentOptions(dropdown, tab.dataset.category));
  });
}

function addCompositionIngredientRow(compositionRow) {
  const ingredient = document.createElement("div");
  ingredient.className = "composition-ingredient-row";
  const ingredientNumber = ++compositionIngredientNumber;
  const nameInputId = `compositionIngredientName${ingredientNumber}`;
  const quantityInputId = `compositionIngredientQuantity${ingredientNumber}`;
  ingredient.innerHTML = `
    <div class="composition-field">
      <label for="${nameInputId}">Medicine or herb *</label>
      <div class="medicine-picker">
        <input id="${nameInputId}" name="ingredientName" required maxlength="150" placeholder="Search or enter an ingredient" autocomplete="off">
        <div class="medicine-dropdown hidden">
          <input class="medicine-search" type="search" placeholder="Search medicines…" aria-label="Search medicines for composition ingredient">
          <div class="medicine-options"></div>
        </div>
      </div>
    </div>
    <div class="composition-field">
      <label for="${quantityInputId}">Quantity *</label>
      <input id="${quantityInputId}" name="ingredientQuantity" type="text" inputmode="decimal" required maxlength="40" placeholder="e.g. 5">
    </div>
    <div class="composition-field">
      <span class="composition-field-label">Unit *</span>
      <div class="ingredient-unit-picker">
        <button type="button" class="unit-trigger" aria-label="Choose unit for ingredient ${ingredientNumber}" aria-haspopup="true" aria-expanded="false">Unit</button>
        <div class="unit-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Ingredient unit language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="unit-options"></div>
        </div>
      </div>
    </div>
    <button type="button" class="remove-composition-ingredient" aria-label="Remove ingredient ${ingredientNumber}">×</button>
  `;
  initializeMedicinePicker(ingredient.querySelector(".medicine-picker"));
  initializeUnitPicker(ingredient.querySelector(".ingredient-unit-picker"));
  ingredient.querySelector(".remove-composition-ingredient").addEventListener("click", () => {
    ingredient.remove();
    updateCompositionIngredientControls(compositionRow);
  });
  compositionRow.querySelector(".composition-ingredient-list").appendChild(ingredient);
  updateCompositionIngredientControls(compositionRow);
  return ingredient;
}

function updateCompositionIngredientControls(compositionRow) {
  const ingredients = [...compositionRow.querySelectorAll(".composition-ingredient-row")];
  ingredients.forEach(ingredient => {
    ingredient.querySelector(".remove-composition-ingredient").classList.toggle("hidden", ingredients.length <= 2);
  });
}

function initializeUnitPicker(picker) {
  const trigger = picker.querySelector(".unit-trigger");
  const dropdown = picker.querySelector(".unit-dropdown");
  trigger.addEventListener("click", () => {
    const isOpen = !dropdown.classList.contains("hidden");
    closeComponentDropdowns();
    closeDurationDropdowns();
    closeInstructionsDropdowns();
    closeUnitDropdowns(dropdown);
    dropdown.classList.toggle("hidden", isOpen);
    trigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderUnitOptions(dropdown, "hindi");
  });
  picker.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderUnitOptions(dropdown, tab.dataset.category));
  });
}

function initializeInstructionsPicker(row) {
  const picker = row.querySelector(".instructions-picker");
  const trigger = picker.querySelector(".instructions-trigger");
  const dropdown = picker.querySelector(".instructions-dropdown");
  trigger.addEventListener("click", () => {
    const isOpen = !dropdown.classList.contains("hidden");
    closeUnitDropdowns();
    closeComponentDropdowns();
    closeDurationDropdowns();
    closeInstructionsDropdowns(dropdown);
    dropdown.classList.toggle("hidden", isOpen);
    trigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderInstructionOptions(dropdown, "hindi");
  });
  picker.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderInstructionOptions(dropdown, tab.dataset.category));
  });
}

function initializeDurationPicker(row) {
  const picker = row.querySelector(".duration-picker");
  const slots = picker.querySelector(".duration-slots");
  const addButton = picker.querySelector(".add-duration");
  addButton.addEventListener("click", () => {
    if (slots.querySelectorAll(".duration-slot").length >= 4) return;
    closeDurationDropdowns();
    addDurationSlot(slots, addButton);
  });
  addDurationSlot(slots, addButton);
}

function updatePrescriptionItemsEmpty() {
  const hasItems = medicineRowsElement.querySelector(".prescription-item-card");
  if (!hasItems && !prescriptionItemsEmpty.isConnected) {
    medicineRowsElement.appendChild(prescriptionItemsEmpty);
  }
  prescriptionItemsEmpty.classList.toggle("hidden", Boolean(hasItems));
}

function addDurationSlot(container, addButton) {
  const slot = document.createElement("div");
  slot.className = "duration-slot";
  slot.innerHTML = `
    <button type="button" class="duration-trigger" aria-haspopup="true" aria-expanded="false">Select time</button>
    <div class="duration-dropdown hidden">
      <div class="unit-tabs" role="tablist" aria-label="Duration language">
        ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
      </div>
      <div class="duration-options"></div>
    </div>
    <button type="button" class="remove-duration hidden" aria-label="Remove daily time">×</button>`;
  const trigger = slot.querySelector(".duration-trigger");
  const dropdown = slot.querySelector(".duration-dropdown");
  trigger.addEventListener("click", () => {
    const isOpen = !dropdown.classList.contains("hidden");
    closeUnitDropdowns();
    closeComponentDropdowns();
    closeInstructionsDropdowns();
    closeDurationDropdowns(dropdown);
    dropdown.classList.toggle("hidden", isOpen);
    trigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderDurationOptions(dropdown, "hindi", container, addButton);
  });
  slot.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderDurationOptions(dropdown, tab.dataset.category, container, addButton));
  });
  slot.querySelector(".remove-duration").addEventListener("click", () => {
    slot.remove();
    updateDurationControls(container, addButton);
  });
  container.appendChild(slot);
  updateDurationControls(container, addButton);
}

function updateDurationControls(container, addButton) {
  const slots = [...container.querySelectorAll(".duration-slot")];
  slots.forEach((slot, index) => {
    slot.querySelector(".remove-duration").classList.toggle("hidden", index === 0);
  });
  const lastSlot = slots[slots.length - 1];
  addButton.disabled = slots.length >= 4 || !lastSlot || !lastSlot.dataset.value;
}

function closeDurationDropdowns(except) {
  document.querySelectorAll(".duration-dropdown").forEach(dropdown => {
    if (dropdown !== except) {
      dropdown.classList.add("hidden");
      dropdown.parentElement.querySelector(".duration-trigger").setAttribute("aria-expanded", "false");
    }
  });
}

function renderDurationOptions(dropdown, category, container, addButton) {
  dropdown.querySelectorAll(".unit-tab").forEach(tab => {
    const isActive = tab.dataset.category === category;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  const options = dropdown.querySelector(".duration-options");
  const matches = allDurations.filter(item => item.category === category);
  options.innerHTML = matches.map(item => `
    <button type="button" class="duration-option">${escapeHTML(item.duration)}</button>
  `).join("");
  options.querySelectorAll(".duration-option").forEach((option, index) => {
    option.addEventListener("click", () => {
      const slot = dropdown.parentElement;
      slot.dataset.value = matches[index].duration;
      slot.querySelector(".duration-trigger").textContent = matches[index].duration;
      dropdown.classList.add("hidden");
      slot.querySelector(".duration-trigger").setAttribute("aria-expanded", "false");
      updateDurationControls(container, addButton);
    });
  });
}

function closeComponentDropdowns(except) {
  document.querySelectorAll(".component-dropdown").forEach(dropdown => {
    if (dropdown !== except) {
      dropdown.classList.add("hidden");
      dropdown.parentElement.querySelector(".component-trigger").setAttribute("aria-expanded", "false");
    }
  });
}

function renderComponentOptions(dropdown, category) {
  dropdown.querySelectorAll(".unit-tab").forEach(tab => {
    const isActive = tab.dataset.category === category;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  const options = dropdown.querySelector(".component-options");
  const matches = allComponents.filter(item => item.category === category);
  options.innerHTML = matches.map(item => `
    <button type="button" class="component-option">${escapeHTML(item.component)}</button>
  `).join("");
  options.querySelectorAll(".component-option").forEach((option, index) => {
    option.addEventListener("click", () => {
      const picker = dropdown.parentElement;
      picker.dataset.value = matches[index].component;
      picker.querySelector(".component-trigger").textContent = matches[index].component;
      dropdown.classList.add("hidden");
      picker.querySelector(".component-trigger").setAttribute("aria-expanded", "false");
    });
  });
}

function closeInstructionsDropdowns(except) {
  document.querySelectorAll(".instructions-dropdown").forEach(dropdown => {
    if (dropdown !== except) {
      dropdown.classList.add("hidden");
      dropdown.parentElement.querySelector(".instructions-trigger").setAttribute("aria-expanded", "false");
    }
  });
}

function renderInstructionOptions(dropdown, category) {
  dropdown.querySelectorAll(".unit-tab").forEach(tab => {
    const isActive = tab.dataset.category === category;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  const options = dropdown.querySelector(".instructions-options");
  const matches = allInstructions.filter(item => item.category === category);
  options.innerHTML = matches.map(item => `
    <button type="button" class="instructions-option">${escapeHTML(item.instruction)}</button>
  `).join("");
  options.querySelectorAll(".instructions-option").forEach((option, index) => {
    option.addEventListener("click", () => {
      const picker = dropdown.parentElement;
      picker.dataset.value = matches[index].instruction;
      picker.querySelector(".instructions-trigger").textContent = matches[index].instruction;
      dropdown.classList.add("hidden");
      picker.querySelector(".instructions-trigger").setAttribute("aria-expanded", "false");
    });
  });
}

function closeUnitDropdowns(except) {
  document.querySelectorAll(".unit-dropdown").forEach(dropdown => {
    if (dropdown !== except) {
      dropdown.classList.add("hidden");
      dropdown.parentElement.querySelector(".unit-trigger").setAttribute("aria-expanded", "false");
    }
  });
}

function renderUnitOptions(dropdown, category) {
  dropdown.querySelectorAll(".unit-tab").forEach(tab => {
    const isActive = tab.dataset.category === category;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  const options = dropdown.querySelector(".unit-options");
  const matches = allUnits.filter(unit => unit.category === category && unit.sub_category !== "with");
  options.innerHTML = matches.map(unit => `
    <button type="button" class="unit-option">${escapeHTML(unit.unit_name)}</button>
  `).join("");
  options.querySelectorAll(".unit-option").forEach((option, index) => {
    option.addEventListener("click", () => {
      const picker = dropdown.parentElement;
      picker.querySelector(".unit-trigger").textContent = matches[index].unit_name;
      dropdown.classList.add("hidden");
      picker.querySelector(".unit-trigger").setAttribute("aria-expanded", "false");
    });
  });
}

function initializeMedicinePicker(picker) {
  const nameInput = picker.querySelector('[name="medicineName"], [name="ingredientName"]');
  const dropdown = picker.querySelector(".medicine-dropdown");
  const searchInput = picker.querySelector(".medicine-search");
  nameInput.addEventListener("click", () => openMedicineDropdown(dropdown, searchInput, nameInput));
  nameInput.addEventListener("focus", () => {
    if (nameInput.dataset.skipPickerFocus === "true") {
      delete nameInput.dataset.skipPickerFocus;
      return;
    }
    openMedicineDropdown(dropdown, searchInput, nameInput);
  });
  nameInput.addEventListener("input", () =>
    openMedicineDropdown(dropdown, searchInput, nameInput, nameInput.value));
  searchInput.addEventListener("input", () =>
    renderMedicineOptions(dropdown, searchInput.value, nameInput));

  const addPanel = dropdown.querySelector(".clinic-medicine-add");
  if (addPanel) {
    const addInput = addPanel.querySelector("input");
    const addButton = addPanel.querySelector("button");
    addButton.addEventListener("click", async () => {
      const name = addInput.value.trim();
      if (!name) {
        addInput.focus();
        return;
      }
      addButton.disabled = true;
      addButton.textContent = "Saving…";
      try {
        const savedMedicine = await api("/medicines", {
          method: "POST",
          body: JSON.stringify({ name })
        });
        const existingIndex = allMedicines.findIndex(item =>
          item.name.toLocaleLowerCase() === savedMedicine.name.toLocaleLowerCase()
        );
        if (existingIndex >= 0) allMedicines[existingIndex] = savedMedicine;
        else allMedicines.push(savedMedicine);
        allMedicines.sort((first, second) => first.name.localeCompare(second.name));
        nameInput.value = savedMedicine.name;
        nameInput.dataset.skipPickerFocus = "true";
        dropdown.classList.add("hidden");
        showAlert("alert", "Medicine added to your clinic's medicine list.", "success");
      } catch (error) {
        showAlert("alert", error.message);
      } finally {
        addButton.disabled = false;
        addButton.textContent = "Add medicine";
      }
    });
  }
}

function openMedicineDropdown(dropdown, searchInput, nameInput, query = "") {
  closeUnitDropdowns();
  closeComponentDropdowns();
  closeDurationDropdowns();
  closeInstructionsDropdowns();
  document.querySelectorAll(".medicine-dropdown").forEach(item => {
    if (item !== dropdown) item.classList.add("hidden");
  });
  dropdown.classList.remove("hidden");
  searchInput.value = query;
  renderMedicineOptions(dropdown, query, nameInput);
  searchInput.focus();
}

function renderMedicineOptions(dropdown, query, nameInput) {
  const normalizedQuery = query.trim().toLowerCase();
  const matches = allMedicines
    .filter(medicine => `${medicine.name || ""} ${medicine.category || ""}`.toLowerCase().includes(normalizedQuery))
    .slice(0, 50);

  const options = dropdown.querySelector(".medicine-options");
  const addPanel = dropdown.querySelector(".clinic-medicine-add");
  if (addPanel) {
    const addInput = addPanel.querySelector("input");
    addPanel.classList.toggle("hidden", Boolean(matches.length) || !normalizedQuery);
    if (!matches.length && normalizedQuery) addInput.value = query.trim();
  }
  options.innerHTML = matches.length
    ? matches.map(medicine => `
      <button type="button" class="medicine-option" data-medicine-name="${escapeHTML(medicine.name || "")}">
        <strong>${escapeHTML(medicine.name || "Unnamed medicine")}</strong>
        <small>${escapeHTML(medicine.category || "General")}</small>
      </button>
    `).join("")
    : '<p class="medicine-empty">No matching medicines found.</p>';

  options.querySelectorAll(".medicine-option").forEach(option => {
    option.addEventListener("mousedown", event => event.preventDefault());
    option.addEventListener("click", () => {
      nameInput.value = option.dataset.medicineName;
      nameInput.dataset.skipPickerFocus = "true";
      nameInput.focus();
      dropdown.classList.add("hidden");
    });
  });
}

async function initPrescriptions() {
  try {
    await loadSymptomCatalogue();
  } catch (error) {
    showAlert("alert", error.message);
    document.querySelectorAll("[data-symptom-picker] .disease-picker-toggle").forEach(toggle => {
      toggle.disabled = true;
    });
    document.getElementById("addSymptomAssessment").disabled = true;
  }
  try {
    const [patients, prescriptions] = await Promise.all([api("/patients"), api("/prescriptions")]);
    allPrescriptions = prescriptions;
    const select = document.getElementById("patientSelect");
    select.innerHTML = '<option value="">Choose a patient</option>' + patients.map(p => `<option value="${p._id}">${escapeHTML(p.name)} — ${escapeHTML(p.patientNumber)}</option>`).join("");
    renderPrescriptions(prescriptions);
    if (location.hash === "#new") {
      openNewPrescription();
    }
  } catch (error) { showAlert("alert", error.message); }
  try {
    const [medicinesResponse, clinicMedicines, unitsResponse, durationsResponse, componentsResponse, instructionsResponse, testsResponse] = await Promise.all([
      fetch("/data/medicines.json"),
      api("/medicines"),
      fetch("/data/units.json"),
      fetch("/data/duration.json"),
      fetch("/data/component.json"),
      fetch("/data/instructions.json"),
      fetch("/data/tests.json")
    ]);
    if (!medicinesResponse.ok) throw new Error("Could not load medicines.");
    if (!unitsResponse.ok) throw new Error("Could not load dosage units.");
    if (!durationsResponse.ok) throw new Error("Could not load duration options.");
    if (!componentsResponse.ok) throw new Error("Could not load dosage components.");
    if (!instructionsResponse.ok) throw new Error("Could not load instruction options.");
    if (!testsResponse.ok) throw new Error("Could not load test options.");
    const [medicines, units, durations, components, instructions, tests] = await Promise.all([
      medicinesResponse.json(), unitsResponse.json(), durationsResponse.json(),
      componentsResponse.json(), instructionsResponse.json(), testsResponse.json()
    ]);
    if (!Array.isArray(tests) || tests.some(test =>
      !test || typeof test.name !== "string" || !Array.isArray(test.subcategories) ||
      test.subcategories.some(subcategory => typeof subcategory !== "string")
    )) throw new Error("Test options are not in a valid list format.");
    [allMedicines, allUnits, allDurations, allComponents, allInstructions] =
      [[...medicines, ...clinicMedicines], units, durations, components, instructions];
    prescribedTestCatalogue = tests;
    document.getElementById("addPrescribedTest").disabled = false;
    if (!prescribedTestRowsElement.children.length) addPrescribedTestRow();
    catalogsLoaded = true;
    openRequestedPrescriptionForEdit();
  } catch (error) { showAlert("alert", error.message); }
  updatePrescriptionItemsEmpty();
}

async function loadSymptomCatalogue() {
  const response = await fetch("/data/symptoms.json");
  if (!response.ok) throw new Error("Could not load symptom options for clinical assessment.");
  const data = await response.json();
  if (!Array.isArray(data)) throw new Error("Symptom options are not in a valid list format.");
  symptomCatalogue = data.filter(entry =>
    entry &&
    typeof entry.name === "string" &&
    symptomPickerLanguages.includes(entry.sub_category)
  );
  if (!symptomCatalogue.length) throw new Error("Symptom options are empty.");
  initializeSymptomPickers();
}

function addSymptomAssessmentRow(assessment = {}) {
  const row = document.createElement("div");
  row.className = "symptom-assessment-row";
  row.dataset.symptomAssessment = "";
  const pickerId = `assessmentSymptomOptions${++symptomRowNumber}`;
  row.innerHTML = `
    <div class="symptom-picker-field">
      <span>Symptom</span>
      <div class="disease-picker" data-symptom-picker>
        <input type="hidden" class="symptom-value">
        <button type="button" class="disease-picker-toggle" aria-label="Select assessment symptom" aria-haspopup="listbox" aria-expanded="false" aria-controls="${pickerId}">Select symptom</button>
        <div class="disease-picker-panel hidden">
          <input class="disease-picker-search" type="search" placeholder="Search English symptoms…" aria-label="Search symptoms">
          <div class="disease-picker-languages" role="tablist" aria-label="Symptom language"></div>
          <div id="${pickerId}" class="disease-picker-options" role="listbox" aria-label="Assessment symptom options"></div>
        </div>
      </div>
    </div>
    <label>Description
      <input class="symptom-description" type="text" maxlength="2000" placeholder="Describe the selected symptom">
    </label>
  `;
  row.querySelector(".symptom-value").value = assessment.symptom || "";
  row.querySelector(".disease-picker-toggle").textContent = assessment.symptom || "Select symptom";
  row.querySelector(".symptom-description").value = assessment.description || "";
  symptomAssessmentRows.appendChild(row);
  if (symptomCatalogue.length) initializeSymptomPicker(row.querySelector("[data-symptom-picker]"));
}

function initializeSymptomPickers() {
  symptomAssessmentRows.querySelectorAll("[data-symptom-picker]").forEach(initializeSymptomPicker);
}

function initializeSymptomPicker(picker) {
  if (picker.dataset.initialized) return;
  const control = {
    picker,
    field: picker.querySelector(".symptom-value"),
    toggle: picker.querySelector(".disease-picker-toggle"),
    panel: picker.querySelector(".disease-picker-panel"),
    search: picker.querySelector(".disease-picker-search"),
    languageTabs: picker.querySelector(".disease-picker-languages"),
    options: picker.querySelector(".disease-picker-options"),
    activeLanguage: "english"
  };
  if (Object.values(control).some(value => !value)) {
    throw new Error("The clinical assessment symptom selector is incomplete.");
  }
  control.languageTabs.innerHTML = symptomPickerLanguages.map(language => `
    <button type="button" class="catalog-category${language === control.activeLanguage ? " active" : ""}"
      role="tab" aria-selected="${language === control.activeLanguage}" data-language="${language}">
      ${language[0].toUpperCase()}${language.slice(1)}
    </button>
  `).join("");
  control.languageTabs.addEventListener("click", event => {
    const tab = event.target.closest("[data-language]");
    if (!tab) return;
    control.activeLanguage = tab.dataset.language;
    const languageLabel = control.activeLanguage[0].toUpperCase() + control.activeLanguage.slice(1);
    control.search.placeholder = `Search ${languageLabel} symptoms…`;
    control.languageTabs.querySelectorAll("[data-language]").forEach(button => {
      const isActive = button === tab;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-selected", String(isActive));
    });
    renderSymptomOptions(control);
  });
  control.search.addEventListener("input", () => renderSymptomOptions(control));
  control.toggle.addEventListener("click", () => {
    const shouldOpen = control.panel.classList.contains("hidden");
    control.panel.classList.toggle("hidden", !shouldOpen);
    control.toggle.setAttribute("aria-expanded", String(shouldOpen));
    if (shouldOpen) {
      renderSymptomOptions(control);
      control.search.focus();
    }
  });
  control.options.addEventListener("click", event => {
    const option = event.target.closest("[data-symptom]");
    if (!option) return;
    setSymptomPickerValue(control, option.dataset.symptom);
    control.search.value = "";
    control.panel.classList.add("hidden");
    control.toggle.setAttribute("aria-expanded", "false");
  });
  picker.dataset.initialized = "true";
  symptomPickerControls.push(control);
  setSymptomPickerValue(control, control.field.value);
  renderSymptomOptions(control);
}

function renderSymptomOptions(control) {
  const query = control.search.value.trim().toLocaleLowerCase();
  const matches = symptomCatalogue.filter(entry =>
    entry.sub_category === control.activeLanguage &&
    (entry.name.toLocaleLowerCase().includes(query) ||
      String(entry.category || "").toLocaleLowerCase().includes(query))
  );
  control.options.replaceChildren();
  if (control.field.value) {
    const clearOption = document.createElement("button");
    clearOption.type = "button";
    clearOption.className = "disease-picker-option";
    clearOption.setAttribute("role", "option");
    clearOption.dataset.symptom = "";
    clearOption.textContent = "Clear selection";
    control.options.appendChild(clearOption);
  }
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.className = "disease-picker-empty";
    empty.textContent = "No matching symptoms.";
    control.options.appendChild(empty);
    return;
  }
  matches.forEach(entry => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "disease-picker-option";
    option.setAttribute("role", "option");
    option.dataset.symptom = entry.name;
    option.textContent = entry.category ? `${entry.name} · ${entry.category}` : entry.name;
    control.options.appendChild(option);
  });
}

function setSymptomPickerValue(control, value) {
  control.field.value = value || "";
  control.toggle.textContent = value || "Select symptom";
}

function readSymptomAssessments() {
  const rows = [...symptomAssessmentRows.querySelectorAll("[data-symptom-assessment]")];
  const assessments = rows.map(row => ({
    symptom: row.querySelector(".symptom-value").value.trim(),
    description: row.querySelector(".symptom-description").value.trim()
  }));
  const missingSymptom = assessments.find(assessment => assessment.description && !assessment.symptom);
  if (missingSymptom) {
    const row = rows[assessments.indexOf(missingSymptom)];
    showAlert("alert", "Choose a symptom for each description.");
    row.querySelector(".disease-picker-toggle").focus();
    return null;
  }
  return assessments.filter(assessment => assessment.symptom || assessment.description);
}

function readPrescribedTests() {
  const prescribedTests = [];
  for (const row of prescribedTestRowsElement.querySelectorAll(".prescribed-test-row")) {
    const name = row.querySelector(".prescribed-test-select").value;
    if (!name) continue;

    const test = prescribedTestCatalogue.find(entry => entry.name === name);
    if (!test) {
      showAlert("alert", "Choose a valid prescribed test.");
      row.querySelector(".prescribed-test-select").focus();
      return null;
    }
    const subcategories = test.subcategories.filter(subcategory =>
      subcategory.trim().toLowerCase() !== "standard"
    );
    const subcategory = row.querySelector(".prescribed-test-subcategory-select").value;
    if (subcategories.length && !subcategories.includes(subcategory)) {
      showAlert("alert", `Choose a subcategory for ${name}.`);
      row.querySelector(".prescribed-test-subcategory-select").focus();
      return null;
    }
    prescribedTests.push({ name, subcategory: subcategory || "" });
  }
  return prescribedTests;
}

function renderPrescriptions(items) {
  const host = document.getElementById("prescriptionList");
  host.innerHTML = items.length ? items.map(p => `
    <article class="prescription-card">
      <div class="prescription-row">
        <div class="prescription-summary">
          <strong>${escapeHTML(p.patient?.name || "Patient")}</strong>
          <small>${formatDate(p.visitDate)} · ${escapeHTML(p.diagnosis || "Visit recorded")}</small>
          <div class="prescription-tags">
            ${(p.medicines || []).map(m => `<span class="tag">${escapeHTML(m.name)}</span>`).join("")}
            ${p.bill?.billNumber ? `<a class="tag" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(p._id)}`, "/prescriptions.html")}">Bill ${escapeHTML(p.bill.billNumber)}</a>` : ""}
          </div>
        </div>
        <span class="person-meta">${(p.medicines || []).length} item(s)</span>
        <div class="prescription-actions">
          <a class="prescription-action" href="${withReturnTo(`/prescription-view.html?id=${encodeURIComponent(p._id)}`, "/prescriptions.html")}">View prescription</a>
          <button type="button" class="prescription-action" data-edit-prescription="${escapeHTML(p._id)}">Edit</button>
          <button type="button" class="prescription-action danger" data-delete-prescription="${escapeHTML(p._id)}" data-has-bill="${Boolean(p.bill?.billNumber)}">Delete</button>
        </div>
      </div>
    </article>
  `).join("") : '<p class="muted">No prescriptions yet. Create the first visit record.</p>';
}

async function refreshPrescriptions() {
  allPrescriptions = await api("/prescriptions");
  renderPrescriptions(allPrescriptions);
}

function stripDosageSuffix(value, suffix) {
  const trimmed = value.trimEnd();
  return trimmed.toLowerCase().endsWith(suffix.toLowerCase())
    ? trimmed.slice(0, -suffix.length).trimEnd()
    : null;
}

function parseDosage(dosage) {
  const original = String(dosage || "").trim();
  let remainder = original;
  const parsed = {
    amount: "",
    quantity: "",
    unit: "",
    takeWithAmount: "",
    takeWithUnit: "",
    component: "",
    raw: ""
  };

  const component = allComponents
    .slice()
    .sort((a, b) => b.component.length - a.component.length)
    .find(item =>
      remainder.toLowerCase().endsWith(`with ${item.component}`.toLowerCase()) ||
      remainder.toLowerCase().endsWith(` ${item.component}`.toLowerCase()) ||
      remainder.toLowerCase() === item.component.toLowerCase()
    );
  if (component) {
    const componentSuffix = remainder.toLowerCase().endsWith(`with ${component.component}`.toLowerCase())
      ? `with ${component.component}`
      : component.component;
    remainder = stripDosageSuffix(remainder, componentSuffix);
    parsed.component = component.component;
  }

  const takeWithMatch = remainder.match(/(?:^|\s)take with\s+(.+)$/i);
  if (takeWithMatch) {
    remainder = remainder.slice(0, takeWithMatch.index).trimEnd();
    const takeWithValue = takeWithMatch[1].trim();
    const takeWithUnit = allUnits
      .filter(item => item.category !== "quantity")
      .slice()
      .sort((a, b) => b.unit_name.length - a.unit_name.length)
      .find(item => takeWithValue.toLowerCase().endsWith(item.unit_name.toLowerCase()));
    if (takeWithUnit) {
      parsed.takeWithUnit = takeWithUnit.unit_name;
      parsed.takeWithAmount = takeWithValue.slice(0, -takeWithUnit.unit_name.length).trim();
    } else {
      parsed.takeWithAmount = takeWithValue;
    }
  } else {
    const legacyMeasure = allUnits
      .filter(unit => unit.sub_category === "with")
      .slice()
      .sort((a, b) => b.unit_name.length - a.unit_name.length)
      .find(unit => remainder.toLowerCase().endsWith(`1 ${unit.unit_name}`.toLowerCase()));
    if (legacyMeasure) {
      remainder = stripDosageSuffix(remainder, `1 ${legacyMeasure.unit_name}`);
      parsed.takeWithAmount = "1";
      parsed.takeWithUnit = legacyMeasure.unit_name;
    }
  }

  const unit = allUnits
    .filter(item => item.category !== "quantity" && item.sub_category !== "with")
    .slice()
    .sort((a, b) => b.unit_name.length - a.unit_name.length)
    .find(item => remainder.toLowerCase().endsWith(item.unit_name.toLowerCase()));
  if (unit) {
    remainder = stripDosageSuffix(remainder, unit.unit_name);
    parsed.unit = unit.unit_name;
  }

  const quantity = allUnits
    .filter(item => item.category === "quantity")
    .slice()
    .sort((a, b) => b.unit_name.length - a.unit_name.length)
    .find(item => remainder.toLowerCase().endsWith(item.unit_name.toLowerCase()));
  if (quantity) {
    remainder = stripDosageSuffix(remainder, quantity.unit_name);
    parsed.quantity = quantity.unit_name;
  }

  if (remainder && !/^\d+(?:\.\d+)?$/.test(remainder)) {
    parsed.raw = remainder;
  } else {
    parsed.amount = remainder;
  }
  return parsed;
}

function populatePrescriptionForm(prescription) {
  if (!catalogsLoaded) {
    showAlert("alert", "Prescription options are still loading. Please try again.");
    return;
  }
  const form = document.getElementById("prescriptionForm");
  editingPrescriptionId = prescription._id;
  form.elements.patientId.value = prescription.patient?._id || prescription.patient || "";
  form.elements.complaints.value = prescription.complaints || "";
  form.elements.diagnosis.value = prescription.diagnosis || "";
  const assessments = Array.isArray(prescription.symptomAssessments) && prescription.symptomAssessments.length
    ? prescription.symptomAssessments
    : (!Array.isArray(prescription.symptomAssessments) && (prescription.diagnosis || prescription.symptomDescription))
      ? [{ symptom: prescription.diagnosis || "", description: prescription.symptomDescription || "" }]
      : [];
  symptomAssessmentRows.replaceChildren();
  symptomPickerControls = [];
  symptomRowNumber = 0;
  (assessments.length ? assessments : [{}]).forEach(assessment => addSymptomAssessmentRow(assessment));
  form.elements.advice.value = prescription.advice || "";
  prescribedTestRowsElement.replaceChildren();
  const prescribedTests = Array.isArray(prescription.prescribedTests) ? prescription.prescribedTests : [];
  (prescribedTests.length ? prescribedTests : [{}]).forEach(prescribedTest =>
    addPrescribedTestRow(prescribedTest)
  );
  const rows = document.getElementById("medicineRows");
  medicineRowNumber = 0;
  compositionRowNumber = 0;
  compositionIngredientNumber = 0;
  rows.innerHTML = "";

  (prescription.medicines || []).forEach(item => {
    if (item.kind === "composition") {
      populateCompositionRow(addCompositionRow(), item);
    } else {
      populateMedicineRow(addMedicineRow(), item);
    }
  });
  updatePrescriptionItemsEmpty();
  form.querySelector('button[type="submit"]').textContent = "Update prescription";
  newPanel.classList.remove("hidden");
  newPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function populateMedicineRow(row, medicine) {
  row.querySelector('[name="medicineName"]').value = medicine.name || "";
  const parsedDosage = parseDosage(medicine.dosage);
  const amountInput = row.querySelector('[name="dosageQuantity"]');
  if (parsedDosage.raw) {
    amountInput.type = "text";
    amountInput.placeholder = "Existing dosage";
    amountInput.value = parsedDosage.raw;
  } else {
    amountInput.value = parsedDosage.amount;
  }
  if (parsedDosage.quantity) {
    amountInput.value = [parsedDosage.amount, parsedDosage.quantity].filter(Boolean).join(" ");
    amountInput.type = "text";
  }
  if (parsedDosage.unit) row.querySelector(".unit-trigger").textContent = parsedDosage.unit;
  row.querySelector('[name="takeWithAmount"]').value = parsedDosage.takeWithAmount;
  if (parsedDosage.takeWithUnit) {
    row.querySelector(".take-with-picker .unit-trigger").textContent = parsedDosage.takeWithUnit;
  }
  if (parsedDosage.component) {
    row.querySelector(".component-picker").dataset.value = parsedDosage.component;
    row.querySelector(".component-trigger").textContent = parsedDosage.component;
  }
  populateSharedSchedule(row, medicine);
}

function populateCompositionRow(row, composition) {
  row.querySelector('[name="compositionName"]').value = composition.name || "";
  const ingredients = Array.isArray(composition.ingredients) ? composition.ingredients : [];
  const ingredientList = row.querySelector(".composition-ingredient-list");
  while (ingredientList.children.length < ingredients.length) addCompositionIngredientRow(row);
  ingredients.forEach((ingredient, index) => {
    const ingredientRow = ingredientList.children[index];
    ingredientRow.querySelector('[name="ingredientName"]').value = ingredient.name || "";
    ingredientRow.querySelector('[name="ingredientQuantity"]').value = ingredient.quantity || "";
    ingredientRow.querySelector(".unit-trigger").textContent = ingredient.unit || "Unit";
  });
  const parsedDosage = parseDosage(composition.dosage);
  const doseAmount = row.querySelector('[name="compositionDosageQuantity"]');
  doseAmount.value = parsedDosage.raw || parsedDosage.amount;
  if (parsedDosage.raw) {
    doseAmount.type = "text";
    doseAmount.placeholder = "Existing dosage";
  }
  if (parsedDosage.quantity) {
    doseAmount.value = [parsedDosage.amount, parsedDosage.quantity].filter(Boolean).join(" ");
    doseAmount.type = "text";
  }
  if (parsedDosage.unit) row.querySelector(".composition-dose-field .unit-trigger").textContent = parsedDosage.unit;
  row.querySelector('[name="compositionTakeWithAmount"]').value = parsedDosage.takeWithAmount;
  if (parsedDosage.takeWithUnit) row.querySelector(".composition-take-with-field .unit-trigger").textContent = parsedDosage.takeWithUnit;
  if (parsedDosage.component) {
    const picker = row.querySelector(".composition-anupan-field .component-picker");
    picker.dataset.value = parsedDosage.component;
    picker.querySelector(".component-trigger").textContent = parsedDosage.component;
  }
  populateSharedSchedule(row, composition);
}

function populateSharedSchedule(row, item) {
  const durationValues = String(item.duration || "").split(/\s+\+\s+/).filter(Boolean).slice(0, 4);
  const durationSlots = row.querySelector(".duration-slots");
  const addDurationButton = row.querySelector(".add-duration");
  if (durationValues.length) {
    durationSlots.firstElementChild.dataset.value = durationValues[0];
    durationSlots.firstElementChild.querySelector(".duration-trigger").textContent = durationValues[0];
    durationValues.slice(1).forEach(value => {
      addDurationSlot(durationSlots, addDurationButton);
      const slot = durationSlots.lastElementChild;
      slot.dataset.value = value;
      slot.querySelector(".duration-trigger").textContent = value;
    });
    updateDurationControls(durationSlots, addDurationButton);
  }
  const instructionsPicker = row.querySelector(".instructions-picker");
  if (item.instructions) {
    instructionsPicker.dataset.value = item.instructions;
    instructionsPicker.querySelector(".instructions-trigger").textContent = item.instructions;
  }
}

document.getElementById("prescriptionList").addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit-prescription]");
  if (editButton) {
    const prescription = allPrescriptions.find(item => item._id === editButton.dataset.editPrescription);
    if (prescription) populatePrescriptionForm(prescription);
    return;
  }

  const deleteButton = event.target.closest("[data-delete-prescription]");
  const hasBill = deleteButton?.dataset.hasBill === "true";
  const confirmation = hasBill
    ? "Delete this visit and its recorded bill? The bill number will be available for reuse."
    : "Delete this visit? This action cannot be undone.";
  if (!deleteButton || !window.confirm(confirmation)) return;
  deleteButton.disabled = true;
  try {
    await api(`/prescriptions/${encodeURIComponent(deleteButton.dataset.deletePrescription)}`, { method: "DELETE" });
    showAlert("alert", hasBill ? "Visit and bill deleted successfully." : "Visit deleted successfully.", "success");
    await refreshPrescriptions();
  } catch (error) {
    showAlert("alert", error.message);
  } finally {
    if (deleteButton.isConnected) deleteButton.disabled = false;
  }
});

document.getElementById("prescriptionForm").addEventListener("submit", async event => {
  event.preventDefault();
  const form = event.currentTarget, button = form.querySelector("button[type=submit]");
  const items = [...medicineRowsElement.querySelectorAll(".prescription-item-card")];
  if (!items.length) {
    showAlert("alert", "Add a medicine or composition before saving.");
    return;
  }
  const incompleteComposition = items
    .filter(row => row.dataset.prescriptionItem === "composition")
    .flatMap(row => [...row.querySelectorAll(".composition-ingredient-row")])
    .find(ingredient => ingredient.querySelector(".unit-trigger").textContent === "Unit");
  if (incompleteComposition) {
    showAlert("alert", "Choose a unit for each composition ingredient.");
    incompleteComposition.querySelector(".unit-trigger").focus();
    return;
  }
  const medicines = items.map(serializePrescriptionItem);
  const symptomAssessments = readSymptomAssessments();
  if (!symptomAssessments) return;
  const prescribedTests = readPrescribedTests();
  if (!prescribedTests) return;
  const data = Object.fromEntries(new FormData(form));
  data.medicines = medicines;
  data.symptomAssessments = symptomAssessments;
  data.prescribedTests = prescribedTests;
  const isEditing = Boolean(editingPrescriptionId);
  button.disabled = true;
  button.textContent = isEditing ? "Updating…" : "Saving…";
  try {
    const path = isEditing ? `/prescriptions/${encodeURIComponent(editingPrescriptionId)}` : "/prescriptions";
    const savedPrescription = await api(path, { method: isEditing ? "PUT" : "POST", body: JSON.stringify(data) });
    if (launchedFromPatientDetails) {
      if (isEditing) {
        window.location.assign(prescriptionLaunchReturnUrl);
      } else {
        window.location.assign(withReturnTo(
          `/prescription-view.html?id=${encodeURIComponent(savedPrescription._id)}`,
          prescriptionLaunchReturnUrl
        ));
      }
      return;
    }
    editingPrescriptionId = null;
    medicineRowNumber = 0;
    compositionRowNumber = 0;
    compositionIngredientNumber = 0;
    form.reset();
    symptomAssessmentRows.replaceChildren();
    symptomPickerControls = [];
    symptomRowNumber = 0;
    addSymptomAssessmentRow();
    prescribedTestRowsElement.replaceChildren();
    if (prescribedTestCatalogue.length) addPrescribedTestRow();
    medicineRowsElement.innerHTML = "";
    medicineRowsElement.appendChild(prescriptionItemsEmpty);
    updatePrescriptionItemsEmpty();
    newPanel.classList.add("hidden");
    showAlert("alert", isEditing ? "Prescription updated successfully." : "Prescription saved successfully.", "success");
    await refreshPrescriptions();
  } catch (error) { showAlert("alert", error.message); }
  finally {
    button.disabled = false;
    button.textContent = editingPrescriptionId ? "Update prescription" : "Save prescription";
  }
});

function serializePrescriptionItem(row) {
  const duration = [...row.querySelectorAll(".duration-slot")]
    .map(slot => slot.dataset.value)
    .filter(Boolean)
    .join(" + ");
  const instructions = row.querySelector(".instructions-picker").dataset.value || "";
  if (row.dataset.prescriptionItem === "composition") {
    return {
      kind: "composition",
      name: row.querySelector('[name="compositionName"]').value,
      ingredients: [...row.querySelectorAll(".composition-ingredient-row")].map(ingredient => ({
        name: ingredient.querySelector('[name="ingredientName"]').value,
        quantity: ingredient.querySelector('[name="ingredientQuantity"]').value,
        unit: ingredient.querySelector(".unit-trigger").textContent
      })),
      dosage: [
        row.querySelector('[name="compositionDosageQuantity"]').value,
        row.querySelector(".composition-dose-field .unit-trigger").textContent === "Unit" ? "" : row.querySelector(".composition-dose-field .unit-trigger").textContent,
        [
          "take with",
          row.querySelector('[name="compositionTakeWithAmount"]').value,
          row.querySelector(".composition-take-with-field .unit-trigger").textContent === "Unit" ? "" : row.querySelector(".composition-take-with-field .unit-trigger").textContent
        ].filter((part, index) => index === 0 || part).join(" "),
        row.querySelector(".composition-anupan-field .component-picker").dataset.value || ""
      ].filter(Boolean).join(" "),
      duration,
      instructions
    };
  }
  return {
    kind: "medicine",
    name: row.querySelector('[name="medicineName"]').value,
    dosage: [
      row.querySelector('[name="dosageQuantity"]').value,
      row.querySelector(".unit-trigger").textContent === "Unit" ? "" : row.querySelector(".unit-trigger").textContent,
      [
        "take with",
        row.querySelector('[name="takeWithAmount"]').value,
        row.querySelector(".take-with-picker .unit-trigger").textContent === "Unit"
          ? ""
          : row.querySelector(".take-with-picker .unit-trigger").textContent
      ].filter((part, index) => index === 0 || part).join(" "),
      row.querySelector(".component-picker").dataset.value
        ? row.querySelector(".component-picker").dataset.value
        : ""
    ].filter(Boolean).join(" "),
    duration,
    instructions
  };
}

document.addEventListener("mousedown", event => {
  if (!event.target.closest(".medicine-picker")) {
    document.querySelectorAll(".medicine-dropdown").forEach(dropdown => dropdown.classList.add("hidden"));
  }
  if (!event.target.closest(".dosage-picker, .ingredient-unit-picker")) closeUnitDropdowns();
  if (!event.target.closest(".component-picker")) closeComponentDropdowns();
  if (!event.target.closest(".duration-picker")) closeDurationDropdowns();
  if (!event.target.closest(".instructions-picker")) closeInstructionsDropdowns();
});
