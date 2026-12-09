const billForm = document.getElementById("billForm");
const billPanel = document.getElementById("billPanel");
const billItemsHost = document.getElementById("billItems");
const prescriptionItemsHost = document.getElementById("prescriptionItems");
const includeInVisitInput = document.getElementById("includeInVisit");
const addPrescriptionInput = document.getElementById("addPrescription");
let allBills = [];
let allMedicines = [];
let allUnits = [];
let editingBillId = null;

document.getElementById("showNewBill").addEventListener("click", openNewBill);
document.getElementById("closeBillForm").addEventListener("click", closeBillForm);
document.getElementById("addBillItem").addEventListener("click", () => addBillItemRow());
document.getElementById("addBillComposition").addEventListener("click", () => addBillCompositionRow());
document.getElementById("addPrescriptionItem").addEventListener("click", () => addPrescriptionItemRow());
includeInVisitInput.addEventListener("change", updateBillOptions);
addPrescriptionInput.addEventListener("change", updateBillOptions);

billItemsHost.addEventListener("click", event => {
  const removeButton = event.target.closest("[data-remove-bill-item]");
  if (removeButton) removeButton.closest(".bill-line-row").remove();
});
prescriptionItemsHost.addEventListener("click", event => {
  const removeButton = event.target.closest("[data-remove-prescription-item]");
  if (removeButton) removeButton.closest(".bill-line-row").remove();
});
document.getElementById("billList").addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit-bill]");
  if (editButton) {
    const bill = allBills.find(item => item._id === editButton.dataset.editBill);
    if (bill) openBillEditor(bill);
    return;
  }

  const deleteButton = event.target.closest("[data-delete-bill]");
  if (!deleteButton) return;
  const isStandalone = deleteButton.dataset.standalone === "true";
  const confirmation = isStandalone
    ? "Delete this standalone bill? Its number will be available for reuse."
    : "Delete this bill but keep the associated visit and prescription? Its number will be available for reuse.";
  if (!window.confirm(confirmation)) return;

  deleteButton.disabled = true;
  try {
    await api(`/bills/${encodeURIComponent(deleteButton.dataset.deleteBill)}`, { method: "DELETE" });
    await loadBills();
    showAlert("billAlert", "Bill deleted successfully.", "success");
  } catch (error) {
    showAlert("billAlert", error.message);
    deleteButton.disabled = false;
  }
});

billForm.addEventListener("submit", saveBill);

if (requireLogin()) initializeBills();

async function initializeBills() {
  try {
    const [patients, bills] = await Promise.all([api("/patients"), api("/bills")]);
    await Promise.all([loadBillMedicineCatalogue(), loadBillUnitCatalogue()]);
    const patientSelect = document.getElementById("billPatientSelect");
    patients.forEach(patient => {
      const option = document.createElement("option");
      option.value = patient._id;
      option.textContent = `${patient.name} · ${patient.patientNumber}`;
      patientSelect.appendChild(option);
    });
    allBills = bills;
    renderBills();
    const editId = new URLSearchParams(location.search).get("editId");
    const requestedBill = allBills.find(bill => bill._id === editId);
    if (requestedBill) openBillEditor(requestedBill);
  } catch (error) {
    document.getElementById("billList").innerHTML = '<p class="muted">Could not load bills or patients.</p>';
    showAlert("billAlert", error.message);
  }
}


async function loadBillMedicineCatalogue() {
  const response = await fetch("/data/medicines.json");
  if (!response.ok) throw new Error("Could not load the medicine catalogue.");
  const medicines = await response.json();
  if (!Array.isArray(medicines)) throw new Error("The medicine catalogue has an invalid format.");
  allMedicines = medicines.filter(item => item && typeof item.name === "string" && item.name.trim());
}

async function loadBillUnitCatalogue() {
  const response = await fetch("/data/units.json");
  if (!response.ok) throw new Error("Could not load the unit options.");
  const units = await response.json();
  if (!Array.isArray(units)) throw new Error("The unit options have an invalid format.");
  allUnits = units.filter(unit =>
    unit && typeof unit.unit_name === "string" &&
    ["hindi", "english", "marathi"].includes(unit.category) &&
    unit.sub_category !== "with"
  );
}

function openNewBill() {
  resetBillForm();
  editingBillId = null;
  billPanel.classList.remove("hidden");
  document.getElementById("billFormTitle").textContent = "Create bill";
  document.getElementById("billFormDescription").textContent = "Record a bill on its own or include it with a visit.";
  document.getElementById("saveBillButton").textContent = "Save bill";
  document.getElementById("billLinkOptions").hidden = false;
  document.getElementById("billRecordTypeNote").classList.add("hidden");
  configureReceptionistBillForm();
  addBillItemRow();
  billPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function configureReceptionistBillForm() {
  const isReceptionist = localStorage.getItem("as_role") === "receptionist";
  document.querySelectorAll(".bill-diagnosis-field, .bill-diagnosis-fee-field, #billLinkOptions")
    .forEach(field => field.hidden = isReceptionist);
  document.getElementById("billPrescriptionFields").hidden = true;
  if (isReceptionist) {
    includeInVisitInput.checked = false;
    addPrescriptionInput.checked = false;
    billForm.elements.diagnosis.value = "";
    billForm.elements.diagnosisFee.value = "0";
  }
}

function openBillEditor(bill) {
  resetBillForm();
  editingBillId = bill._id;
  billPanel.classList.remove("hidden");
  document.getElementById("billFormTitle").textContent = "Edit bill";
  document.getElementById("billFormDescription").textContent = `Update bill ${bill.bill.billNumber}.`;
  document.getElementById("saveBillButton").textContent = "Save changes";
  document.getElementById("billPatientSelect").value = bill.patient?._id || "";
  document.getElementById("billPatientSelect").disabled = true;
  document.getElementById("billVisitDate").value = new Date(bill.visitDate).toISOString().slice(0, 10);
  billForm.elements.diagnosis.value = bill.bill.diagnosis || "";
  billForm.elements.diagnosisFee.value = bill.bill.diagnosisFee;
  document.getElementById("billLinkOptions").hidden = true;
  const typeNote = document.getElementById("billRecordTypeNote");
  typeNote.textContent = bill.recordType === "bill"
    ? "This is a standalone bill and will remain outside the prescription record."
    : bill.medicines?.length
      ? "This bill is attached to a visit with a prescription. Edit the prescription in the Prescriptions tab."
      : "This bill is attached to a visit without a prescription.";
  typeNote.classList.remove("hidden");
  (bill.bill.medicineItems || []).forEach(item => item.kind === "composition" ? addBillCompositionRow(item) : addBillItemRow(item));
  if (!bill.bill.medicineItems?.length) addBillItemRow();
  updateBillOptions();
  billPanel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeBillForm() {
  billPanel.classList.add("hidden");
  resetBillForm();
}

function resetBillForm() {
  billForm.reset();
  editingBillId = null;
  document.getElementById("billPatientSelect").disabled = false;
  document.getElementById("billVisitDate").value = localDateString();
  billItemsHost.replaceChildren();
  prescriptionItemsHost.replaceChildren();
  includeInVisitInput.checked = false;
  addPrescriptionInput.checked = false;
  document.getElementById("billLinkOptions").hidden = false;
  document.getElementById("billRecordTypeNote").classList.add("hidden");
  updateBillOptions();
}

function updateBillOptions() {
  const included = localStorage.getItem("as_role") !== "receptionist" && includeInVisitInput.checked;
  const addPrescriptionOption = document.getElementById("addPrescriptionOption");
  addPrescriptionOption.hidden = !included || Boolean(editingBillId);
  document.getElementById("billPrescriptionFields").hidden =
    !included || !addPrescriptionInput.checked || Boolean(editingBillId);
  document.getElementById("billItemsStep").textContent = included ? "03" : "02";
}

function addBillItemRow(item = {}) {
  const row = document.createElement("div");
  row.className = "bill-line-row";
  row.dataset.billItemKind = "medicine";
  const parsedDetails = parseBillItemDetails(item.details || "");
  row.innerHTML = `
    <label>Item
      <div class="medicine-picker bill-medicine-picker">
        <input data-bill-name maxlength="150" autocomplete="off" value="${escapeHTML(item.name || "")}" placeholder="Search medicines or enter a service">
        <div class="medicine-dropdown hidden">
          <input class="medicine-search" type="search" placeholder="Search medicine name or category" aria-label="Search medicines">
          <div class="medicine-options"></div>
        </div>
      </div>
    </label>
    <label>Details
      <div class="bill-details-picker">
        <input data-bill-details maxlength="2000" value="${escapeHTML(parsedDetails.details)}" placeholder="Optional details">
        <div class="bill-unit-picker">
          <button type="button" class="unit-trigger" data-bill-unit-trigger aria-label="Choose details unit" aria-haspopup="true" aria-expanded="false">${escapeHTML(parsedDetails.unit || "Unit")}</button>
          <div class="unit-dropdown hidden">
            <div class="unit-tabs" role="tablist" aria-label="Unit language">
              <button type="button" class="unit-tab active" role="tab" aria-selected="true" data-category="hindi">Hindi</button>
              <button type="button" class="unit-tab" role="tab" aria-selected="false" data-category="english">English</button>
              <button type="button" class="unit-tab" role="tab" aria-selected="false" data-category="marathi">Marathi</button>
            </div>
            <div class="unit-options"></div>
          </div>
        </div>
      </div>
    </label>
    <label>Amount (INR)<input data-bill-price type="number" min="0" max="1000000000" step="0.01" value="${escapeHTML(item.price ?? "")}" placeholder="0.00"></label>
    <button class="prescription-action danger" type="button" data-remove-bill-item aria-label="Remove bill item">Remove</button>
  `;
  billItemsHost.appendChild(row);
  initializeBillMedicinePicker(row);
  initializeBillUnitPicker(row);
}


function addBillCompositionRow(item = {}) {
  const row = document.createElement("section");
  row.className = "prescription-item-card composition-row bill-composition-row";
  row.dataset.billItemKind = "composition";
  row.innerHTML = `
    <div class="composition-row-header">
      <div><strong>Composition</strong><small>Combine two or more medicines or herbs.</small></div>
      <button type="button" class="remove-med" aria-label="Remove composition">×</button>
    </div>
    <label class="composition-name-field">Composition name *
      <input data-composition-name required maxlength="150" placeholder="e.g. Herbal blend" value="${escapeHTML(item.name || "")}">
    </label>
    <div class="composition-ingredients-section">
      <div class="composition-ingredients-heading">
        <div><strong>Ingredients</strong><small>Add at least two and specify each quantity and unit.</small></div>
        <button type="button" class="btn secondary small-btn add-composition-ingredient">＋ Add ingredient</button>
      </div>
      <div class="composition-ingredient-list"></div>
    </div>
    <div class="composition-field">Amount (INR) *
      <input data-bill-price type="number" min="0" max="1000000000" step="0.01" required value="${escapeHTML(item.price ?? "")}" placeholder="0.00">
    </div>
  `;
  billItemsHost.appendChild(row);
  row.querySelector(".remove-med").addEventListener("click", () => row.remove());
  row.querySelector(".add-composition-ingredient").addEventListener("click", () => addBillCompositionIngredient(row));
  const ingredients = Array.isArray(item.ingredients) ? item.ingredients : [];
  if (ingredients.length) ingredients.forEach(ingredient => addBillCompositionIngredient(row, ingredient));
  else { addBillCompositionIngredient(row); addBillCompositionIngredient(row); }
}

function addBillCompositionIngredient(compositionRow, item = {}) {
  const ingredient = document.createElement("div");
  ingredient.className = "composition-ingredient-row";
  ingredient.innerHTML = `
    <div class="composition-field">
      <label>Medicine or herb *
        <div class="medicine-picker bill-medicine-picker">
          <input data-bill-name data-ingredient-name required maxlength="150" placeholder="Search or enter an ingredient" autocomplete="off" value="${escapeHTML(item.name || "")}">
          <div class="medicine-dropdown hidden">
            <input class="medicine-search" type="search" placeholder="Search medicines…" aria-label="Search composition ingredients">
            <div class="medicine-options"></div>
          </div>
        </div>
      </label>
    </div>
    <div class="composition-field">
      <label>Quantity *
        <input data-ingredient-quantity required maxlength="40" placeholder="e.g. 5" value="${escapeHTML(item.quantity || "")}">
      </label>
    </div>
    <div class="composition-field">
      <span class="composition-field-label">Unit *</span>
      <div class="bill-unit-picker ingredient-unit-picker">
        <button type="button" class="unit-trigger" data-bill-unit-trigger aria-haspopup="true" aria-expanded="false">${escapeHTML(item.unit || "Unit")}</button>
        <div class="unit-dropdown hidden">
          <div class="unit-tabs" role="tablist" aria-label="Ingredient unit language">
            <button type="button" class="unit-tab active" role="tab" aria-selected="true" data-category="hindi">Hindi</button>
            <button type="button" class="unit-tab" role="tab" aria-selected="false" data-category="english">English</button>
            <button type="button" class="unit-tab" role="tab" aria-selected="false" data-category="marathi">Marathi</button>
          </div>
          <div class="unit-options"></div>
        </div>
      </div>
    </div>
    <button type="button" class="remove-composition-ingredient" aria-label="Remove ingredient">×</button>
  `;
  initializeBillMedicinePicker(ingredient);
  initializeBillUnitPicker(ingredient);
  ingredient.querySelector(".remove-composition-ingredient").addEventListener("click", () => {
    ingredient.remove();
    updateBillCompositionIngredientControls(compositionRow);
  });
  compositionRow.querySelector(".composition-ingredient-list").appendChild(ingredient);
  updateBillCompositionIngredientControls(compositionRow);
}

function updateBillCompositionIngredientControls(compositionRow) {
  const ingredients = [...compositionRow.querySelectorAll(".composition-ingredient-row")];
  ingredients.forEach(ingredient => ingredient.querySelector(".remove-composition-ingredient").classList.toggle("hidden", ingredients.length <= 2));
}

function parseBillItemDetails(value) {
  const details = String(value || "");
  const match = details.match(/^(.*) \\(([^()]*)\\)$/);
  if (match && allUnits.some(unit => unit.unit_name === match[2])) {
    return { details: match[1], unit: match[2] };
  }
  if (allUnits.some(unit => unit.unit_name === details)) return { details: "", unit: details };
  return { details, unit: "" };
}

function initializeBillUnitPicker(row) {
  const picker = row.querySelector(".bill-unit-picker");
  const trigger = picker.querySelector(".unit-trigger");
  const dropdown = picker.querySelector(".unit-dropdown");
  trigger.addEventListener("click", () => {
    const isOpen = !dropdown.classList.contains("hidden");
    closeBillUnitDropdowns(dropdown);
    dropdown.classList.toggle("hidden", isOpen);
    trigger.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) renderBillUnitOptions(dropdown, "hindi");
  });
  picker.querySelectorAll(".unit-tab").forEach(tab => {
    tab.addEventListener("click", () => renderBillUnitOptions(dropdown, tab.dataset.category));
  });
}

function closeBillUnitDropdowns(except) {
  document.querySelectorAll(".bill-unit-picker .unit-dropdown").forEach(dropdown => {
    if (dropdown !== except) {
      dropdown.classList.add("hidden");
      dropdown.parentElement.querySelector(".unit-trigger").setAttribute("aria-expanded", "false");
    }
  });
}

function renderBillUnitOptions(dropdown, category) {
  dropdown.querySelectorAll(".unit-tab").forEach(tab => {
    const active = tab.dataset.category === category;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  const options = dropdown.querySelector(".unit-options");
  const matches = allUnits.filter(unit => unit.category === category);
  options.replaceChildren();
  matches.forEach(unit => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "unit-option";
    option.textContent = unit.unit_name;
    option.addEventListener("click", () => {
      const picker = dropdown.parentElement;
      picker.querySelector(".unit-trigger").textContent = unit.unit_name;
      dropdown.classList.add("hidden");
      picker.querySelector(".unit-trigger").setAttribute("aria-expanded", "false");
    });
    options.appendChild(option);
  });
}

function initializeBillMedicinePicker(row) {
  const picker = row.querySelector(".bill-medicine-picker");
  const field = picker.querySelector("[data-bill-name]");
  const dropdown = picker.querySelector(".medicine-dropdown");
  const search = picker.querySelector(".medicine-search");
  const options = picker.querySelector(".medicine-options");

  field.addEventListener("focus", () => openBillMedicineDropdown(picker));
  field.addEventListener("click", () => openBillMedicineDropdown(picker));
  field.addEventListener("input", () => {
    openBillMedicineDropdown(picker);
    search.value = field.value;
    renderBillMedicineOptions(picker);
  });
  search.addEventListener("input", () => renderBillMedicineOptions(picker));
  options.addEventListener("click", event => {
    const option = event.target.closest(".medicine-option");
    if (!option) return;
    field.value = option.dataset.medicineName;
    dropdown.classList.add("hidden");
    field.dispatchEvent(new Event("change", { bubbles: true }));
  });
}

function openBillMedicineDropdown(picker) {
  const dropdown = picker.querySelector(".medicine-dropdown");
  const search = picker.querySelector(".medicine-search");
  dropdown.classList.remove("hidden");
  search.value = picker.querySelector("[data-bill-name]").value;
  renderBillMedicineOptions(picker);
}

function renderBillMedicineOptions(picker) {
  const search = picker.querySelector(".medicine-search");
  const options = picker.querySelector(".medicine-options");
  const query = search.value.trim().toLowerCase();
  const matches = allMedicines.filter(medicine =>
    medicine.name.toLowerCase().includes(query) ||
    String(medicine.category || "").toLowerCase().includes(query)
  ).slice(0, 50);

  options.replaceChildren();
  if (!matches.length) {
    const empty = document.createElement("p");
    empty.className = "medicine-empty";
    empty.textContent = "No matching medicines. You can still enter a service name.";
    options.appendChild(empty);
    return;
  }
  matches.forEach(medicine => {
    const option = document.createElement("button");
    option.type = "button";
    option.className = "medicine-option";
    option.dataset.medicineName = medicine.name;
    option.textContent = medicine.category ? `${medicine.name} · ${medicine.category}` : medicine.name;
    options.appendChild(option);
  });
}

function addPrescriptionItemRow(item = {}) {
  const row = document.createElement("div");
  row.className = "bill-line-row prescription-line-row";
  row.innerHTML = `
    <label>Medicine<input data-prescription-name maxlength="150" value="${escapeHTML(item.name || "")}" placeholder="Medicine name"></label>
    <label>Dosage<input data-prescription-dosage maxlength="100" value="${escapeHTML(item.dosage || "")}" placeholder="Dosage"></label>
    <label>Duration<input data-prescription-duration maxlength="100" value="${escapeHTML(item.duration || "")}" placeholder="Duration"></label>
    <label>Instructions<input data-prescription-instructions maxlength="300" value="${escapeHTML(item.instructions || "")}" placeholder="Optional"></label>
    <button class="prescription-action danger" type="button" data-remove-prescription-item aria-label="Remove prescription item">Remove</button>
  `;
  prescriptionItemsHost.appendChild(row);
}

function readBillItems() {
  const items = [];
  for (const row of billItemsHost.querySelectorAll(".bill-line-row, .bill-composition-row")) {
    const rawPrice = row.querySelector("[data-bill-price]").value;
    const price = Number(rawPrice);
    if (row.dataset.billItemKind === "composition") {
      const name = row.querySelector("[data-composition-name]").value.trim();
      const ingredientRows = [...row.querySelectorAll(".composition-ingredient-row")];
      const ingredients = ingredientRows.map(ingredient => ({
        name: ingredient.querySelector("[data-ingredient-name]").value.trim(),
        quantity: ingredient.querySelector("[data-ingredient-quantity]").value.trim(),
        unit: ingredient.querySelector("[data-bill-unit-trigger]").textContent.trim()
      }));
      if (!name || !rawPrice || !Number.isFinite(price) || price < 0 ||
          ingredients.length < 2 ||
          ingredients.some(ingredient => !ingredient.name || !ingredient.quantity || !ingredient.unit || ingredient.unit === "Unit")) {
        return { error: "Complete the composition name, at least two ingredients, their quantities and units, and its amount." };
      }
      items.push({
        kind: "composition", name, ingredients, price
      });
      continue;
    }

    const name = row.querySelector("[data-bill-name]").value.trim();
    const detailsText = row.querySelector("[data-bill-details]").value.trim();
    const unit = row.querySelector("[data-bill-unit-trigger]").textContent.trim();
    const details = unit && unit !== "Unit" ? (detailsText ? `${detailsText} (${unit})` : unit) : detailsText;
    if (!name && !details && !rawPrice) continue;
    if (!name || !rawPrice || !Number.isFinite(price) || price < 0) {
      return { error: "Complete each bill item with a name and amount." };
    }
    items.push({ kind: "medicine", name, details, price });
  }
  return { items };
}

function readPrescriptionItems() {
  const items = [];
  for (const row of prescriptionItemsHost.querySelectorAll(".bill-line-row")) {
    const name = row.querySelector("[data-prescription-name]").value.trim();
    const dosage = row.querySelector("[data-prescription-dosage]").value.trim();
    const duration = row.querySelector("[data-prescription-duration]").value.trim();
    const instructions = row.querySelector("[data-prescription-instructions]").value.trim();
    if (!name && !dosage && !duration && !instructions) continue;
    if (!name) return { error: "Enter a medicine name for each prescription item." };
    items.push({ name, dosage, duration, instructions });
  }
  if (!items.length) return { error: "Add at least one medicine or turn off the prescription option." };
  return { items };
}

async function saveBill(event) {
  event.preventDefault();
  if (!billForm.reportValidity()) return;
  const isEditing = Boolean(editingBillId);

  const billItems = readBillItems();
  if (billItems.error) {
    showAlert("billAlert", billItems.error);
    return;
  }
  const isReceptionist = localStorage.getItem("as_role") === "receptionist";
  const diagnosisFee = isReceptionist ? 0 : Number(billForm.elements.diagnosisFee.value);
  if (!billItems.items.length && diagnosisFee === 0) {
    showAlert("billAlert", "Add at least one bill item or a fee.");
    return;
  }

  const payload = {
    visitDate: billForm.elements.visitDate.value,
    diagnosis: isReceptionist ? "" : billForm.elements.diagnosis.value.trim(),
    diagnosisFee,
    medicineItems: billItems.items
  };
  if (!editingBillId) {
    payload.patientId = billForm.elements.patientId.value;
    payload.includeInVisit = !isReceptionist && includeInVisitInput.checked;
    payload.addPrescription = !isReceptionist && includeInVisitInput.checked && addPrescriptionInput.checked;
    payload.complaints = billForm.elements.complaints.value.trim();
    payload.advice = billForm.elements.advice.value.trim();
    if (payload.addPrescription) {
      const prescriptionItems = readPrescriptionItems();
      if (prescriptionItems.error) {
        showAlert("billAlert", prescriptionItems.error);
        return;
      }
      payload.medicines = prescriptionItems.items;
    }
  }

  const saveButton = document.getElementById("saveBillButton");
  saveButton.disabled = true;
  try {
    if (editingBillId) {
      await api(`/bills/${encodeURIComponent(editingBillId)}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });
    } else {
      await api("/bills", { method: "POST", body: JSON.stringify(payload) });
    }
    closeBillForm();
    await loadBills();
    showAlert("billAlert", isEditing ? "Bill updated successfully." : "Bill created successfully.", "success");
  } catch (error) {
    showAlert("billAlert", error.message);
  } finally {
    saveButton.disabled = false;
  }
}

async function loadBills() {
  allBills = await api("/bills");
  renderBills();
}

function renderBills() {
  const host = document.getElementById("billList");
  host.innerHTML = allBills.length ? allBills.map(record => {
    const bill = record.bill;
    const total = bill.diagnosisFee + (bill.medicineItems || []).reduce((sum, item) => sum + item.price, 0);
    const standalone = record.recordType === "bill";
    return `
      <article class="bill-list-card">
        <div class="bill-list-copy">
          <div class="bill-list-heading"><strong>${escapeHTML(bill.billNumber)}</strong><span class="bill-list-type${standalone ? " standalone" : ""}">${standalone ? "Standalone" : "Visit bill"}</span></div>
          <small>${escapeHTML(record.patient?.name || "Patient")} · ${escapeHTML(record.patient?.patientNumber || "")}</small>
          <small>${escapeHTML(formatDate(record.visitDate))}${bill.diagnosis ? ` · ${escapeHTML(bill.diagnosis)}` : ""}</small>
        </div>
        <strong class="bill-list-total">${formatBillCurrency(total)}</strong>
        <div class="prescription-actions bill-list-actions">
          <a class="prescription-action" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(record._id)}`, "/bills.html")}">Print / View</a>
          ${localStorage.getItem("as_role") === "receptionist" ? "" : `<button type="button" class="prescription-action" data-edit-bill="${escapeHTML(record._id)}">Edit</button><button type="button" class="prescription-action danger" data-delete-bill="${escapeHTML(record._id)}" data-standalone="${standalone}">Delete</button>`}
        </div>
      </article>
    `;
  }).join("") : '<div class="patient-empty-bills"><strong>No bills recorded yet</strong><p class="muted">Create a bill to see it here.</p></div>';
}


document.addEventListener("mousedown", event => {
  if (!event.target.closest(".bill-unit-picker")) closeBillUnitDropdowns();
  if (!event.target.closest(".bill-medicine-picker")) {
    document.querySelectorAll(".bill-medicine-picker .medicine-dropdown")
      .forEach(dropdown => dropdown.classList.add("hidden"));
  }
});

function formatBillCurrency(amount) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2
  }).format(amount);
}

function localDateString(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0")
  ].join("-");
}
