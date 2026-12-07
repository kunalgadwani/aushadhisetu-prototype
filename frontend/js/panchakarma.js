if (requireLogin()) initializeTherapyPricing();

const therapyList = document.getElementById("therapyList");
const therapyAlert = document.getElementById("therapyAlert");
const saveTherapyPricesButton = document.getElementById("saveTherapyPrices");
const saveTherapyPricesBottom = document.getElementById("saveTherapyPricesBottom");
const therapySaveStatus = document.getElementById("therapySaveStatus");
let therapyCatalog = [];
let savedTherapyPrices = {};

async function initializeTherapyPricing() {
  saveTherapyPricesButton.addEventListener("click", saveTherapyPrices);
  saveTherapyPricesBottom.addEventListener("click", saveTherapyPrices);

  try {
    const [catalogResponse, pricesResponse] = await Promise.all([
      fetch("/data/therapies.json"),
      api("/therapies/prices")
    ]);
    if (!catalogResponse.ok) throw new Error("Could not load the therapy list.");
    therapyCatalog = await catalogResponse.json();
    savedTherapyPrices = pricesResponse.prices || {};
    renderTherapyList();
  } catch (error) {
    therapyList.innerHTML = "";
    showAlert(therapyAlert, error.message);
  }
}

function renderTherapyList() {
  therapyList.innerHTML = therapyCatalog.map((section, index) => {
    const sectionName = section.name;
    return `
      <section class="therapy-section" aria-labelledby="therapy-section-${escapeHTML(section.id)}">
        <h3 class="therapy-section-title" id="therapy-section-${escapeHTML(section.id)}">
          <span class="therapy-section-accent">${index === 0 ? "Upakrama" : "Pradhana Karma"}</span>
          <span>${index === 0 ? "(Dipana-Pachana)" : ""}</span>
        </h3>
        <div class="therapy-tree">
          ${(section.children || []).map(node => renderTherapyNode(node, 1)).join("")}
        </div>
      </section>
    `;
  }).join("");
}

function renderTherapyNode(node, depth) {
  const children = Array.isArray(node.children) ? node.children : [];
  const price = savedTherapyPrices[node.id] ?? "";
  const depthClass = depth === 1 ? "therapy-level-one" : depth === 2 ? "therapy-level-two" : "therapy-level-three";
  return `
    <div class="therapy-item ${depthClass}" data-therapy-id="${escapeHTML(node.id)}">
      <div class="therapy-item-main">
        <div class="therapy-item-name">${escapeHTML(node.name)}</div>
        <label class="therapy-price-field">
          <span>₹</span>
          <input type="number" min="0" max="10000000" step="0.01" inputmode="decimal"
            data-therapy-price="${escapeHTML(node.id)}" value="${price === "" ? "" : escapeHTML(price)}"
            placeholder="Set price" aria-label="Price for ${escapeHTML(node.name)}">
        </label>
      </div>
      ${children.length ? `<div class="therapy-children">${children.map(child => renderTherapyNode(child, depth + 1)).join("")}</div>` : ""}
    </div>
  `;
}

async function saveTherapyPrices() {
  const buttons = [saveTherapyPricesButton, saveTherapyPricesBottom];
  buttons.forEach(button => { button.disabled = true; button.textContent = "Saving…"; });
  try {
    const prices = {};
    document.querySelectorAll("[data-therapy-price]").forEach(input => {
      const value = input.value.trim();
      if (value !== "") prices[input.dataset.therapyPrice] = value;
    });
    const result = await api("/therapies/prices", {
      method: "PUT",
      body: JSON.stringify({ prices })
    });
    savedTherapyPrices = result.prices || {};
    therapySaveStatus.textContent = "Saved to your clinic.";
    showAlert(therapyAlert, "Therapy prices saved successfully.", "success");
  } catch (error) {
    showAlert(therapyAlert, error.message);
    therapySaveStatus.textContent = "Changes have not been saved.";
  } finally {
    buttons.forEach(button => { button.disabled = false; button.textContent = "Save prices"; });
  }
}
