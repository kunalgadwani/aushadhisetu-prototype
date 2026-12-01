const formDetails = document.getElementById("formDetails");
const clinicProfileForm = document.getElementById("clinicProfileForm");
const clinicHoursInput = initializeClinicHoursInput(clinicProfileForm);
const patientSelect = document.getElementById("patientSelect");
const printPages = document.getElementById("printPages");
const formLanguages = ["marathi", "hindi", "english"];
const formTranslations = {
  marathi: {
    language: "मराठी",
    clinicPhone: "दूरध्वनी",
    clinicHours: "वेळ",
    treatingDoctor: "उपचार करणारे वैद्य",
    registrationNumber: "नोंदणी क्रमांक",
    degree: "पदवी",
    consentTitle: "संमतीपत्र",
    fitnessTitle: "तंदुरुस्तीचे वैद्यकीय प्रमाणपत्र",
    sicknessTitle: "आजारपणाचे वैद्यकीय प्रमाणपत्र",
    patientName: "रुग्णाचे नाव",
    date: "दिनांक",
    address: "पत्ता",
    witnessName: "साक्षीदाराचे नाव",
    signature: "स्वाक्षरी",
    gender: { Male: "पुरुष", Female: "स्त्री", Other: "इतर" },
    parentName: "पालक/पती/पत्नीचे नाव",
    caste: "जात",
    occupation: "व्यवसाय",
    residence: "राहणार",
    identificationMarks: "रुग्णाची ओळखचिन्हे:",
    verifiedSignature: "रुग्णाची स्वाक्षरी किंवा डाव्या अंगठ्याचा ठसा",
    place: "स्थळ",
    stamp: "शिक्का",
    name: "नाव",
    qualification: "शैक्षणिक पात्रता",
    registration: "नोंदणी क्रमांक",
    designation: "पद",
    consent: (patientName, doctorName) => `मी ${patientName} माझ्या स्वेच्छेने आयुर्वेदिक उपचार घेत आहे. मला आणि माझ्या नातेवाईकांना माझ्या आजाराचे स्वरूप तसेच आयुर्वेदिक उपचारांबद्दल संपूर्ण माहिती देण्यात आली आहे. या उपचारांमध्ये पंचकर्म (वमन, विरेचन, बस्ती, नस्य, रक्तमोक्षण आणि इतर संबंधित कर्मे), शोधन, शमन चिकित्सा इत्यादींचा समावेश आहे. उपचाराने बरे होण्याची कोणतीही हमी मला किंवा माझ्या नातेवाईकांना देण्यात आलेली नाही. त्यामुळे उपचार करणारे वैद्य (${doctorName}) आणि त्यांचे सहाय्यक यांना उपचाराचा परिणाम किंवा कोणत्याही अनपेक्षित परिणामांसाठी मी जबाबदार धरणार नाही. वैद्यकीय, वैज्ञानिक, शैक्षणिक आणि संशोधनाच्या उद्देशाने करण्यात येणाऱ्या प्रक्रियेचे निरीक्षण, छायाचित्रण आणि चित्रण करण्यास मी परवानगी देतो/देते. मी उपचार करणाऱ्या वैद्यांना पूर्ण सहकार्य करण्यास आणि वेळोवेळी दिलेल्या सूचनांचे पालन करण्यास सहमत आहे. त्या सूचनांचे पालन न केल्यामुळे उद्भवणाऱ्या गुंतागुंतींसाठी मी पूर्णपणे जबाबदार राहीन. सर्व बाबी पूर्णपणे समजून घेतल्यानंतरच मी या संमतीपत्रावर स्वाक्षरी करीत आहे.`,
    fitness: (doctorName, patientInfo, recoveredFrom) => `मी, ${doctorName}, ${patientInfo} यांची प्रत्यक्ष तपासणी केली आहे. रुग्णाची स्वाक्षरी/डाव्या अंगठ्याचा ठसा खाली सत्यापित केला आहे. तपासणीत रुग्ण ${recoveredFrom} मधून पूर्णपणे बरे झाले आहेत असे आढळले आहे.`,
    fitnessReview: "हा निर्णय घेण्यापूर्वी मी मूळ वैद्यकीय प्रमाणपत्र आणि रजा मंजूर किंवा वाढविण्यात आलेल्या प्रकरणाची नोंद तपासून निर्णय घेताना त्यांचा विचार केला आहे.",
    sickness: (doctorName, patientInfo) => `मी, ${doctorName}, ${patientInfo} यांची प्रत्यक्ष तपासणी केली आहे.`,
    sicknessDetails: (disease, advice, days, from, to) => `रुग्ण ${disease} ने ग्रस्त आहेत आणि मी त्यांना ${advice} करण्याचा सल्ला दिला आहे. त्यांचे आरोग्य पूर्ववत होण्यासाठी ${days} दिवसांची रजा ${from} ते ${to} या कालावधीसाठी आवश्यक आहे असे मला वाटते.`
  },
  hindi: {
    language: "हिंदी",
    clinicPhone: "फोन",
    clinicHours: "समय",
    treatingDoctor: "उपचार करने वाले चिकित्सक",
    registrationNumber: "पंजीकरण संख्या",
    degree: "डिग्री",
    consentTitle: "सहमति पत्र",
    fitnessTitle: "स्वस्थता का चिकित्सा प्रमाणपत्र",
    sicknessTitle: "बीमारी का चिकित्सा प्रमाणपत्र",
    patientName: "रोगी का नाम",
    date: "दिनांक",
    address: "पता",
    witnessName: "गवाह का नाम",
    signature: "हस्ताक्षर",
    gender: { Male: "पुरुष", Female: "महिला", Other: "अन्य" },
    parentName: "अभिभावक/पति/पत्नी का नाम",
    caste: "जाति",
    occupation: "व्यवसाय",
    residence: "निवासी",
    identificationMarks: "रोगी की पहचान के निशान:",
    verifiedSignature: "रोगी के हस्ताक्षर या बाएं अंगूठे का निशान",
    place: "स्थान",
    stamp: "मुहर",
    name: "नाम",
    qualification: "योग्यता",
    registration: "पंजीकरण संख्या",
    designation: "पद",
    consent: (patientName, doctorName) => `मैं ${patientName} अपनी स्वेच्छा से आयुर्वेदिक उपचार ले रहा/रही हूँ। मुझे और मेरे परिजनों को मेरी बीमारी की प्रकृति तथा आयुर्वेदिक उपचार के बारे में पूरी जानकारी दी गई है। इसमें पंचकर्म (वमन, विरेचन, बस्ती, नस्य, रक्तमोक्षण और अन्य संबंधित कर्म), शोधन, शमन चिकित्सा आदि शामिल हैं। उपचार से ठीक होने की कोई गारंटी मुझे या मेरे परिजनों को नहीं दी गई है। इसलिए उपचार करने वाले वैद्य (${doctorName}) और उनके सहायकों को उपचार के परिणाम या किसी अनपेक्षित प्रभाव के लिए जिम्मेदार नहीं ठहराऊँगा/ठहराऊँगी। मैं चिकित्सा, वैज्ञानिक, शैक्षिक और अनुसंधान के उद्देश्य से की जाने वाली प्रक्रिया को देखने, उसकी तस्वीरें लेने और उसका वीडियो बनाने की अनुमति देता/देती हूँ। मैं उपचार करने वाले वैद्यों का पूरा सहयोग करने और समय-समय पर दिए गए निर्देशों का पालन करने के लिए सहमत हूँ। निर्देशों का पालन न करने से होने वाली जटिलताओं के लिए मैं स्वयं जिम्मेदार रहूँगा/रहूँगी। सभी बातें पूरी तरह समझने के बाद ही मैं इस सहमति पत्र पर हस्ताक्षर कर रहा/रही हूँ।`,
    fitness: (doctorName, patientInfo, recoveredFrom) => `यह प्रमाणित किया जाता है कि मैंने, ${doctorName}, ${patientInfo} की व्यक्तिगत जांच की है। रोगी के हस्ताक्षर/बाएं अंगूठे का निशान नीचे सत्यापित किया गया है। जांच में पाया गया कि रोगी ${recoveredFrom} से पूरी तरह स्वस्थ हो गए हैं।`,
    fitnessReview: "इस निर्णय पर पहुंचने से पहले मैंने मूल चिकित्सा प्रमाणपत्र और स्वीकृत या बढ़ाई गई छुट्टी से संबंधित प्रकरण के विवरण की जांच की और निर्णय लेते समय उन पर विचार किया।",
    sickness: (doctorName, patientInfo) => `यह प्रमाणित किया जाता है कि मैंने, ${doctorName}, ${patientInfo} की व्यक्तिगत जांच की है।`,
    sicknessDetails: (disease, advice, days, from, to) => `रोगी ${disease} से पीड़ित हैं और मैंने उन्हें ${advice} की सलाह दी है। उनके स्वास्थ्य लाभ के लिए ${days} दिनों की छुट्टी ${from} से ${to} तक आवश्यक है।`
  },
  english: {
    language: "English",
    clinicPhone: "Ph",
    clinicHours: "Hours",
    treatingDoctor: "Treating Dr.",
    registrationNumber: "Reg. No.",
    degree: "Degree",
    consentTitle: "Consent Form",
    fitnessTitle: "Medical certificate of fitness",
    sicknessTitle: "Medical certificate of sickness",
    patientName: "Name of Patient",
    date: "Date",
    address: "Address",
    witnessName: "Witness Name",
    signature: "Sign",
    gender: { Male: "Male", Female: "Female", Other: "Other" },
    parentName: "s/w/d/o",
    caste: "caste",
    occupation: "occupation",
    residence: "resident of",
    identificationMarks: "Identification marks of patient:",
    verifiedSignature: "Verified Signature or Left thumb impression of the patient",
    place: "Place",
    stamp: "Stamp",
    name: "Name",
    qualification: "Qualification",
    registration: "Registration No",
    designation: "Designation",
    consent: (patientName, doctorName) => `I am ${patientName} receiving Ayurvedic treatment on my own willingness. I and my relatives have been thoroughly informed about the nature of my disease and about the Ayurvedic treatment including Panchakarma (Vamana, Virechana, Basti, Nasya, Raktamokshana and other allied karmas etc.), Shodhana, Shamana Chikitsa etc. No guarantees to cure has been given to me or my relatives. So none of us will hold the treating Vaidyas (${doctorName}) and their assistants responsible with regard to cure or any untoward effects. I allow the observing, photographing and televising of the procedure to be performed for medical, scientific, educational and research purpose. I also agree to co-operate fully with the treating Vaidyas (${doctorName}) and to follow the instructions given to me from time to time. I will be fully responsible for complications due to not following them. I am signing this consent only after fully understanding the matter.`,
    fitness: (doctorName, patientInfo, recoveredFrom) => `This is to certify that I ${doctorName} have personally examined Shri/Smt/Kum. ${patientInfo} (whose signature/left thumb impression is verified as under) and found that the patient has completely recovered from ${recoveredFrom}.`,
    fitnessReview: "I also certify that before arriving at this decision, I have examined the original medical certificate and statement of the case on which leave was granted or extended and have taken them into consideration in arriving at my decision.",
    sickness: (doctorName, patientInfo) => `This is to certify that I ${doctorName} have personally examined Shri/Smt/Kum. ${patientInfo}.`,
    sicknessDetails: (disease, advice, days, from, to) => `The patient is suffering from ${disease} and I have advised ${advice}. I do consider that absence of ${days} days with effect from i.e. from ${from} to ${to} is absolutely necessary for restoration of the patient's good health.`
  }
};
const requiredFields = {
  consent: ["patientName", "date"],
  fitness: ["patientName", "age", "gender", "address", "recoveredFrom", "date"],
  sickness: ["patientName", "age", "gender", "address", "disease", "absenceDays", "leaveFrom", "leaveTo", "date"]
};
let activeFormType = "consent";
let doctorProfile = null;
let patients = [];

if (requireLogin()) initForms();

async function initForms() {
  doctorProfile = savedDoctor() || {};
  clinicProfileForm.elements.clinicName.value = doctorProfile.clinicName || "";
  clinicProfileForm.elements.clinicAddress.value = doctorProfile.clinicAddress || "";
  clinicHoursInput.setValue(doctorProfile.clinicHours || "");
  clinicProfileForm.elements.registrationNumber.value = doctorProfile.registrationNumber || "";
  updateProfileSummary();

  const dateInput = formDetails.elements.date;
  const today = new Date();
  dateInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
  setFormType(activeFormType);
  formDetails.addEventListener("input", updatePreview);
  formDetails.addEventListener("change", updatePreview);
  document.getElementById("addIdentificationMark").addEventListener("click", addIdentificationMark);
  document.querySelector(".form-type-list").addEventListener("click", event => {
    const button = event.target.closest("[data-form-type]");
    if (button) setFormType(button.dataset.formType);
  });
  document.getElementById("printForm").addEventListener("click", printSelectedForm);
  patientSelect.addEventListener("change", fillFromPatient);
  clinicProfileForm.addEventListener("submit", saveClinicProfile);
  try {
    await loadPatients();
  } catch (error) {
    showAlert("formsAlert", error.message);
  }
  updatePreview();
}

function setFormType(formType) {
  if (!Object.prototype.hasOwnProperty.call(requiredFields, formType)) return;
  activeFormType = formType;
  document.querySelectorAll("[data-form-type]").forEach(button => {
    const selected = button.dataset.formType === formType;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-selected", String(selected));
  });
  document.querySelectorAll("[data-show-for]").forEach(element => {
    const visible = element.dataset.showFor.split(" ").includes(formType);
    element.classList.toggle("hidden", !visible);
  });
  formDetails.querySelectorAll("[data-field]").forEach(input => {
    input.required = requiredFields[formType].includes(input.dataset.field);
  });
  updatePreview();
}

async function loadPatients() {
  patients = await api("/patients");
  patients.forEach(patient => {
    const option = document.createElement("option");
    option.value = patient._id;
    option.textContent = `${patient.name} · ${patient.patientNumber}`;
    patientSelect.appendChild(option);
  });
}

function fillFromPatient() {
  const patient = patients.find(item => item._id === patientSelect.value);
  if (!patient) return;
  const values = {
    patientName: patient.name,
    age: patient.age ?? "",
    gender: patient.gender || "",
    address: patient.address || "",
    residence: patient.address || ""
  };
  Object.entries(values).forEach(([name, value]) => {
    formDetails.elements[name].value = value;
  });
  updatePreview();
}

async function saveClinicProfile(event) {
  event.preventDefault();
  const button = clinicProfileForm.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    doctorProfile = await api("/auth/clinic-profile", {
      method: "PUT",
      body: JSON.stringify(Object.fromEntries(new FormData(clinicProfileForm)))
    });
    localStorage.setItem("as_doctor", JSON.stringify(doctorProfile));
    clinicHoursInput.setValue(doctorProfile.clinicHours || "");
    updateProfileSummary();
    showAlert("formsAlert", "Clinic header details saved.", "success");
    updatePreview();
  } catch (error) {
    showAlert("formsAlert", error.message);
  } finally {
    button.disabled = false;
  }
}

function updateProfileSummary() {
  const doctorName = doctorProfile.name || "Doctor name";
  const qualifications = [doctorProfile.qualification, doctorProfile.specialization]
    .filter(Boolean)
    .join(" · ");
  document.getElementById("profileDoctorName").textContent = doctorName;
  document.getElementById("profileDoctorDetails").textContent =
    [qualifications, doctorProfile.mobile].filter(Boolean).join(" · ");
}

function field(name, fallback = "________________") {
  const value = formDetails.elements[name]?.value?.trim();
  return escapeHTML(value || fallback);
}

function addIdentificationMark() {
  const markList = document.getElementById("identificationMarkInputs");
  const markNumber = markList.querySelectorAll("[data-identification-mark]").length + 1;
  const label = document.createElement("label");
  label.appendChild(document.createTextNode(`Identification mark ${markNumber}`));

  const input = document.createElement("input");
  input.name = `identification${markNumber}`;
  input.dataset.field = input.name;
  input.dataset.identificationMark = "";
  input.maxLength = 160;
  label.appendChild(input);
  markList.appendChild(label);
  input.focus();
}

function dateField(name) {
  const value = formDetails.elements[name].value;
  if (!value) return "________________";
  return escapeHTML(new Date(`${value}T00:00:00`).toLocaleDateString("en-GB"));
}

function labelsInAllLanguages(key) {
  return formLanguages.map(language => formTranslations[language][key]).join(" / ");
}

function clinicHeader() {
  const doctorName = escapeHTML(doctorProfile.name || "Doctor name");
  const qualification = escapeHTML(doctorProfile.qualification || "");
  const clinicName = escapeHTML(doctorProfile.clinicName || "Clinic / hospital name");
  const clinicAddress = escapeHTML(doctorProfile.clinicAddress || "Clinic address");
  const phone = escapeHTML(doctorProfile.mobile || "");
  const clinicHours = escapeHTML(doctorProfile.clinicHours || "");
  const registrationNumber = escapeHTML(doctorProfile.registrationNumber || "");
  const logoText = escapeHTML((doctorProfile.clinicName || "AS").trim().slice(0, 2).toUpperCase());
  return `
    <header class="form-clinic-header">
      <div class="form-clinic-logo">${logoText}</div>
      <div class="form-clinic-identity">
        <h1>${clinicName}</h1>
        <p>${clinicAddress}</p>
        ${phone ? `<p>${labelsInAllLanguages("clinicPhone")}: ${phone}</p>` : ""}
        ${clinicHours ? `<p>${labelsInAllLanguages("clinicHours")}: ${clinicHours}</p>` : ""}
      </div>
    </header>
    <div class="form-doctor-row">
      <span>${labelsInAllLanguages("treatingDoctor")}: ${doctorName}</span>
      ${registrationNumber ? `<span>${labelsInAllLanguages("registrationNumber")}: ${registrationNumber}</span>` : ""}
    </div>
    ${qualification ? `<p class="form-qualification">${labelsInAllLanguages("degree")}: ${qualification}</p>` : ""}
  `;
}

function patientDetailsText(language, patientName) {
  const text = formTranslations[language];
  const gender = formDetails.elements.gender.value;
  const parentName = formDetails.elements.parentName.value.trim();
  const escapedParentName = escapeHTML(parentName);
  const parentText = parentName
    ? language === "english"
      ? ` ${text.parentName} ${escapedParentName}`
      : ` (${text.parentName}: ${escapedParentName})`
    : "";
  const age = field("age", "_____");
  const caste = field("caste", "_____");
  const occupation = field("occupation", "_____");
  const residence = field("residence", "_____");
  const translatedGender = text.gender[gender] || "_____";

  if (language === "marathi") {
    return `श्री./श्रीमती/कु. ${patientName}${parentText}, वय ${age} वर्षे, लिंग ${translatedGender}, जात ${caste}, व्यवसाय ${occupation}, राहणार ${residence}`;
  }
  if (language === "hindi") {
    return `श्री/श्रीमती/कुमारी ${patientName}${parentText}, आयु ${age} वर्ष, लिंग ${translatedGender}, जाति ${caste}, व्यवसाय ${occupation}, निवासी ${residence}`;
  }
  return `${patientName}${parentText}, aged about ${age} years, ${translatedGender}, caste ${caste}, occupation ${occupation}, resident of ${residence}`;
}

function consentContent(language, patientName, doctorName) {
  const text = formTranslations[language];
  return `
    <h2 class="form-title">${text.consentTitle}</h2>
    <p class="consent-copy">${text.consent(patientName, doctorName)}</p>
    <p class="consent-date">${text.date}: ${dateField("date")}</p>
    <div class="form-signature-grid">
      <p>${text.patientName}: ${patientName}<br><span>${text.signature}: __________________________</span></p>
      <p>${text.witnessName}: ${field("witnessName")}<br><span>${text.signature}: __________________________</span></p>
    </div>
  `;
}

function fitnessContent(language, patientName, doctorName) {
  const text = formTranslations[language];
  const patientInfo = patientDetailsText(language, patientName);
  const recoveredFrom = field("recoveredFrom");
  const fitnessStatement = text.fitness(doctorName, patientInfo, recoveredFrom);
  return `
      <div class="certificate-patient-line"><strong>${text.patientName}:</strong> ${patientName}<span><strong>${text.date}:</strong> ${dateField("date")}</span></div>
      <p class="certificate-address"><strong>${text.address}:</strong> ${field("address")}</p>
      <h2 class="form-title">${text.fitnessTitle}</h2>
      <p class="certificate-copy">${fitnessStatement}</p>
      <p class="certificate-copy">${text.fitnessReview}</p>
  `;
}

function sicknessContent(language, patientName, doctorName) {
  const text = formTranslations[language];
  const patientInfo = patientDetailsText(language, patientName);
  const days = field("absenceDays");
  const from = dateField("leaveFrom");
  const to = dateField("leaveTo");
  const adviceFallback = language === "marathi"
    ? "जीवनशैलीत योग्य बदल"
    : language === "hindi"
      ? "जीवनशैली में उचित बदलाव"
      : "appropriate lifestyle changes";
  const advice = field("advice", adviceFallback);
  return `
      <div class="certificate-patient-line"><strong>${text.patientName}:</strong> ${patientName}<span><strong>${text.date}:</strong> ${dateField("date")}</span></div>
      <p class="certificate-address"><strong>${text.address}:</strong> ${field("address")}</p>
      <h2 class="form-title">${text.sicknessTitle}</h2>
      <p class="certificate-copy">${text.sickness(doctorName, patientInfo)}</p>
      <p class="certificate-copy">${text.sicknessDetails(field("disease"), advice, days, from, to)}</p>
  `;
}

function identificationMarks() {
  const markRows = [...formDetails.querySelectorAll("[data-identification-mark]")]
    .map((input, index) => `<p>${index + 1}. ${escapeHTML(input.value.trim() || "________________")}</p>`)
    .join("");
  return `
    <div class="identification-marks">
      <p><strong>${labelsInAllLanguages("identificationMarks")}</strong></p>
      ${markRows}
    </div>
  `;
}

function certificateFooter() {
  const qualification = escapeHTML(doctorProfile.qualification || "________________");
  const registrationNumber = escapeHTML(doctorProfile.registrationNumber || "________________");
  const specialization = escapeHTML(doctorProfile.specialization || "________________");
  const address = escapeHTML(doctorProfile.clinicAddress || "________________");
  const doctorName = escapeHTML(doctorProfile.name || "Doctor name");
  return `
    <div class="certificate-footer">
      <div class="patient-verification">${labelsInAllLanguages("verifiedSignature")}</div>
      <div class="doctor-signature">
        <p>${labelsInAllLanguages("date")}: ${dateField("date")} · ${labelsInAllLanguages("place")}: ${field("place")}</p>
        <p class="signature-line">${labelsInAllLanguages("signature")} -</p>
        <p>${labelsInAllLanguages("name")} - ${doctorName}</p>
        <p>${labelsInAllLanguages("qualification")} - ${qualification}</p>
        <p>${labelsInAllLanguages("registration")} - ${registrationNumber}</p>
        <p>${labelsInAllLanguages("designation")} - ${specialization}</p>
        <p>${labelsInAllLanguages("address")} - ${address}</p>
      </div>
      <div class="certificate-stamp">${labelsInAllLanguages("stamp")} -</div>
    </div>
  `;
}

function contentForLanguage(language, patientName, doctorName) {
  if (activeFormType === "consent") return consentContent(language, patientName, doctorName);
  if (activeFormType === "fitness") return fitnessContent(language, patientName, doctorName);
  return sicknessContent(language, patientName, doctorName);
}

function updatePreview() {
  const patientName = field("patientName");
  const doctorName = escapeHTML(doctorProfile.name || "Doctor name");
  const languageTags = { marathi: "mr", hindi: "hi", english: "en" };
  const languageSections = formLanguages.map(language => `
    <section class="form-language-section" lang="${languageTags[language]}">
      ${contentForLanguage(language, patientName, doctorName)}
    </section>
  `).join("");
  const certificateDetails = activeFormType === "consent"
    ? ""
    : `${identificationMarks()}${certificateFooter()}`;
  const formTypeLabels = formLanguages.map(language =>
    formTranslations[language][`${activeFormType}Title`]
  ).join(" / ");
  printPages.innerHTML = `
    <article class="forms-print-paper" lang="mul" aria-label="${escapeHTML(formTypeLabels)}">
      ${clinicHeader()}
      <hr class="form-header-rule">
      ${languageSections}
      ${certificateDetails}
    </article>
  `;
}

function printSelectedForm() {
  if (!clinicProfileForm.elements.clinicName.value.trim() ||
      !clinicProfileForm.elements.clinicAddress.value.trim() ||
      !doctorProfile.clinicAddress) {
    showAlert("formsAlert", "Save the clinic name and address in the form header before printing.");
    clinicProfileForm.elements.clinicAddress.focus();
    return;
  }
  if (!formDetails.reportValidity()) return;
  window.print();
}
