/* Klauenpflege – Laufstall PWA (Rechtshand)
   Offline-first: localStorage (einfach/robust). Für sehr große Bestände kann man später IndexedDB nachrüsten.
*/
const BEFUNDE = ["gesund","Mortellaro","Sohlengeschwür","Weiße-Linie-Defekt","Klauenfäule","Überwuchs","sonstiger Befund"];
const KEY = "kp_entries_v1";

const $ = (id)=>document.getElementById(id);
const holding = $("holding");
const farmName = $("farmName");
const visitDate = $("visitDate");
const trimmer = $("trimmer");
const animal = $("animal");
const note = $("note");

const fromDate = $("fromDate");
const toDate = $("toDate");

const vlPart=$("vlPart"), vrPart=$("vrPart"), hlPart=$("hlPart"), hrPart=$("hrPart");
const vlFind=$("vlFind"), vrFind=$("vrFind"), hlFind=$("hlFind"), hrFind=$("hrFind");

const tblBody = document.querySelector("#tbl tbody");
const countBadge = $("countBadge");
const luBadge = $("luBadge");
const recText = $("recText");
const syncState = $("syncState");

let miniChart, reportChart;
let lameness = "";   // "Ja" | "Nein"
let other = "";      // "Ja" | "Nein"
let lastEntry = null;

function todayISO(){
  const d = new Date();
  const z = (n)=>String(n).padStart(2,"0");
  return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())}`;
}

function loadEntries(){
  try{ return JSON.parse(localStorage.getItem(KEY) || "[]"); }
  catch{ return []; }
}
function saveEntries(entries){
  localStorage.setItem(KEY, JSON.stringify(entries));
}

function setSeg(segId, val){
  const seg = $(segId);
  [...seg.querySelectorAll(".btn")].forEach(b=>{
    b.classList.toggle("selected", b.dataset.val === val);
  });
}

function validateHolding(h){
  return /^\d{6}$/.test((h||"").trim());
}

function fillBefundSelect(sel){
  BEFUNDE.forEach(b=>{
    const o = document.createElement("option");
    o.value = b; o.textContent = b;
    sel.appendChild(o);
  });
}
[vlFind,vrFind,hlFind,hrFind].forEach(fillBefundSelect);

function badgeFor(b){
  if(!b) return ["—","badge"];
  if(b==="gesund") return ["gesund","badge ok"];
  if(b==="Überwuchs") return ["Überwuchs","badge warn"];
  return [b,"badge bad"];
}
function updateHoofBadges(){
  const [t1,c1]=badgeFor(vlFind.value); $("vlBadge").textContent=t1; $("vlBadge").className=c1;
  const [t2,c2]=badgeFor(vrFind.value); $("vrBadge").textContent=t2; $("vrBadge").className=c2;
  const [t3,c3]=badgeFor(hlFind.value); $("hlBadge").textContent=t3; $("hlBadge").className=c3;
  const [t4,c4]=badgeFor(hrFind.value); $("hrBadge").textContent=t4; $("hrBadge").className=c4;
}
[vlFind,vrFind,hlFind,hrFind].forEach(s=>s.addEventListener("change", updateHoofBadges));

function currentContext(){
  return {
    holding: holding.value.trim(),
    farmName: farmName.value.trim(),
    visitDate: visitDate.value || todayISO(),
    trimmer: trimmer.value.trim(),
  };
}

function buildEntry(){
  const ctx = currentContext();
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    holding: ctx.holding,
    farmName: ctx.farmName,
    date: ctx.visitDate,
    trimmer: ctx.trimmer,
    animal: animal.value.trim(),
    lameness,
    other,
    hooves: {
      VL: { part: vlPart.value, find: vlFind.value },
      VR: { part: vrPart.value, find: vrFind.value },
      HL: { part: hlPart.value, find: hlFind.value },
      HR: { part: hrPart.value, find: hrFind.value },
    },
    note: note.value.trim()
  };
}

function clearAnimalOnly(){
  animal.value = "";
  note.value = "";
  lameness = ""; other = "";
  setSeg("lamenessSeg","");
  setSeg("otherSeg","");
  [vlPart,vrPart,hlPart,hrPart].forEach(s=>s.value="");
  [vlFind,vrFind,hlFind,hrFind].forEach(s=>s.value="");
  updateHoofBadges();
}

function copyPrev(){
  if(!lastEntry) return;
  lameness = lastEntry.lameness || "";
  other = lastEntry.other || "";
  setSeg("lamenessSeg", lameness);
  setSeg("otherSeg", other);
  vlPart.value = lastEntry.hooves?.VL?.part || "";
  vrPart.value = lastEntry.hooves?.VR?.part || "";
  hlPart.value = lastEntry.hooves?.HL?.part || "";
  hrPart.value = lastEntry.hooves?.HR?.part || "";
  vlFind.value = lastEntry.hooves?.VL?.find || "";
  vrFind.value = lastEntry.hooves?.VR?.find || "";
  hlFind.value = lastEntry.hooves?.HL?.find || "";
  hrFind.value = lastEntry.hooves?.HR?.find || "";
  note.value = lastEntry.note || "";
  updateHoofBadges();
}

function saveOne(next=false){
  const ctx = currentContext();
  if(!validateHolding(ctx.holding)){
    alert("Bitte eine 6-stellige luxemburgische Betriebsnummer eingeben.");
    holding.focus();
    return;
  }
  if(!animal.value.trim()){
    alert("Bitte Tiernummer eingeben.");
    animal.focus();
    return;
  }
  const entry = buildEntry();
  const entries = loadEntries();
  entries.push(entry);
  saveEntries(entries);
  lastEntry = entry;
  render();
  if(next) clearAnimalOnly();
}

function withinRange(dateStr, from, to){
  if(!from && !to) return true;
  const d = new Date(dateStr);
  const f = from ? new Date(from) : new Date("2000-01-01");
  const t = to ? new Date(to) : new Date("2099-12-31");
  return d >= f && d <= t;
}

function entriesForHolding(h){
  return loadEntries().filter(e => e.holding === h);
}

function countsFor(entries){
  const counts = Object.fromEntries(BEFUNDE.map(b=>[b,0]));
  for(const e of entries){
    for(const k of ["VL","VR","HL","HR"]){
      const f = e.hooves?.[k]?.find;
      if(f && counts[f] != null) counts[f]++;
    }
  }
  return counts;
}

function recommend(entries){
  const counts = countsFor(entries);
  const totalKrank = Object.entries(counts).filter(([k])=>k!=="gesund").reduce((a,[,v])=>a+v,0);
  const lCount = entries.filter(e=>e.lameness==="Ja").length;
  const lRate = entries.length ? lCount/entries.length : 0;

  const lines = [];
  const share = (k)=> totalKrank ? (counts[k]/totalKrank) : 0;

  if(!entries.length) return "Noch keine Daten für diesen Betrieb.";

  // Rules (simple, practical)
  if(totalKrank>0 && (share("Mortellaro")>=0.25 || counts["Mortellaro"]>=10)){
    lines.push("• Mortellaro häufig → Hygiene/Spaltenpflege, ggf. Fußbad/Desinfektion, Laufgänge trocken halten.");
  }
  if(counts["Sohlengeschwür"]>=5){
    lines.push("• Sohlengeschwür auffällig → Liegekomfort/Bettung prüfen, harte Kanten & Rutschigkeit reduzieren.");
  }
  if(counts["Weiße-Linie-Defekt"]>=5){
    lines.push("• Weiße-Linie-Defekte → Laufflächen/Steine/Drehpunkte prüfen, Rutschigkeit reduzieren.");
  }
  if(counts["Klauenfäule"]>=3){
    lines.push("• Klauenfäule → Nässe/Hygiene prüfen, Laufwege & Spalten sauber, Behandlung nach Befund.");
  }
  if(counts["Überwuchs"]>=8){
    lines.push("• Überwuchs häufig → Pflegeintervall anpassen, Abrieb/Laufflächen & Fütterung (Struktur) prüfen.");
  }
  if(lRate>=0.10){
    lines.push("• Lahmheitsquote hoch → Priorität: schmerzhafte Läsionen behandeln + Ursachen im Stallmanagement gezielt angehen.");
  }
  if(!lines.length) lines.push("Keine Auffälligkeiten nach Regeln erkannt.");
  return lines.join("\n");
}

function updateBadges(){
  const h = holding.value.trim();
  const ok = validateHolding(h);
  luBadge.textContent = ok ? `LU: ok (${h})` : "LU: prüfen";
  luBadge.className = ok ? "badge ok" : "badge warn";
  const all = loadEntries();
  countBadge.textContent = `${all.length} Einträge`;
}

function renderTable(entries){
  tblBody.innerHTML = "";
  const rows = entries
    .slice(-20)
    .reverse();
  for(const e of rows){
    const tr = document.createElement("tr");
    const fmtHoof = (key)=>{
      const p = e.hooves?.[key]?.part || "";
      const f = e.hooves?.[key]?.find || "";
      if(!p && !f) return "—";
      return `${p||""} ${f||""}`.trim();
    };
    tr.innerHTML = `
      <td>${e.date||""}</td>
      <td>${e.animal||""}</td>
      <td>${e.lameness||"—"}</td>
      <td>${fmtHoof("VL")}</td>
      <td>${fmtHoof("VR")}</td>
      <td>${fmtHoof("HL")}</td>
      <td>${fmtHoof("HR")}</td>
    `;
    tblBody.appendChild(tr);
  }
}

function buildCharts(){
  const h = holding.value.trim();
  const allFor = h ? entriesForHolding(h) : [];
  const counts = countsFor(allFor);

  // Mini chart (top 5 excluding gesund)
  const pairs = Object.entries(counts).filter(([k])=>k!=="gesund").sort((a,b)=>b[1]-a[1]).slice(0,5);
  const labels = pairs.map(p=>p[0]);
  const data = pairs.map(p=>p[1]);

  if(miniChart) miniChart.destroy();
  miniChart = new Chart($("miniChart"), {
    type: "bar",
    data: { labels, datasets: [{ label:"Top-Befunde", data }] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display:false } },
      scales: {
        x: { ticks: { color:"#cbd6ff", font:{size:12} } },
        y: { ticks: { color:"#cbd6ff", font:{size:12} } }
      }
    }
  });

  // Report chart with date filter
  const f = fromDate.value;
  const t = toDate.value;
  const filtered = allFor.filter(e => withinRange(e.date, f, t));
  const c2 = countsFor(filtered);
  const labels2 = Object.keys(c2);
  const data2 = Object.values(c2);

  if(reportChart) reportChart.destroy();
  reportChart = new Chart($("reportChart"), {
    type: "pie",
    data: { labels: labels2, datasets: [{ label:"Befunde", data: data2 }] },
    options: {
      plugins: { legend: { position:"bottom", labels:{ color:"#cbd6ff", font:{size:12} } } }
    }
  });

  recText.textContent = recommend(filtered);
  renderTable(filtered);
}

function exportCSV(){
  const h = holding.value.trim();
  if(!validateHolding(h)){ alert("Bitte gültige Betriebsnummer wählen."); return; }
  const f = fromDate.value, t = toDate.value;
  const entries = entriesForHolding(h).filter(e=>withinRange(e.date,f,t));
  const header = [
    "Datum","Betriebsnr","Betriebsname","Tiernummer","Lahmheit","Sonstiges",
    "VL_Teil","VL_Befund","VR_Teil","VR_Befund","HL_Teil","HL_Befund","HR_Teil","HR_Befund","Bemerkung","Klauenpfleger"
  ];
  const lines = [header.join(";")];
  for(const e of entries){
    const line = [
      e.date, e.holding, e.farmName||"", e.animal, e.lameness||"", e.other||"",
      e.hooves?.VL?.part||"", e.hooves?.VL?.find||"",
      e.hooves?.VR?.part||"", e.hooves?.VR?.find||"",
      e.hooves?.HL?.part||"", e.hooves?.HL?.find||"",
      e.hooves?.HR?.part||"", e.hooves?.HR?.find||"",
      (e.note||"").replace(/\n/g," "), e.trimmer||""
    ].map(v=>String(v??"").replace(/;/g,","));
    lines.push(line.join(";"));
  }
  const blob = new Blob([lines.join("\n")], {type:"text/csv;charset=utf-8"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href=url;
  a.download = `Klauenpflege_${h}_${f||"alle"}-${t||"alle"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

async function exportPDF(){
  const h = holding.value.trim();
  if(!validateHolding(h)){ alert("Bitte gültige Betriebsnummer wählen."); return; }
  const f = fromDate.value, t = toDate.value;
  const entries = entriesForHolding(h).filter(e=>withinRange(e.date,f,t));
  const counts = countsFor(entries);
  const lCount = entries.filter(e=>e.lameness==="Ja").length;
  const lRate = entries.length ? (lCount/entries.length) : 0;

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit:"pt", format:"a4" });
  const margin = 40;
  let y = 50;

  doc.setFont("helvetica","bold");
  doc.setFontSize(18);
  doc.text("Betriebsbericht – Klauenbefunde", margin, y);
  y += 22;

  doc.setFont("helvetica","normal");
  doc.setFontSize(12);
  const ctx = currentContext();
  doc.text(`Betriebsnummer: ${h}`, margin, y); y+=16;
  if(ctx.farmName) { doc.text(`Betrieb: ${ctx.farmName}`, margin, y); y+=16; }
  doc.text(`Zeitraum: ${f||"—"} bis ${t||"—"}`, margin, y); y+=16;
  doc.text(`Tiere dokumentiert: ${entries.length}`, margin, y); y+=16;
  doc.text(`Lahm (Anzahl): ${lCount}   Lahmheitsquote: ${(lRate*100).toFixed(1)}%`, margin, y); y+=22;

  // Simple counts table
  doc.setFont("helvetica","bold");
  doc.text("Befundübersicht (Summe über alle 4 Klauen)", margin, y); y+=14;
  doc.setFont("helvetica","normal");

  const rows = Object.entries(counts);
  for(const [k,v] of rows){
    if(y>760){ doc.addPage(); y=50; }
    doc.text(`${k}: ${v}`, margin, y);
    y+=14;
  }
  y+=10;
  doc.setFont("helvetica","bold");
  doc.text("Handlungsempfehlung", margin, y); y+=14;
  doc.setFont("helvetica","normal");
  const rec = recommend(entries);
  const recLines = doc.splitTextToSize(rec, 520);
  doc.text(recLines, margin, y);

  doc.save(`Betriebsbericht_${h}.pdf`);
}

function render(){
  updateBadges();
  buildCharts();
}

function init(){
  // default dates
  visitDate.value = todayISO();
  fromDate.value = "";
  toDate.value = "";

  // segmented controls
  $("lamenessSeg").addEventListener("click",(e)=>{
    const b = e.target.closest(".btn"); if(!b) return;
    lameness = b.dataset.val;
    setSeg("lamenessSeg", lameness);
  });
  $("otherSeg").addEventListener("click",(e)=>{
    const b = e.target.closest(".btn"); if(!b) return;
    other = b.dataset.val;
    setSeg("otherSeg", other);
  });

  // buttons
  $("btnSave").addEventListener("click", ()=>saveOne(false));
  $("btnSaveNext").addEventListener("click", ()=>saveOne(true));
  $("btnClear").addEventListener("click", clearAnimalOnly);
  $("btnCopyPrev").addEventListener("click", copyPrev);
  $("btnExportCSV").addEventListener("click", exportCSV);
  $("btnExportPDF").addEventListener("click", exportPDF);

  // reactive updates
  [holding, farmName, fromDate, toDate].forEach(el=>el.addEventListener("input", render));
  [fromDate, toDate].forEach(el=>el.addEventListener("change", render));
  holding.addEventListener("input", ()=>{
    holding.value = holding.value.replace(/\D/g,"").slice(0,6);
    render();
  });

  // network indicator
  const updNet = ()=>{
    syncState.textContent = navigator.onLine ? "online" : "offline bereit";
  };
  window.addEventListener("online", updNet);
  window.addEventListener("offline", updNet);
  updNet();

  render();
}

// Service worker
if("serviceWorker" in navigator){
  window.addEventListener("load", async ()=>{
    try{ await navigator.serviceWorker.register("./sw.js"); }
    catch(e){ console.warn("SW failed", e); }
  });
}

init();
