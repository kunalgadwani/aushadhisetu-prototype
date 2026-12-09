const therapyCatalogue = document.getElementById("therapyCatalogue");
const therapySearch = document.getElementById("therapySearch");
const therapySubtitle = document.getElementById("therapySubtitle");
let therapySections = [], pPatients = [], pSessions = [], chosenDates = [];
const form = document.getElementById("panchakarmaSessionForm");
const patientSelect = document.getElementById("panchakarmaPatientSelect");
const startDate = document.getElementById("sessionStartDate");
const endDate = document.getElementById("sessionEndDate");
const manualDates = document.getElementById("manualSessionDates");
const datePicker = document.getElementById("sessionDatePicker");
const rowsHost = document.getElementById("sessionScheduleRows");
const scheduleSection = document.getElementById("sessionScheduleSection");
const panel = document.getElementById("newSessionPanel");
const sessionList = document.getElementById("panchakarmaSessionList");
if (requireLogin()) initializePage();

document.getElementById("showNewSession").addEventListener("click", openForm);
document.getElementById("closeNewSession").addEventListener("click", () => { panel.classList.add("hidden"); document.getElementById("bookedSessionsPanel").classList.remove("hidden"); });
document.querySelectorAll("[data-panchakarma-tab]").forEach(button => button.addEventListener("click", () => {
  const sessions = button.dataset.panchakarmaTab === "sessions";
  document.querySelectorAll("[data-panchakarma-tab]").forEach(tab => tab.classList.toggle("active", tab === button));
  document.getElementById("bookedSessionsPanel").classList.toggle("hidden", !sessions);
  document.getElementById("therapyCataloguePanel").classList.toggle("hidden", sessions);
  document.getElementById("showNewSession").classList.toggle("hidden", !sessions);
}));
patientSelect.addEventListener("change", showPatient);
[startDate,endDate,manualDates].forEach(input => input.addEventListener("change", updateDates));
datePicker.addEventListener("change", event => {
  if (!event.target.matches("[data-session-date]")) return;
  chosenDates = [...datePicker.querySelectorAll(":checked")].map(input => input.value).sort();
  renderSchedule();
});
rowsHost.addEventListener("click", event => {
  const add = event.target.closest("[data-add-day]");
  const remove = event.target.closest("[data-remove-row]");
  if (add) addTherapy(add.dataset.addDay);
  if (remove) removeTherapy(remove.dataset.removeRow, Number(remove.dataset.index));
});
rowsHost.addEventListener("input", updateTotal);
form.addEventListener("submit", saveSession);

async function initializePage() {
  try {
    const [patients,sessions,catalogue] = await Promise.all([api("/patients"),api("/panchakarma-sessions"),fetch("/data/therapies.json")]);
    pPatients=patients; pSessions=sessions;
    patients.forEach(patient => { const option=document.createElement("option"); option.value=patient._id; option.textContent=`${patient.name} · ${patient.patientNumber}`; patientSelect.appendChild(option); });
    if (catalogue.ok) { therapySections=await catalogue.json(); renderTherapyCatalogue(); document.getElementById("panchakarmaTherapyOptions").innerHTML=flattenTherapies(therapySections).map(name=>`<option value="${escapeHTML(name)}"></option>`).join(""); }
    therapySearch.addEventListener("input",renderTherapyCatalogue);
    renderSessions();
  } catch(error) { showAlert("therapyAlert",error.message); }
}
function openForm() {
  form.reset(); patientSelect.value=""; startDate.disabled=true; endDate.disabled=true; manualDates.disabled=true; chosenDates=[]; rowsHost.replaceChildren(); datePicker.replaceChildren(); scheduleSection.hidden=true;
  document.getElementById("selectedSessionPatient").textContent="Select a patient to continue.";
  document.getElementById("bookedSessionsPanel").classList.add("hidden"); panel.classList.remove("hidden");
  panel.scrollIntoView({behavior:"smooth",block:"start"});
}
function showPatient() {
  const p=pPatients.find(item=>item._id===patientSelect.value), host=document.getElementById("selectedSessionPatient");
  startDate.disabled=!p; endDate.disabled=!p; manualDates.disabled=!p;
  host.textContent=p ? `${p.name} · ${p.patientNumber}${p.mobile ? " · "+p.mobile : ""}` : "Select a patient to continue.";
}
function localDate(value) { if(!value)return null; const [y,m,d]=value.split("-").map(Number); return new Date(y,m-1,d); }
function dateKey(d) { return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); }
function dateRange() {
  const a=localDate(startDate.value), b=localDate(endDate.value), dates=[];
  if(!a||!b||a>b)return dates;
  while(a<=b&&dates.length<120){dates.push(dateKey(a));a.setDate(a.getDate()+1);}
  return dates;
}
function updateDates() {
  const range=dateRange();
  if(!range.length){chosenDates=[];datePicker.replaceChildren();rowsHost.replaceChildren();scheduleSection.hidden=true;document.getElementById("sessionDateHint").textContent="Choose a valid date range (maximum 120 days).";return;}
  if(manualDates.checked){
    const previous=new Set(chosenDates); chosenDates=range.filter(date=>previous.has(date)); if(!chosenDates.length)chosenDates=[...range];
    datePicker.classList.remove("hidden");
    datePicker.innerHTML=range.map(date=>`<label class="session-date-option"><input type="checkbox" data-session-date value="${date}" ${chosenDates.includes(date)?"checked":""}><span>${escapeHTML(formatDate(date))}</span></label>`).join("");
    document.getElementById("sessionDateHint").textContent="Tick only the dates on which therapies will take place.";
  } else {
    chosenDates=range; datePicker.classList.add("hidden"); datePicker.replaceChildren();
    document.getElementById("sessionDateHint").textContent=`${range.length} consecutive date(s) selected.`;
  }
  renderSchedule();
}
function makeRows(date,count) {
  return Array.from({length:count},(_,i)=>`<tr data-day="${date}">
    ${i===0?`<td class="session-date-cell" rowspan="${count}"><strong>${escapeHTML(formatDate(date))}</strong></td>`:""}
    <td><div class="session-therapy-cell"><input data-name list="panchakarmaTherapyOptions" required maxlength="150" placeholder="Therapy name"><button class="session-plus" type="button" data-add-day="${date}" aria-label="Add therapy">+</button></div></td>
    <td><div class="session-time-cell"><input data-time type="time" required><button class="session-plus" type="button" data-add-day="${date}" aria-label="Add time">+</button></div></td>
    <td><input data-therapist maxlength="80" placeholder="Therapist ID"></td>
    <td><input data-charge type="number" min="0" max="1000000000" step="0.01" required placeholder="0.00"></td>
    <td><button class="session-remove" type="button" data-remove-row="${date}" data-index="${i}" aria-label="Remove therapy">×</button></td></tr>`).join("");
}
function renderSchedule() {
  scheduleSection.hidden=!chosenDates.length;
  rowsHost.innerHTML=chosenDates.map(date=>makeRows(date,1)).join("");
  updateTotal();
}
function getDayValues(date) {
  return [...rowsHost.querySelectorAll(`tr[data-day="${date}"]`)].map(row=>({
    name:row.querySelector("[data-name]").value,time:row.querySelector("[data-time]").value,
    therapist:row.querySelector("[data-therapist]").value,charge:row.querySelector("[data-charge]").value
  }));
}
function replaceDayRows(date,values) {
  rowsHost.querySelectorAll(`tr[data-day="${date}"]`).forEach(row=>row.remove());
  const holder=document.createElement("tbody");holder.innerHTML=makeRows(date,values.length);
  const newRows=[...holder.children];
  newRows.forEach((row,i)=>{
    row.querySelector("[data-name]").value=values[i].name;row.querySelector("[data-time]").value=values[i].time;
    row.querySelector("[data-therapist]").value=values[i].therapist;row.querySelector("[data-charge]").value=values[i].charge;
    row.querySelector("[data-index]").dataset.index=String(i);
  });
  const next=chosenDates.find(item=>item>date), anchor=next&&rowsHost.querySelector(`tr[data-day="${next}"]`);
  newRows.forEach(row=>rowsHost.insertBefore(row,anchor||null)); updateTotal();
}
function addTherapy(date) { const values=getDayValues(date); values.push({name:"",time:"",therapist:"",charge:""});replaceDayRows(date,values); }
function removeTherapy(date,index) { const values=getDayValues(date);if(values.length<=1)return;values.splice(index,1);replaceDayRows(date,values); }
function updateTotal() {
  const total=[...rowsHost.querySelectorAll("[data-charge]")].reduce((sum,input)=>sum+(Number(input.value)||0),0);
  document.getElementById("sessionTotal").textContent=currency(total);
}
async function saveSession(event) {
  event.preventDefault(); if(!form.reportValidity())return;
  if(!patientSelect.value||!chosenDates.length){showAlert("therapyAlert","Choose a patient and at least one session date.");return;}
  const sessionDays=chosenDates.map(date=>({date,therapies:getDayValues(date).map(item=>({therapyName:item.name.trim(),time:item.time,therapistId:item.therapist.trim(),charges:Number(item.charge)}))}));
  const button=document.getElementById("savePanchakarmaSession");button.disabled=true;button.textContent="Saving session and bill…";
  try {
    const result=await api("/panchakarma-sessions",{method:"POST",body:JSON.stringify({patientId:patientSelect.value,startDate:startDate.value,endDate:endDate.value,sessionDays})});
    location.assign(`/panchakarma-session-view.html?id=${encodeURIComponent(result.session._id)}`);
  } catch(error) { showAlert("therapyAlert",error.message);button.disabled=false;button.textContent="Save session & generate bill"; }
}
function renderSessions() {
  sessionList.innerHTML=pSessions.length?pSessions.map(session=>{
    const total=(session.sessionDays||[]).reduce((sum,day)=>sum+(day.therapies||[]).reduce((sub,item)=>sub+item.charges,0),0);
    return `<article class="panchakarma-session-card"><div><strong>${escapeHTML(session.patient?.name||"Patient")}</strong><small>${escapeHTML(session.patient?.patientNumber||"")}</small><small>${escapeHTML(formatDate(session.startDate))} – ${escapeHTML(formatDate(session.endDate))} · ${session.sessionDays.length} session dates</small></div><strong>${currency(total)}</strong><div class="prescription-actions"><a class="prescription-action" href="/panchakarma-session-view.html?id=${encodeURIComponent(session._id)}">View / print</a><a class="prescription-action" href="/prescription-bill.html?id=${encodeURIComponent(session.billRecord)}">View bill</a></div></article>`;
  }).join(""):'<div class="patient-empty-bills"><strong>No sessions booked yet</strong><p class="muted">Choose New session to schedule therapies.</p></div>';
}
function currency(amount){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2}).format(amount);}
function flattenTherapies(nodes){return (nodes||[]).flatMap(node=>[node.name,...flattenTherapies(node.children||[])]);}
function countTherapies(node){return 1+(node.children||[]).reduce((sum,child)=>sum+countTherapies(child),0);}
function nodeMatches(node,q){return !q||node.name.toLowerCase().includes(q)||(node.children||[]).some(child=>nodeMatches(child,q));}
function renderTherapyNode(node,depth,q){
  const children=node.children||[],matches=q?children.filter(child=>nodeMatches(child,q)):children,self=!q||node.name.toLowerCase().includes(q);
  if(q&&!self&&!matches.length)return "";
  if(!children.length)return `<div class="therapy-accordion-leaf therapy-depth-${Math.min(depth,5)}"><span class="therapy-leaf-dot"></span><span>${escapeHTML(node.name)}</span></div>`;
  return `<details class="therapy-accordion-node therapy-depth-${Math.min(depth,5)}"${q?" open":""}><summary><span class="therapy-chevron"></span><span class="therapy-node-label">${escapeHTML(node.name)}</span><span class="therapy-node-count">${countTherapies(node)-1}</span></summary><div class="therapy-accordion-children">${matches.map(child=>renderTherapyNode(child,depth+1,q)).join("")}</div></details>`;
}
function renderTherapyCatalogue(){
  if(!therapyCatalogue)return;const q=therapySearch.value.trim().toLowerCase(),total=therapySections.reduce((sum,item)=>sum+countTherapies(item),0),visible=therapySections.filter(item=>nodeMatches(item,q));
  therapySubtitle.textContent=q?"Showing matching categories and therapies":`${total} categories and therapies · Select a category to expand`;
  therapyCatalogue.innerHTML=visible.length?visible.map(item=>renderTherapyNode(item,0,q)).join(""):'<p class="empty">No matching therapies found.</p>';
}
