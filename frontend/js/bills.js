const billForm = document.getElementById("billForm");
const billPanel = document.getElementById("billPanel");
const billItemsHost = document.getElementById("billItems");
const prescriptionItemsHost = document.getElementById("prescriptionItems");
const includeInVisitInput = document.getElementById("includeInVisit");
const addPrescriptionInput = document.getElementById("addPrescription");
let allBills = [];
let editingBillId = null;
let medicineCatalogue = [];

document.getElementById("showNewBill").addEventListener("click", openNewBill);
document.getElementById("closeBillForm").addEventListener("click", closeBillForm);
document.getElementById("addBillItem").addEventListener("click", () => addBillItemRow());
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
  await loadBillMedicineCatalogue();
  const receptionist = localStorage.getItem("as_role") === "receptionist";
  if (receptionist) {
    document.getElementById("billLinkOptions").hidden = true;
    document.getElementById("billPrescriptionFields").hidden = true;
    billForm.elements.diagnosisFee.value = "0";
    billForm.elements.diagnosisFee.disabled = true;
    billForm.elements.diagnosisFee.closest("label").hidden = true;
    billForm.elements.diagnosis.placeholder = "Optional note for this medicine bill";
    document.getElementById("billFormDescription").textContent = "Create a standalone medicine bill without a consultation or prescription.";
  }
  try {
    const [patients, bills] = await Promise.all([api("/patients"), api("/bills")]);
    const patientSelect = document.getElementById("billPatientSelect");
    patients.forEach(patient => {
      const option = document.createElement("option");
      option.value = patient._id;
      option.textContent = localStorage.getItem("as_role") === "receptionist" ? patient.name : `${patient.name} · ${patient.patientNumber}`;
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

function openNewBill() {
  resetBillForm();
  editingBillId = null;
  billPanel.classList.remove("hidden");
  document.getElementById("billFormTitle").textContent = "Create bill";
  document.getElementById("billFormDescription").textContent = "Record a bill on its own or include it with a visit.";
  document.getElementById("saveBillButton").textContent = "Save bill";
  const receptionist = localStorage.getItem("as_role") === "receptionist";
  document.getElementById("billLinkOptions").hidden = receptionist;
  document.getElementById("billPrescriptionFields").hidden = receptionist;
  document.getElementById("billFormDescription").textContent = receptionist
    ? "Create a standalone bill without a consultation or prescription."
    : "Record a bill on its own or include it with a visit.";
  document.getElementById("billRecordTypeNote").classList.add("hidden");
  addBillItemRow();
  billPanel.scrollIntoView({ behavior: "smooth", block: "start" });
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
  (bill.bill.medicineItems || []).forEach(item => addBillItemRow(item));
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
  const included = includeInVisitInput.checked;
  const addPrescriptionOption = document.getElementById("addPrescriptionOption");
  addPrescriptionOption.hidden = !included || Boolean(editingBillId);
  document.getElementById("billPrescriptionFields").hidden =
    !included || !addPrescriptionInput.checked || Boolean(editingBillId);
  document.getElementById("billItemsStep").textContent = included ? "03" : "02";
}

function addBillItemRow(item = {}) {
  const row = document.createElement("div");
  row.className = "bill-line-row";
  row.innerHTML = `
    <label>${localStorage.getItem("as_role") === "receptionist" ? "Medicine" : "Item"}<input data-bill-name list="billMedicineCatalogue" maxlength="150" value="${escapeHTML(item.name || "")}" placeholder="${localStorage.getItem("as_role") === "receptionist" ? "Search medicines…" : "Medicine or service"}" autocomplete="off"></label>
    <label>Details<input data-bill-details maxlength="2000" value="${escapeHTML(item.details || "")}" placeholder="Optional details"></label>
    <label>Amount (INR)<input data-bill-price type="number" min="0" max="1000000000" step="0.01" value="${escapeHTML(item.price ?? "")}" placeholder="0.00"></label>
    <button class="prescription-action danger" type="button" data-remove-bill-item aria-label="Remove bill item">Remove</button>
  `;
  billItemsHost.appendChild(row);
  const nameInput = row.querySelector("[data-bill-name]");
  nameInput.addEventListener("change", () => {
    const selected = medicineCatalogue.find(medicine =>
      medicine.name.toLocaleLowerCase() === nameInput.value.trim().toLocaleLowerCase()
    );
    if (!selected) return;
    nameInput.value = selected.name;
    const detailsInput = row.querySelector("[data-bill-details]");
    const priceInput = row.querySelector("[data-bill-price]");
    if (!detailsInput.value && selected.unit) detailsInput.value = selected.unit;
    if (!priceInput.value && Number.isFinite(Number(selected.price))) {
      priceInput.value = Number(selected.price).toFixed(2);
    }
  });
}

async function loadBillMedicineCatalogue() {
  const list = document.createElement("datalist");
  list.id = "billMedicineCatalogue";
  document.body.appendChild(list);
  try {
    const response = await fetch("/data/medicines.json");
    if (!response.ok) throw new Error("Medicine catalogue is unavailable.");
    const medicines = await response.json();
    if (!Array.isArray(medicines)) throw new Error("Medicine catalogue has an invalid format.");
    medicineCatalogue = medicines.filter(medicine =>
      medicine && typeof medicine.name === "string" && medicine.name.trim()
    );
    list.replaceChildren();
    medicineCatalogue.forEach(medicine => {
      const option = document.createElement("option");
      option.value = medicine.name;
      option.label = [medicine.category, medicine.unit].filter(Boolean).join(" · ");
      list.appendChild(option);
    });
  } catch (error) {
    medicineCatalogue = [];
    showAlert("billAlert", "The shared medicine list could not be loaded. You can still enter bill items manually.");
  }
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
  for (const row of billItemsHost.querySelectorAll(".bill-line-row")) {
    const name = row.querySelector("[data-bill-name]").value.trim();
    const details = row.querySelector("[data-bill-details]").value.trim();
    const rawPrice = row.querySelector("[data-bill-price]").value;
    if (!name && !details && !rawPrice) continue;
    const price = Number(rawPrice);
    if (!name || !rawPrice || !Number.isFinite(price) || price < 0) {
      return { error: "Complete each bill item with a name and amount." };
    }
    items.push({ name, details, price });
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
  const diagnosisFee = Number(billForm.elements.diagnosisFee.value);
  if (!billItems.items.length && diagnosisFee === 0) {
    showAlert("billAlert", "Add at least one bill item or a fee.");
    return;
  }

  const payload = {
    visitDate: billForm.elements.visitDate.value,
    diagnosis: billForm.elements.diagnosis.value.trim(),
    diagnosisFee,
    medicineItems: billItems.items
  };
  if (!editingBillId) {
    payload.patientId = billForm.elements.patientId.value;
    const receptionist = localStorage.getItem("as_role") === "receptionist";
    payload.includeInVisit = receptionist ? false : includeInVisitInput.checked;
    payload.addPrescription = receptionist ? false : includeInVisitInput.checked && addPrescriptionInput.checked;
    payload.complaints = receptionist ? "" : billForm.elements.complaints.value.trim();
    payload.advice = receptionist ? "" : billForm.elements.advice.value.trim();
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
          ${localStorage.getItem("as_role") === "receptionist" ? "" : `<a class="prescription-action" href="${withReturnTo(`/prescription-bill.html?id=${encodeURIComponent(record._id)}`, "/bills.html")}">View</a>
          <button type="button" class="prescription-action" data-edit-bill="${escapeHTML(record._id)}">Edit</button>
          <button type="button" class="prescription-action danger" data-delete-bill="${escapeHTML(record._id)}" data-standalone="${standalone}">Delete</button>`}
        </div>
      </article>
    `;
  }).join("") : '<div class="patient-empty-bills"><strong>No bills recorded yet</strong><p class="muted">Create a bill to see it here.</p></div>';
}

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
