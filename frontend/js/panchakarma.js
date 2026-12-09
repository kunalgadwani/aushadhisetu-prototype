const therapyCatalogue = document.getElementById("therapyCatalogue");
const therapySearch = document.getElementById("therapySearch");
const therapySubtitle = document.getElementById("therapySubtitle");
const therapyDialog = document.getElementById("sessionTherapyDialog");
const therapyPickerSearch = document.getElementById("sessionTherapySearch");
const therapyPickerTree = document.getElementById("sessionTherapyTree");
let therapySections = [], pPatients = [], pSessions = [], chosenDates = [], sessionCalendarWeekStart = null;
let activeTherapyInput = null;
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
datePicker.addEventListener("click", event => {
  const step = event.target.closest("[data-session-week-step]");
  const todayButton = event.target.closest("[data-session-calendar-today]");
  const day = event.target.closest("[data-session-date]");
  if (step) {
    sessionCalendarWeekStart = addCalendarDays(sessionCalendarWeekStart, Number(step.dataset.sessionWeekStep) * 7);
    renderSessionDateCalendar(dateRange());
    return;
  }
  if (todayButton) {
    const range = dateRange(), today = localDate(dateKey(new Date()));
    const target = today < localDate(range[0]) ? localDate(range[0]) : today > localDate(range[range.length - 1]) ? localDate(range[range.length - 1]) : today;
    sessionCalendarWeekStart = startOfCalendarWeek(target);
    renderSessionDateCalendar(range);
    return;
  }
  if (!day || day.disabled) return;
  const date = day.dataset.sessionDate;
  chosenDates = chosenDates.includes(date) ? chosenDates.filter(item => item !== date) : [...chosenDates, date].sort();
  renderSessionDateCalendar(dateRange());
  renderSchedule();
});
rowsHost.addEventListener("click", event => {
  const add = event.target.closest("[data-add-day]");
  const remove = event.target.closest("[data-remove-row]");
  const openPicker = event.target.closest("[data-open-therapy]");
  if (add) addTherapy(add.dataset.addDay);
  if (remove) removeTherapy(remove.dataset.removeRow, Number(remove.dataset.index));
  if (openPicker) openTherapyPicker(openPicker.closest(".session-therapy-cell").querySelector("[data-name]"));
});
rowsHost.addEventListener("input", updateTotal);
therapyPickerSearch.addEventListener("input", renderTherapyPicker);
therapyPickerTree.addEventListener("click", event => {
  const option = event.target.closest("[data-select-therapy]");
  if (!option || !activeTherapyInput) return;
  activeTherapyInput.value = option.dataset.selectTherapy;
  therapyDialog.close();
});
document.getElementById("closeSessionTherapyDialog").addEventListener("click", () => therapyDialog.close());
therapyDialog.addEventListener("close", () => { activeTherapyInput = null; });
form.addEventListener("submit", saveSession);

async function initializePage() {
  try {
    const [patients,sessions,catalogue] = await Promise.all([api("/patients"),api("/panchakarma-sessions"),fetch("/data/therapies.json")]);
    pPatients=patients; pSessions=sessions;
    patients.forEach(patient => { const option=document.createElement("option"); option.value=patient._id; option.textContent=localStorage.getItem("as_role")==="receptionist"?patient.name:`${patient.name} · ${patient.patientNumber}`; patientSelect.appendChild(option); });
    if (catalogue.ok) { therapySections=await catalogue.json(); renderTherapyCatalogue(); renderTherapyPicker(); }
    therapySearch.addEventListener("input",renderTherapyCatalogue);
    renderSessions();
    const requestedPatientId=new URLSearchParams(location.search).get("patientId");
    if(requestedPatientId){
      if(pPatients.some(patient=>patient._id===requestedPatientId)) openForm();
      else showAlert("therapyAlert","The requested patient is unavailable.");
    }
  } catch(error) { showAlert("therapyAlert",error.message); }
}
function openForm() {
  form.reset(); patientSelect.value=""; startDate.disabled=true; endDate.disabled=true; manualDates.disabled=true; chosenDates=[]; sessionCalendarWeekStart=null; rowsHost.replaceChildren(); datePicker.replaceChildren(); scheduleSection.hidden=true;
  document.getElementById("selectedSessionPatient").textContent="Select a patient to continue.";
  document.getElementById("bookedSessionsPanel").classList.add("hidden"); panel.classList.remove("hidden");
  const requestedPatientId=new URLSearchParams(location.search).get("patientId");
  if(requestedPatientId&&pPatients.some(patient=>patient._id===requestedPatientId)){
    patientSelect.value=requestedPatientId;
    showPatient();
  }
  panel.scrollIntoView({behavior:"smooth",block:"start"});
}
function showPatient() {
  const p=pPatients.find(item=>item._id===patientSelect.value), host=document.getElementById("selectedSessionPatient");
  startDate.disabled=!p; endDate.disabled=!p; manualDates.disabled=!p;
  host.textContent=p ? (localStorage.getItem("as_role")==="receptionist" ? `${p.name} · ${p.age ?? "Age unavailable"} · ${formatDateOfBirth(p.dateOfBirth) || "DOB unavailable"} · ${p.gender || "Gender unavailable"}${p.mobile ? " · "+p.mobile : ""}` : `${p.name} · ${p.patientNumber}${p.mobile ? " · "+p.mobile : ""}`) : "Select a patient to continue.";
}
function localDate(value) { if(!value)return null; const [y,m,d]=value.split("-").map(Number); return new Date(y,m-1,d); }
function dateKey(d) { return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); }
function addCalendarDays(date,days) { const result=new Date(date);result.setDate(result.getDate()+days);return result; }
function startOfCalendarWeek(date) { const result=new Date(date.getFullYear(),date.getMonth(),date.getDate());result.setDate(result.getDate()-(result.getDay()+6)%7);return result; }
function dateRange() {
  const a=localDate(startDate.value), b=localDate(endDate.value), dates=[];
  if(!a||!b||a>b)return dates;
  while(a<=b&&dates.length<120){dates.push(dateKey(a));a.setDate(a.getDate()+1);}
  return dates;
}
function updateDates() {
  const range=dateRange();
  if(!range.length){chosenDates=[];sessionCalendarWeekStart=null;datePicker.classList.add("hidden");datePicker.replaceChildren();rowsHost.replaceChildren();scheduleSection.hidden=true;document.getElementById("sessionDateHint").textContent="Choose a valid date range (maximum 120 days).";return;}
  if(manualDates.checked){
    const previous=new Set(chosenDates); chosenDates=range.filter(date=>previous.has(date)); if(!chosenDates.length)chosenDates=[...range];
    datePicker.classList.remove("hidden");
    const firstDate=localDate(range[0]),lastDate=localDate(range[range.length-1]);
    if(!sessionCalendarWeekStart||addCalendarDays(sessionCalendarWeekStart,6)<firstDate||sessionCalendarWeekStart>lastDate) sessionCalendarWeekStart=startOfCalendarWeek(firstDate);
    renderSessionDateCalendar(range);
    document.getElementById("sessionDateHint").textContent="Choose the individual dates on which therapies will take place.";
  } else {
    chosenDates=range; datePicker.classList.add("hidden"); datePicker.replaceChildren();
    document.getElementById("sessionDateHint").textContent=`${range.length} consecutive date(s) selected.`;
  }
  renderSchedule();
}
function renderSessionDateCalendar(range) {
  if(!range.length||!sessionCalendarWeekStart)return;
  const firstDate=localDate(range[0]),lastDate=localDate(range[range.length-1]),weekEnd=addCalendarDays(sessionCalendarWeekStart,6);
  const monthFormatter=new Intl.DateTimeFormat("en-IN",{month:"short"});
  const monthYearFormatter=new Intl.DateTimeFormat("en-IN",{month:"short",year:"numeric"});
  const weekdayFormatter=new Intl.DateTimeFormat("en-IN",{weekday:"short"});
  const fullDateFormatter=new Intl.DateTimeFormat("en-IN",{weekday:"long",day:"numeric",month:"long",year:"numeric"});
  let heading;
  if(sessionCalendarWeekStart.getFullYear()===weekEnd.getFullYear()){
    const startMonth=monthFormatter.format(sessionCalendarWeekStart),endMonth=monthFormatter.format(weekEnd);
    heading=startMonth===endMonth?`${startMonth} ${weekEnd.getFullYear()}`:`${startMonth} – ${endMonth} ${weekEnd.getFullYear()}`;
  }else heading=`${monthYearFormatter.format(sessionCalendarWeekStart)} – ${monthYearFormatter.format(weekEnd)}`;
  const today=localDate(dateKey(new Date()));
  const todayInRange=today>=firstDate&&today<=lastDate;
  const selectedLabel=`${chosenDates.length} date${chosenDates.length===1?"":"s"} selected`;
  const previousDisabled=sessionCalendarWeekStart<=startOfCalendarWeek(firstDate);
  const nextDisabled=sessionCalendarWeekStart>=startOfCalendarWeek(lastDate);
  const days=Array.from({length:7},(_,index)=>{
    const date=addCalendarDays(sessionCalendarWeekStart,index),key=dateKey(date),inRange=date>=firstDate&&date<=lastDate;
    const selected=chosenDates.includes(key),isToday=key===dateKey(today);
    return `<button type="button" class="calendar-day" data-session-date="${key}" aria-label="${escapeHTML(fullDateFormatter.format(date))}" aria-pressed="${selected}" ${inRange?"":"disabled"}${isToday?' aria-current="date"':""}><span class="calendar-weekday">${escapeHTML(weekdayFormatter.format(date))}</span><strong class="calendar-day-number">${date.getDate()}</strong><span class="calendar-day-indicator">${selected?"Selected":isToday?"Today":""}</span></button>`;
  }).join("");
  datePicker.innerHTML=`<div class="calendar-heading"><div><p class="eyebrow">SELECT SESSION DATES</p><h2>${escapeHTML(heading)}</h2><p class="calendar-selected-label">Selected dates: <strong>${selectedLabel}</strong></p></div><div class="calendar-controls"><button type="button" class="calendar-today" data-session-calendar-today ${todayInRange?"":"disabled"}>Today</button><button type="button" class="calendar-nav" data-session-week-step="-1" aria-label="Previous week" ${previousDisabled?"disabled":""}>‹</button><button type="button" class="calendar-nav" data-session-week-step="1" aria-label="Next week" ${nextDisabled?"disabled":""}>›</button></div></div><div class="calendar-days" role="group" aria-label="Choose therapy dates">${days}</div>`;
}
function makeRows(date,count) {
  return Array.from({length:count},(_,i)=>`<tr data-day="${date}">
    ${i===0?`<td class="session-date-cell" rowspan="${count}"><strong>${escapeHTML(formatDate(date))}</strong></td>`:""}
    <td><div class="session-therapy-cell"><input data-name required maxlength="150" placeholder="Therapy name"><button class="session-therapy-browse" type="button" data-open-therapy aria-label="Browse therapy hierarchy">Choose</button><button class="session-plus" type="button" data-add-day="${date}" aria-label="Add therapy">+</button><button class="session-minus" type="button" data-remove-row="${date}" data-index="${i}" aria-label="Remove therapy" ${count<=1?"disabled":""}>−</button></div></td>
    <td><div class="session-time-cell"><span class="session-time-control"><svg class="session-field-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M12 7v5l3 2"></path></svg><input data-time type="time" required></span><button class="session-plus" type="button" data-add-day="${date}" aria-label="Add time">+</button></div></td>
    <td><input data-therapist maxlength="80" placeholder="Therapist ID"></td>
    <td><input data-charge type="number" min="0" max="1000000000" step="0.01" required placeholder="0.00"></td>
    </tr>`).join("");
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
function openTherapyPicker(input) {
  activeTherapyInput = input;
  therapyPickerSearch.value = "";
  renderTherapyPicker();
  therapyDialog.showModal();
  therapyPickerSearch.focus();
}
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
    return `<article class="panchakarma-session-card"><div><strong>${escapeHTML(session.patient?.name||"Patient")}</strong><small>${escapeHTML(session.patient?.patientNumber||"")}</small><small>${escapeHTML(formatDate(session.startDate))} – ${escapeHTML(formatDate(session.endDate))} · ${session.sessionDays.length} session dates</small></div><strong>${currency(total)}</strong><div class="prescription-actions"><a class="prescription-action" href="/panchakarma-session-view.html?id=${encodeURIComponent(session._id)}">View / print</a>${localStorage.getItem("as_role") === "receptionist" ? "" : `<a class="prescription-action" href="/prescription-bill.html?id=${encodeURIComponent(session.billRecord)}">View bill</a>`}</div></article>`;
  }).join(""):'<div class="patient-empty-bills"><strong>No sessions booked yet</strong><p class="muted">Choose New session to schedule therapies.</p></div>';
}
function currency(amount){return new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",minimumFractionDigits:2}).format(amount);}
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
function renderTherapyPickerNode(node,depth,q) {
  const children=node.children||[],matches=q?children.filter(child=>nodeMatches(child,q)):children,self=!q||node.name.toLowerCase().includes(q);
  if(q&&!self&&!matches.length)return "";
  if(!children.length)return `<button class="therapy-accordion-leaf therapy-picker-leaf therapy-depth-${Math.min(depth,5)}" type="button" data-select-therapy="${escapeHTML(node.name)}"><span class="therapy-leaf-dot"></span><span>${escapeHTML(node.name)}</span><span class="therapy-picker-action">Select</span></button>`;
  return `<details class="therapy-accordion-node therapy-depth-${Math.min(depth,5)}"${q?" open":""}><summary><span class="therapy-chevron"></span><span class="therapy-node-label">${escapeHTML(node.name)}</span><span class="therapy-node-count">${countTherapies(node)-1}</span></summary><div class="therapy-accordion-children">${matches.map(child=>renderTherapyPickerNode(child,depth+1,q)).join("")}</div></details>`;
}
function renderTherapyPicker() {
  if(!therapyPickerTree)return;
  const q=therapyPickerSearch.value.trim().toLowerCase(),visible=therapySections.filter(item=>nodeMatches(item,q));
  therapyPickerTree.innerHTML=visible.length?visible.map(item=>renderTherapyPickerNode(item,0,q)).join(""):'<p class="empty">No matching therapies found.</p>';
}
