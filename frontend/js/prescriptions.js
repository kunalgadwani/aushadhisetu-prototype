if (requireLogin()) initPrescriptions();
const newPanel = document.getElementById("newPanel");
document.getElementById("showNew").addEventListener("click", () => {
  prepareNewPrescription();
  newPanel.classList.remove("hidden");
});
document.getElementById("closeNew").addEventListener("click", () => newPanel.classList.add("hidden"));
document.getElementById("addMedicine").addEventListener("click", () => addMedicineRow());
document.getElementById("addComposition").addEventListener("click", () => addCompositionRow());
const medicineRowsElement = document.getElementById("medicineRows");
const prescriptionItemsEmpty = document.getElementById("prescriptionItemsEmpty");
let allMedicines = [];
let allUnits = [];
let allDurations = [];
let allComponents = [];
let allInstructions = [];
let allPrescriptions = [];
let editingPrescriptionId = null;
let catalogsLoaded = false;
let medicineRowNumber = 0;
let compositionRowNumber = 0;
let compositionIngredientNumber = 0;
const unitCategories = ["hindi", "english", "marathi"];
const complaintsInput = document.getElementById("complaintsInput");
const complaintsVoiceLanguage = document.getElementById("complaintsVoiceLanguage");
const complaintsMicButton = document.getElementById("complaintsMic");
const complaintsVoiceStatus = document.getElementById("complaintsVoiceStatus");
const SpeechRecognitionApi = window.SpeechRecognition || window.webkitSpeechRecognition;
let activeComplaintsRecognition = null;

initializeComplaintsVoiceTyping();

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
  medicineRowsElement.innerHTML = "";
  medicineRowsElement.appendChild(prescriptionItemsEmpty);
  updatePrescriptionItemsEmpty();
  form.querySelector('button[type="submit"]').textContent = "Save prescription";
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
    <div class="medicine-field quantity-picker-field">
      <span class="medicine-field-label">Quantity type</span>
      <div class="quantity-picker">
        <button type="button" class="quantity-trigger" aria-label="Choose quantity type" aria-haspopup="true" aria-expanded="false">Choose type</button>
        <div class="quantity-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Quantity language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="quantity-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field measure-picker-field">
      <span class="medicine-field-label">Take with</span>
      <div class="measure-picker">
        <button type="button" class="measure-trigger" aria-label="Choose what to take the medicine with" aria-haspopup="true" aria-expanded="false">Optional</button>
        <div class="measure-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Measure language">
            ${unitCategories.map((category, index) => `<button type="button" class="unit-tab${index === 0 ? " active" : ""}" role="tab" aria-selected="${index === 0}" data-category="${category}">${category[0].toUpperCase()}${category.slice(1)}</button>`).join("")}
          </div>
          <div class="measure-options"></div>
        </div>
      </div>
    </div>
    <div class="medicine-field component-picker-field">
      <span class="medicine-field-label">Additional component</span>
      <div class="component-picker">
        <button type="button" class="component-trigger" aria-label="Choose an additional component" aria-haspopup="true" aria-expanded="false">Optional</button>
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
  const nameInput = row.querySelector('[name="medicineName"]');
  const dropdown = row.querySelector(".medicine-dropdown");
  const searchInput = row.querySelector(".medicine-search");
  const dosagePicker = row.querySelector(".dosage-picker");
  const quantityPicker = row.querySelector(".quantity-picker");
  const quantityTrigger = row.querySelector(".quantity-trigger");
  const quantityDropdown = row.querySelector(".quantity-dropdown");
  const measurePicker = row.querySelector(".measure-picker");
  const measureTrigger = row.querySelector(".measure-trigger");
  const measureDropdown = row.querySelector(".measure-dropdown");
  const componentPicker = row.querySelector(".component-picker");
  const componentTrigger = row.querySelector(".component-trigger");
  const componentDropdown = row.querySelector(".component-dropdown");
  nameInput.addEventListener("click", () => openMedicineDropdown(dropdown, searchInput));
  nameInput.addEventListener("focus", () => openMedicineDropdown(dropdown, searchInput));
  nameInput.addEventListener("input", () => openMedicineDropdown(dropdown, searchInput, nameInput.value));
  searchInput.addEventListener("input", () => renderMedicineOptions(dropdown, searchInput.value, nameInput));
  initializeUnitPicker(dosagePicker);
  quantityTrigger.addEventListener("click", () => {
    const isOpen = !quantityDropdown.classList.contains("hidden");
    closeUnitDropdowns();
    closeMeasureDropdowns();
    closeComponentDropdowns();
    closeDurationDropdowns();
    closeInstructionsDropdowns();
    closeQuantityDropdowns(quantityDropdown);
    quantityDropdown.classList.toggle("hidden", isOpen);
    quantityTrigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderQuantityOptions(quantityDropdown, "hindi");
  });
  quantityPicker.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderQuantityOptions(quantityDropdown, tab.dataset.category));
  });
  measureTrigger.addEventListener("click", () => {
    const isOpen = !measureDropdown.classList.contains("hidden");
    closeUnitDropdowns();
    closeQuantityDropdowns();
    closeComponentDropdowns();
    closeDurationDropdowns();
    closeInstructionsDropdowns();
    closeMeasureDropdowns(measureDropdown);
    measureDropdown.classList.toggle("hidden", isOpen);
    measureTrigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderMeasureOptions(measureDropdown, "hindi");
  });
  measurePicker.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderMeasureOptions(measureDropdown, tab.dataset.category));
  });
  componentTrigger.addEventListener("click", () => {
    const isOpen = !componentDropdown.classList.contains("hidden");
    closeUnitDropdowns();
    closeQuantityDropdowns();
    closeMeasureDropdowns();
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
  medicineRowsElement.appendChild(row);
  updatePrescriptionItemsEmpty();
  return row;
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
      <input id="${nameInputId}" name="ingredientName" required maxlength="150" placeholder="Ingredient name">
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
    closeQuantityDropdowns();
    closeMeasureDropdowns();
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
    closeQuantityDropdowns();
    closeMeasureDropdowns();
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
    closeQuantityDropdowns();
    closeMeasureDropdowns();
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

function closeQuantityDropdowns(except) {
  document.querySelectorAll(".quantity-dropdown").forEach(dropdown => {
    if (dropdown !== except) {
      dropdown.classList.add("hidden");
      dropdown.parentElement.querySelector(".quantity-trigger").setAttribute("aria-expanded", "false");
    }
  });
}

function renderQuantityOptions(dropdown, language) {
  dropdown.querySelectorAll(".unit-tab").forEach(tab => {
    const isActive = tab.dataset.category === language;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  const options = dropdown.querySelector(".quantity-options");
  const matches = allUnits.filter(unit => unit.category === "quantity" && unit.language === language);
  options.innerHTML = matches.map(unit => `
    <button type="button" class="quantity-option">${escapeHTML(unit.unit_name)}</button>
  `).join("");
  options.querySelectorAll(".quantity-option").forEach((option, index) => {
    option.addEventListener("click", () => {
      const picker = dropdown.parentElement;
      picker.dataset.value = matches[index].unit_name;
      picker.querySelector(".quantity-trigger").textContent = matches[index].unit_name;
      dropdown.classList.add("hidden");
      picker.querySelector(".quantity-trigger").setAttribute("aria-expanded", "false");
    });
  });
}

function closeMeasureDropdowns(except) {
  document.querySelectorAll(".measure-dropdown").forEach(dropdown => {
    if (dropdown !== except) {
      dropdown.classList.add("hidden");
      dropdown.parentElement.querySelector(".measure-trigger").setAttribute("aria-expanded", "false");
    }
  });
}

function renderMeasureOptions(dropdown, language) {
  dropdown.querySelectorAll(".unit-tab").forEach(tab => {
    const isActive = tab.dataset.category === language;
    tab.classList.toggle("active", isActive);
    tab.setAttribute("aria-selected", String(isActive));
  });
  const options = dropdown.querySelector(".measure-options");
  const matches = allUnits.filter(unit => unit.category === language && unit.sub_category === "with");
  options.innerHTML = matches.map(unit => `
    <button type="button" class="measure-option">${escapeHTML(unit.unit_name)}</button>
  `).join("");
  options.querySelectorAll(".measure-option").forEach((option, index) => {
    option.addEventListener("click", () => {
      const picker = dropdown.parentElement;
      picker.dataset.value = matches[index].unit_name;
      picker.querySelector(".measure-trigger").textContent = matches[index].unit_name;
      dropdown.classList.add("hidden");
      picker.querySelector(".measure-trigger").setAttribute("aria-expanded", "false");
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

function openMedicineDropdown(dropdown, searchInput, query = "") {
  closeUnitDropdowns();
  closeQuantityDropdowns();
  closeMeasureDropdowns();
  closeComponentDropdowns();
  closeDurationDropdowns();
  closeInstructionsDropdowns();
  document.querySelectorAll(".medicine-dropdown").forEach(item => {
    if (item !== dropdown) item.classList.add("hidden");
  });
  dropdown.classList.remove("hidden");
  searchInput.value = query;
  const nameInput = dropdown.parentElement.querySelector('[name="medicineName"]');
  renderMedicineOptions(dropdown, query, nameInput);
  searchInput.focus();
}

function renderMedicineOptions(dropdown, query, nameInput) {
  const normalizedQuery = query.trim().toLowerCase();
  const matches = allMedicines
    .filter(medicine => `${medicine.name || ""} ${medicine.category || ""}`.toLowerCase().includes(normalizedQuery))
    .slice(0, 50);

  const options = dropdown.querySelector(".medicine-options");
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
      dropdown.classList.add("hidden");
      nameInput.focus();
    });
  });
}

async function initPrescriptions() {
  try {
    const [patients, prescriptions] = await Promise.all([api("/patients"), api("/prescriptions")]);
    allPrescriptions = prescriptions;
    const select = document.getElementById("patientSelect");
    select.innerHTML = '<option value="">Choose a patient</option>' + patients.map(p => `<option value="${p._id}">${escapeHTML(p.name)} — ${escapeHTML(p.patientNumber)}</option>`).join("");
    renderPrescriptions(prescriptions);
    if (location.hash === "#new") {
      prepareNewPrescription();
      newPanel.classList.remove("hidden");
    }
  } catch (error) { showAlert("alert", error.message); }
  try {
    const [medicinesResponse, unitsResponse, durationsResponse, componentsResponse, instructionsResponse] = await Promise.all([
      fetch("/data/medicines.json"),
      fetch("/data/units.json"),
      fetch("/data/duration.json"),
      fetch("/data/component.json"),
      fetch("/data/instructions.json")
    ]);
    if (!medicinesResponse.ok) throw new Error("Could not load medicines.");
    if (!unitsResponse.ok) throw new Error("Could not load dosage units.");
    if (!durationsResponse.ok) throw new Error("Could not load duration options.");
    if (!componentsResponse.ok) throw new Error("Could not load dosage components.");
    if (!instructionsResponse.ok) throw new Error("Could not load instruction options.");
    [allMedicines, allUnits, allDurations, allComponents, allInstructions] = await Promise.all([
      medicinesResponse.json(), unitsResponse.json(), durationsResponse.json(), componentsResponse.json(), instructionsResponse.json()
    ]);
    catalogsLoaded = true;
  } catch (error) { showAlert("alert", error.message); }
  updatePrescriptionItemsEmpty();
}
function renderPrescriptions(items) {
  const host = document.getElementById("prescriptionList");
  host.innerHTML = items.length ? items.map(p => `
    <article class="prescription-card">
      <div class="prescription-row">
        <div class="prescription-summary">
          <strong>${escapeHTML(p.patient?.name || "Patient")}</strong>
          <small>${formatDate(p.visitDate)} · ${escapeHTML(p.diagnosis || "Visit recorded")}</small>
          <div class="prescription-tags">${(p.medicines || []).map(m => `<span class="tag">${escapeHTML(m.name)}</span>`).join("")}</div>
        </div>
        <span class="person-meta">${(p.medicines || []).length} item(s)</span>
        <div class="prescription-actions">
          <a class="prescription-action" href="/prescription-view.html?id=${encodeURIComponent(p._id)}">View prescription</a>
          <button type="button" class="prescription-action" data-edit-prescription="${escapeHTML(p._id)}">Edit</button>
          <button type="button" class="prescription-action danger" data-delete-prescription="${escapeHTML(p._id)}">Delete</button>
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
  const parsed = { amount: "", quantity: "", unit: "", measure: "", component: "", raw: "" };

  const component = allComponents
    .slice()
    .sort((a, b) => b.component.length - a.component.length)
    .find(item => remainder.toLowerCase().endsWith(`with ${item.component}`.toLowerCase()));
  if (component) {
    remainder = stripDosageSuffix(remainder, `with ${component.component}`);
    parsed.component = component.component;
  }

  const measure = allUnits
    .filter(unit => unit.sub_category === "with")
    .slice()
    .sort((a, b) => b.unit_name.length - a.unit_name.length)
    .find(unit => remainder.toLowerCase().endsWith(`1 ${unit.unit_name}`.toLowerCase()));
  if (measure) {
    remainder = stripDosageSuffix(remainder, `1 ${measure.unit_name}`);
    parsed.measure = measure.unit_name;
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
    parsed.raw = original;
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
  form.elements.advice.value = prescription.advice || "";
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
    row.querySelector(".quantity-picker").dataset.value = parsedDosage.quantity;
    row.querySelector(".quantity-trigger").textContent = parsedDosage.quantity;
  }
  if (parsedDosage.unit) row.querySelector(".unit-trigger").textContent = parsedDosage.unit;
  if (parsedDosage.measure) {
    row.querySelector(".measure-picker").dataset.value = parsedDosage.measure;
    row.querySelector(".measure-trigger").textContent = parsedDosage.measure;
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
  if (!deleteButton || !window.confirm("Delete this prescription? This action cannot be undone.")) return;
  deleteButton.disabled = true;
  try {
    await api(`/prescriptions/${encodeURIComponent(deleteButton.dataset.deletePrescription)}`, { method: "DELETE" });
    showAlert("alert", "Prescription deleted successfully.", "success");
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
  const data = Object.fromEntries(new FormData(form));
  data.medicines = medicines;
  const isEditing = Boolean(editingPrescriptionId);
  button.disabled = true;
  button.textContent = isEditing ? "Updating…" : "Saving…";
  try {
    const path = isEditing ? `/prescriptions/${encodeURIComponent(editingPrescriptionId)}` : "/prescriptions";
    await api(path, { method: isEditing ? "PUT" : "POST", body: JSON.stringify(data) });
    editingPrescriptionId = null;
    medicineRowNumber = 0;
    compositionRowNumber = 0;
    compositionIngredientNumber = 0;
    form.reset();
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
      duration,
      instructions
    };
  }
  return {
    kind: "medicine",
    name: row.querySelector('[name="medicineName"]').value,
    dosage: [
      row.querySelector('[name="dosageQuantity"]').value,
      row.querySelector(".quantity-picker").dataset.value,
      row.querySelector(".unit-trigger").textContent === "Unit" ? "" : row.querySelector(".unit-trigger").textContent,
      row.querySelector(".measure-picker").dataset.value
        ? `1 ${row.querySelector(".measure-picker").dataset.value}`
        : "",
      row.querySelector(".component-picker").dataset.value
        ? `with ${row.querySelector(".component-picker").dataset.value}`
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
  if (!event.target.closest(".quantity-picker")) closeQuantityDropdowns();
  if (!event.target.closest(".measure-picker")) closeMeasureDropdowns();
  if (!event.target.closest(".component-picker")) closeComponentDropdowns();
  if (!event.target.closest(".duration-picker")) closeDurationDropdowns();
  if (!event.target.closest(".instructions-picker")) closeInstructionsDropdowns();
});
