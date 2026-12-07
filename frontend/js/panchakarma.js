const therapyCatalogue = document.getElementById("therapyCatalogue");
const therapySearch = document.getElementById("therapySearch");
const therapySubtitle = document.getElementById("therapySubtitle");
let therapySections = [];

if (requireLogin()) initializeTherapyCatalogue();

async function initializeTherapyCatalogue() {
  try {
    const response = await fetch("/data/therapies.json");
    if (!response.ok) throw new Error("Could not load the therapy list.");

    const catalogue = await response.json();
    if (!Array.isArray(catalogue)) throw new Error("The therapies data is not a list.");

    therapySections = catalogue;
    renderTherapyCatalogue();
    therapySearch.addEventListener("input", renderTherapyCatalogue);
  } catch (error) {
    therapyCatalogue.innerHTML = '<p class="empty">Unable to load therapies.</p>';
    showAlert("therapyAlert", error.message);
  }
}

function countTherapies(node) {
  return 1 + (node.children || []).reduce((total, child) => total + countTherapies(child), 0);
}

function nodeMatches(node, query) {
  if (!query) return true;
  return node.name.toLowerCase().includes(query) ||
    (node.children || []).some(child => nodeMatches(child, query));
}

function renderTherapyNode(node, depth, query) {
  const children = node.children || [];
  const hasChildren = children.length > 0;
  const matchingChildren = query ? children.filter(child => nodeMatches(child, query)) : children;
  const selfMatches = !query || node.name.toLowerCase().includes(query);

  if (query && !selfMatches && matchingChildren.length === 0) return "";

  const safeName = escapeHTML(node.name);
  if (!hasChildren) {
    const isMainCategoryPart = depth === 1;
    return `<div class="therapy-accordion-leaf therapy-depth-${Math.min(depth, 5)}${isMainCategoryPart ? " therapy-category-leaf" : ""}">
      <span class="therapy-leaf-dot" aria-hidden="true"></span>
      <span>${safeName}</span>
    </div>`;
  }

  const isOpen = query ? " open" : "";
  return `<details class="therapy-accordion-node therapy-depth-${Math.min(depth, 5)}"${isOpen}>
    <summary>
      <span class="therapy-chevron" aria-hidden="true"></span>
      <span class="therapy-node-label">${safeName}</span>
      <span class="therapy-node-count">${countTherapies(node) - 1}</span>
    </summary>
    <div class="therapy-accordion-children">
      ${matchingChildren.map(child => renderTherapyNode(child, depth + 1, query)).join("")}
    </div>
  </details>`;
}

function renderTherapyCatalogue() {
  const query = therapySearch.value.trim().toLowerCase();
  const total = therapySections.reduce((sum, section) => sum + countTherapies(section), 0);
  const visible = therapySections.filter(section => nodeMatches(section, query));

  therapySubtitle.textContent = query
    ? `Showing matching categories and therapies`
    : `${total} categories and therapies · Select a category to expand`;

  therapyCatalogue.innerHTML = visible.length
    ? visible.map(section => renderTherapyNode(section, 0, query)).join("")
    : '<p class="empty">No matching therapies found.</p>';
}
