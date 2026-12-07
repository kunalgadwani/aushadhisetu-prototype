const therapyRows = document.getElementById("therapyRows");
const therapyHeaders = document.getElementById("therapyHeaders");
const therapySearch = document.getElementById("therapySearch");
const therapySubtitle = document.getElementById("therapySubtitle");
let therapyEntries = [];

if (requireLogin()) initializeTherapyCatalogue();

async function initializeTherapyCatalogue() {
  try {
    const response = await fetch("/data/therapies.json");
    if (!response.ok) throw new Error("Could not load the therapy list.");

    const catalogue = await response.json();
    if (!Array.isArray(catalogue)) throw new Error("The therapies data is not a list.");

    therapyEntries = [];
    catalogue.forEach(section => {
      (section.children || []).forEach(node => {
        flattenTherapyNode(node, {
          category: section.name,
          parent: section.name,
          level: 1
        });
      });
      therapyEntries.push({
        id: section.id,
        name: section.name,
        category: section.name,
        parent: "—",
        level: 0
      });
    });

    therapyEntries.sort((first, second) =>
      first.category.localeCompare(second.category) ||
      first.name.localeCompare(second.name)
    );
    renderTherapyCatalogue();
    therapySearch.addEventListener("input", renderTherapyCatalogue);
  } catch (error) {
    therapyRows.innerHTML = '<tr><td class="empty">Unable to load therapies.</td></tr>';
    showAlert("therapyAlert", error.message);
  }
}

function flattenTherapyNode(node, context) {
  therapyEntries.push({
    id: node.id,
    name: node.name,
    category: context.category,
    parent: context.parent,
    level: context.level
  });

  (node.children || []).forEach(child => {
    flattenTherapyNode(child, {
      category: context.category,
      parent: node.name,
      level: context.level + 1
    });
  });
}

function renderTherapyCatalogue() {
  const query = therapySearch.value.trim().toLowerCase();
  const columns = ["name", "category", "parent", "level"];
  const filtered = therapyEntries.filter(entry =>
    columns.map(column => String(entry[column] ?? "")).join(" ").toLowerCase().includes(query)
  );

  therapySubtitle.textContent = `${filtered.length} of ${therapyEntries.length} therapies`;
  therapyHeaders.innerHTML = `<tr>${columns.map(column =>
    `<th>${column === "name" ? "Therapy" : column === "category" ? "Group" : column === "parent" ? "Parent" : "Level"} </th>`
  ).join("")}</tr>`;

  therapyRows.innerHTML = filtered.length
    ? filtered.map(entry => `
        <tr>
          <td>${escapeHTML(entry.name)}</td>
          <td>${escapeHTML(entry.category)}</td>
          <td>${escapeHTML(entry.parent)}</td>
          <td>${entry.level}</td>
        </tr>
      `).join("")
    : '<tr><td colspan="4" class="empty">No matching therapies found.</td></tr>';
}
