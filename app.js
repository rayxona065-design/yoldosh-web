"use strict";
{
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const pad = n => String(n).padStart(2, "0");
const hm = d => { d = new Date(d); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const dt = d => { d = new Date(d); return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + " " + hm(d); };

const HOME0 = { lat: 40.38640, lon: 71.78640 };
const DEF = {
  theme: "light",
  apiKey: "",
  model: "claude-sonnet-5-5",
  patient: {
    name: "Karimov Abdulla (namuna)",
    age: 78,
    phone: "+998 90 000 00 00",
    addr: "Fargʻona sh., namuna koʻchasi, 12-uy",
    note: "Erta bosqichdagi xotira buzilishi. Kechqurun dori ichadi.",
    found: "Men adashib qolgan boʻlishim mumkin. Iltimos, quyidagi raqamga qoʻngʻiroq qiling."
  },
  home: { ...HOME0 },
  radius: 400,
  pos: { ...HOME0, t: Date.now() },
  bat: 87,
  hr: 74,
  lastMove: Date.now(),
  routines: [
    { id: "r1", time: "06:30", title: "Uyqudan turish, nonushta", place: "Uy" },
    { id: "r2", time: "09:00", title: "Dori ichish", place: "Uy" },
    { id: "r3", time: "12:45", title: "Peshin namozi", place: "Mahalla masjidi" },
    { id: "r4", time: "16:00", title: "Bogʻda sayr", place: "Mahalla bogʻi" },
    { id: "r5", time: "21:30", title: "Uyqu", place: "Uy" }
  ],
  contacts: [
    { id: "c1", name: "Aziz", rel: "Oʻgʻli", phone: "+998 90 000 00 01", tg: "@aziz_namuna", on: true },
    { id: "c2", name: "Nodira", rel: "Qizi", phone: "+998 90 000 00 02", tg: "@nodira_namuna", on: true },
    { id: "c3", name: "Shifokor", rel: "Oilaviy shifokor", phone: "+998 90 000 00 03", tg: "", on: false }
  ],
  rules: { nFrom: "22:00", nTo: "06:00", stillMin: 90, lostSig: 30 },
  events: [],
  track: [],
  consent: false,
  consentAt: null
};

let S;
try {
  S = Object.assign(JSON.parse(JSON.stringify(DEF)), JSON.parse(localStorage.getItem("yoldosh") || "{}"));
} catch (e) {
  S = JSON.parse(JSON.stringify(DEF));
}
S.rules = Object.assign({}, DEF.rules, S.rules);

const save = () => {
  try {
    localStorage.setItem("yoldosh", JSON.stringify(S));
  } catch (e) {
    S.events = S.events.slice(-2000);
    S.track = S.track.slice(-200);
  }
};

const toast = (t, ms = 3000) => {
  const d = $("#toast");
  d.textContent = t;
  d.style.display = "block";
  clearTimeout(toast.h);
  toast.h = setTimeout(() => { d.style.display = "none"; }, ms);
};

document.documentElement.dataset.theme = S.theme;
const updateMetaTheme = () => {
  const m = $('meta[name="theme-color"]');
  if (m) m.content = S.theme === "dark" ? "#0e1b1d" : "#0f6b66";
};
updateMetaTheme();

/* ---------- PWA SERVICE WORKER & INSTALL ---------- */
let swReg = null;
if ("serviceWorker" in navigator && location.protocol !== "file:") {
  navigator.serviceWorker.register("./sw.js").then(r => { swReg = r; }).catch(() => {});
}

let deferredPrompt = null;
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  deferredPrompt = e;
  $$(".install-only").forEach(b => b.classList.add("show"));
});

async function triggerInstall() {
  if (!deferredPrompt) {
    toast("Android Chrome menyusidan (⋮) «Bosh ekranga qoʻshish»ni bosing", 4500);
    return;
  }
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  if (outcome === "accepted") {
    $$(".install-only").forEach(b => b.classList.remove("show"));
    toast("Ilova oʻrnatildi ✔");
  }
  deferredPrompt = null;
}
$("#installBtn").onclick = triggerInstall;
$("#mobInstallBtn").onclick = triggerInstall;

/* ---------- LOGIN & SHELL ---------- */
if (sessionStorage.getItem("yoldosh_in")) $("#login").style.display = "none";
$("#lbtn").onclick = () => {
  if (!$("#lu").value.trim()) return toast("Login kiriting");
  sessionStorage.setItem("yoldosh_in", "1");
  $("#login").style.display = "none";
  boot();
};
$("#lp").onkeydown = e => { if (e.key === "Enter") $("#lbtn").click(); };
$("#forgot").onclick = () => toast("Parolni tiklash uchun administratorga murojaat qiling. Prototipda istalgan login qabul qilinadi.", 5000);

const doLogout = () => { sessionStorage.removeItem("yoldosh_in"); location.reload(); };
const toggleTheme = () => {
  S.theme = S.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = S.theme;
  updateMetaTheme();
  save();
};
$("#outB").onclick = doLogout;
$("#mobOutB").onclick = doLogout;
$("#themeB").onclick = toggleTheme;
$("#mobThemeB").onclick = toggleTheme;

/* ---------- NAV ---------- */
function go(p) {
  $$("#nav button").forEach(b => b.classList.toggle("on", b.dataset.p === p));
  $$("main section").forEach(s => s.classList.toggle("on", s.id === "p-" + p));
  if (p === "map" && big) setTimeout(() => { big.invalidateSize(); big.setView([S.pos.lat, S.pos.lon]); }, 60);
  if (p === "home" && mini) setTimeout(() => mini.invalidateSize(), 60);
  if (p === "log") { unread = 0; badge(); renderLog(); }
  window.scrollTo({ top: 0, behavior: "instant" });
}
$$("#nav button").forEach(b => b.onclick = () => go(b.dataset.p));
document.addEventListener("click", e => {
  const g = e.target.closest("[data-go]");
  if (g) go(g.dataset.go);
});

/* ---------- GEO & MAPS ---------- */
function dist(a, b) {
  const R = 6371000, r = Math.PI / 180;
  const dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r;
  const x = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
const fmtD = m => m < 1000 ? Math.round(m) + " m" : (m / 1000).toFixed(2) + " km";

let mini = null, big = null, L1 = {}, L2 = {}, picking = false;
function mkMap(el, o) {
  if (typeof L === "undefined") {
    $("#" + el).innerHTML = '<div class="mut" style="padding:20px">Xarita kutubxonasi yuklanmadi.</div>';
    return null;
  }
  const m = L.map(el, { zoomControl: true, attributionControl: true }).setView([S.pos.lat, S.pos.lon], 15);
  const tl = L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
    maxZoom: 19,
    subdomains: "abcd",
    attribution: "© OpenStreetMap, © CARTO"
  }).addTo(m);
  tl.on("tileerror", () => {
    const t = $("#tileMsg");
    if (t) t.textContent = "Xarita fonini yuklash uchun internet kerak; joylashuv baribir koʻrsatiladi.";
  });
  o.zone = L.circle([S.home.lat, S.home.lon], { radius: S.radius, color: "#0f6b66", weight: 2, fillOpacity: .08 }).addTo(m);
  o.home = L.circleMarker([S.home.lat, S.home.lon], { radius: 7, color: "#0f6b66", fillColor: "#fff", fillOpacity: 1, weight: 3 }).addTo(m).bindTooltip("Uy");
  o.path = L.polyline(S.track.map(p => [p.lat, p.lon]), { color: "#e8613c", weight: 3, opacity: .7 }).addTo(m);
  o.me = L.circleMarker([S.pos.lat, S.pos.lon], { radius: 10, color: "#fff", weight: 3, fillColor: "#e8613c", fillOpacity: 1 }).addTo(m).bindTooltip(() => esc(S.patient.name));
  return m;
}
function drawMaps() {
  [[mini, L1], [big, L2]].forEach(([m, o]) => {
    if (!m) return;
    o.zone.setLatLng([S.home.lat, S.home.lon]).setRadius(S.radius);
    o.home.setLatLng([S.home.lat, S.home.lon]);
    o.me.setLatLng([S.pos.lat, S.pos.lon]);
    o.path.setLatLngs(S.track.map(p => [p.lat, p.lon]));
    o.me.setStyle({ fillColor: outside() ? "#d9483b" : "#2e9e6b" });
  });
  if (mini) mini.panTo([S.pos.lat, S.pos.lon], { animate: true });
}
const outside = () => dist(S.home, S.pos) > S.radius;

/* ---------- AUDIO / VIBRATE / NOTIFY ---------- */
function beepAlarm() {
  try {
    if (navigator.vibrate) navigator.vibrate([250, 120, 250, 120, 400]);
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    [880, 660, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, ctx.currentTime + i * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.22 + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.22);
      osc.stop(ctx.currentTime + i * 0.22 + 0.19);
    });
  } catch (e) {}
}

async function notifyUser(title, detail) {
  try {
    if (!("Notification" in window) || Notification.permission === "denied") return;
    const perm = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
    if (perm !== "granted") return;
    if (swReg && swReg.showNotification) {
      await swReg.showNotification("Yoʻldosh: " + title, { body: detail, icon: "icons/icon-192.png", vibrate: [200, 100, 200] });
    } else {
      new Notification("Yoʻldosh: " + title, { body: detail, icon: "icons/icon-192.png" });
    }
  } catch (e) {}
}

/* ---------- EVENTS & ALARMS ---------- */
let unread = 0;
function badge() {
  const b = $("#logB");
  b.textContent = unread;
  b.style.display = unread ? "inline-block" : "none";
}
function ev(level, text) {
  S.events.push({ t: simNow(), level, text });
  if (S.events.length > 5000) S.events = S.events.slice(-5000);
  if (level !== "ok") { unread++; badge(); }
  save();
  renderEvents();
}

function alarm(title, detail) {
  ev("bad", title + ". " + detail);
  beepAlarm();
  notifyUser(title, detail);
  $("#alT").textContent = "⚠ " + title;
  $("#alD").textContent = detail;

  const link = `https://maps.google.com/?q=${S.pos.lat.toFixed(5)},${S.pos.lon.toFixed(5)}`;
  const activeContacts = S.contacts.filter(c => c.on);
  const phones = activeContacts.map(c => c.phone.replace(/\s+/g, "")).filter(Boolean);
  const smsBody = `YOLDOSH: ${S.patient.name} - ${title}. Joylashuv: ${link}`;
  const smsHref = phones.length
    ? `sms:${phones.join(",")}?body=${encodeURIComponent(smsBody)}`
    : `sms:?body=${encodeURIComponent(smsBody)}`;
  $("#alSms").href = smsHref;
  $("#alarm").style.display = "block";

  activeContacts.forEach(c => {
    const msg = `YOLDOSH: ${S.patient.name} - ${title}. Joylashuv: ${link}`;
    if (port || bleChar) {
      sendDevice(`SMS,${c.phone.replace(/\s/g, "")},${msg}`);
      ev("warn", `SMS yuborildi → ${c.name} (${c.phone})`);
    } else {
      ev("warn", `SMS → ${c.name} (${c.phone})${c.tg ? " va Telegram " + c.tg : ""} [simulyatsiya]`);
    }
  });
}

$("#alOk").onclick = () => {
  $("#alarm").style.display = "none";
  ev("ok", "Ogohlantirish oila aʼzosi tomonidan koʻrildi");
};
$("#alMap").onclick = () => {
  $("#alarm").style.display = "none";
  go("map");
};

/* ---------- POSITION UPDATE ---------- */
let wasOut = null, simClock = null, lastSig = Date.now(), stillAlerted = false, sigAlerted = false;
const simNow = () => simClock ? simClock.getTime() : Date.now();
function inNight() {
  const d = new Date(simNow()), t = pad(d.getHours()) + ":" + pad(d.getMinutes()), { nFrom: a, nTo: b } = S.rules;
  return a > b ? (t >= a || t < b) : (t >= a && t < b);
}
function setPos(lat, lon) {
  const moved = dist(S.pos, { lat, lon }) > 8;
  S.pos = { lat, lon, t: simNow() };
  lastSig = Date.now();
  sigAlerted = false;
  if (moved) {
    S.lastMove = simNow();
    stillAlerted = false;
    S.track.push({ lat, lon, t: simNow() });
    if (S.track.length > 500) S.track = S.track.slice(-500);
  }
  const o = outside();
  if (wasOut === false && o) {
    if (inNight()) alarm("Kechasi uydan chiqib ketdi", `${hm(simNow())} da xavfsiz hududdan chiqdi. Uydan ${fmtD(dist(S.home, S.pos))}.`);
    else alarm("Xavfsiz hududdan chiqdi", `Uydan ${fmtD(dist(S.home, S.pos))} uzoqlashdi. Yaqinlarga xabar yuborildi.`);
  }
  if (wasOut === true && !o) ev("ok", "Xavfsiz hududga qaytdi");
  wasOut = o;
  save();
  renderStatus();
  drawMaps();
}

/* ---------- SIMULATION ---------- */
let simT = null, route = [];
const off = (m, deg) => ({
  lat: S.home.lat + m * Math.cos(deg * Math.PI / 180) / 111320,
  lon: S.home.lon + m * Math.sin(deg * Math.PI / 180) / (111320 * Math.cos(S.home.lat * Math.PI / 180))
});
function runRoute(points, stepM = 45, done) {
  clearInterval(simT);
  route = points.slice();
  simT = setInterval(() => {
    if (!route.length) { clearInterval(simT); done && done(); return; }
    const tg = route[0], cur = S.pos, d = dist(cur, tg);
    if (d <= stepM) {
      route.shift();
      setPos(tg.lat, tg.lon);
    } else {
      const f = stepM / d;
      setPos(cur.lat + (tg.lat - cur.lat) * f, cur.lon + (tg.lon - cur.lon) * f);
    }
    S.hr = 70 + Math.round(Math.random() * 12);
    S.bat = Math.max(5, S.bat - (Math.random() < .1 ? 1 : 0));
  }, 700);
}

const SC = {
  walk() {
    simClock = null;
    ev("ok", "Namoyish: odatdagi sayr boshlandi");
    runRoute([off(150, 40), off(280, 80), off(300, 140), off(180, 200), off(0, 0)], 40, () => ev("ok", "Sayr tugadi, uyga qaytdi"));
  },
  lost() {
    simClock = null;
    ev("ok", "Namoyish: bemor uydan chiqdi");
    runRoute([off(200, 60), off(380, 75), off(600, 95), off(850, 120), off(1100, 135)], 60);
  },
  night() {
    const d = new Date();
    d.setHours(2, 30, 0, 0);
    simClock = d;
    ev("warn", "Namoyish: vaqt 02:30 deb olindi");
    runRoute([off(120, 300), off(300, 290), off(520, 280)], 55);
  },
  still() {
    simClock = null;
    clearInterval(simT);
    S.lastMove = Date.now() - (S.rules.stillMin + 5) * 60000;
    stillAlerted = false;
    ev("ok", "Namoyish: uzoq vaqt harakatsizlik");
    checkTimers();
  },
  sos() {
    alarm("SOS tugmasi bosildi", `Bemor yordam soʻradi. Joylashuv: ${S.pos.lat.toFixed(5)}, ${S.pos.lon.toFixed(5)}`);
  },
  home() {
    simClock = null;
    clearInterval(simT);
    setPos(S.home.lat, S.home.lon);
    S.track = [];
    S.lastMove = Date.now();
    save();
    drawMaps();
    ev("ok", "Namoyish: bemor uyda");
  }
};

$$("[data-s]").forEach(b => b.onclick = () => {
  if (hasLiveDevice()) { toast("Jonli qurilma/GPS ulangan: namoyish oʻchirilgan"); return; }
  SC[b.dataset.s]();
});

function checkTimers() {
  const stillM = (simNow() - S.lastMove) / 60000;
  if (stillM >= S.rules.stillMin && !stillAlerted) {
    stillAlerted = true;
    alarm("Uzoq vaqt harakatsiz", `${Math.round(stillM)} daqiqadan beri joyidan qimirlamadi. ${outside() ? "Uydan tashqarida!" : "Uyda."}`);
  }
  if (hasLiveDevice() && (Date.now() - lastSig) / 60000 >= S.rules.lostSig && !sigAlerted) {
    sigAlerted = true;
    alarm("Qurilmadan signal yoʻq", `${S.rules.lostSig} daqiqadan beri joylashuv kelmayapti`);
  }
  renderStatus();
}

/* ---------- RENDER ---------- */
function renderStatus() {
  const d = dist(S.home, S.pos), o = d > S.radius, st = $("#hStatus");
  st.className = "pill " + (o ? "bad" : "ok");
  st.textContent = o ? "Xavfsiz hududdan tashqarida" : "Xavfsiz hududda";
  $("#hName").textContent = S.patient.name;
  $("#hSub").textContent = `${S.patient.age} yosh · ${S.patient.addr}`;
  $("#sDist").textContent = fmtD(d);
  $("#sDist").style.color = o ? "var(--bad)" : "";
  const ago = Math.round((Date.now() - lastSig) / 60000);
  $("#sLast").textContent = ago < 1 ? "hozir" : ago + " daq. oldin";
  $("#sBat").textContent = S.bat + "%";
  $("#sHr").textContent = S.hr + " /daq";
  $("#hCoord").textContent = S.pos.lat.toFixed(5) + ", " + S.pos.lon.toFixed(5);
}

function renderTimeline() {
  const now = hm(simNow()), done = t => t <= now;
  const html = [...S.routines].sort((a, b) => a.time.localeCompare(b.time))
    .map(r => `<div class="it ${done(r.time) ? "done" : ""}"><span class="tm">${esc(r.time)}</span>${esc(r.title)} <span class="mut">· ${esc(r.place)}</span></div>`).join("")
    + `<div class="mut" style="margin-top:4px">Hozir: ${now}${simClock ? " (namoyish vaqti)" : ""}</div>`;
  $("#todayTl").innerHTML = html;
  $("#todayTl2").innerHTML = html;
}

const col = { bad: "var(--bad)", warn: "var(--warn)", ok: "var(--ok)" };
function evHtml(e) {
  return `<div class="ev"><span class="dot" style="background:${col[e.level]}"></span><div style="flex:1">${esc(e.text)}</div><span class="t">${dt(e.t)}</span></div>`;
}
function renderEvents() {
  $("#lastEv").innerHTML = S.events.slice(-6).reverse().map(evHtml).join("") || '<div class="mut">Hali voqea yoʻq</div>';
  if ($("#p-log").classList.contains("on")) renderLog();
  renderTimeline();
}
function renderLog() {
  const f = $("#logF").value;
  $("#logList").innerHTML = S.events.filter(e => !f || e.level === f).slice().reverse().slice(0, 500).map(evHtml).join("") || '<div class="mut">Yozuv yoʻq</div>';
}
$("#logF").onchange = renderLog;
$("#csv").onclick = () => {
  const rows = [["Vaqt", "Daraja", "Voqea"], ...S.events.map(e => [dt(e.t), e.level, e.text])];
  const s = "\uFEFF" + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([s], { type: "text/csv" }));
  a.download = "yoldosh_jurnal.csv";
  a.click();
};
$("#clrLog").onclick = () => {
  if (confirm("Jurnal butunlay oʻchirilsinmi? Qaytarib boʻlmaydi.")) {
    S.events = [];
    save();
    renderEvents();
    renderLog();
  }
};

/* Routines */
function renderRout() {
  $("#routBody").innerHTML = [...S.routines].sort((a, b) => a.time.localeCompare(b.time)).map(r =>
    `<tr data-id="${r.id}">
      <td data-label="Vaqt" style="width:120px"><input type="time" data-f="time" value="${esc(r.time)}"></td>
      <td data-label="Odat"><input data-f="title" value="${esc(r.title)}"></td>
      <td data-label="Joy"><input data-f="place" value="${esc(r.place)}"></td>
      <td><button class="ghost sm" data-del>✕ Oʻchirish</button></td>
    </tr>`).join("");
  $$("#routBody input").forEach(i => i.onchange = () => {
    const r = S.routines.find(x => x.id === i.closest("tr").dataset.id);
    r[i.dataset.f] = i.value;
    save();
    renderTimeline();
  });
  $$("#routBody [data-del]").forEach(b => b.onclick = () => {
    S.routines = S.routines.filter(x => x.id !== b.closest("tr").dataset.id);
    save();
    renderRout();
    renderTimeline();
  });
}
$("#addRout").onclick = () => {
  S.routines.push({ id: uid(), time: "12:00", title: "Yangi odat", place: "Uy" });
  save();
  renderRout();
  renderTimeline();
};
function renderRules() {
  $("#nFrom").value = S.rules.nFrom;
  $("#nTo").value = S.rules.nTo;
  $("#stillMin").value = S.rules.stillMin;
  $("#lostSig").value = S.rules.lostSig;
}
$("#saveRules").onclick = () => {
  S.rules = {
    nFrom: $("#nFrom").value || "22:00",
    nTo: $("#nTo").value || "06:00",
    stillMin: Math.max(15, +$("#stillMin").value || 90),
    lostSig: Math.max(5, +$("#lostSig").value || 30)
  };
  save();
  toast("Qoidalar saqlandi");
};

/* Contacts & Patient */
function renderCont() {
  $("#contBody").innerHTML = S.contacts.map(c =>
    `<tr data-id="${c.id}">
      <td data-label="Ism"><input data-f="name" value="${esc(c.name)}"></td>
      <td data-label="Kimi"><input data-f="rel" value="${esc(c.rel)}"></td>
      <td data-label="Telefon"><input data-f="phone" type="tel" value="${esc(c.phone)}"></td>
      <td data-label="Telegram"><input data-f="tg" value="${esc(c.tg)}"></td>
      <td data-label="Xabar oladi" style="text-align:center"><input type="checkbox" data-f="on" ${c.on ? "checked" : ""} style="width:auto"></td>
      <td><button class="ghost sm" data-del>✕ Oʻchirish</button></td>
    </tr>`).join("");
  $$("#contBody input").forEach(i => i.onchange = () => {
    const c = S.contacts.find(x => x.id === i.closest("tr").dataset.id);
    c[i.dataset.f] = i.type === "checkbox" ? i.checked : i.value.trim();
    save();
  });
  $$("#contBody [data-del]").forEach(b => b.onclick = () => {
    S.contacts = S.contacts.filter(x => x.id !== b.closest("tr").dataset.id);
    save();
    renderCont();
  });
}
$("#addCont").onclick = () => {
  if (S.contacts.length >= 5) return toast("5 tadan ortiq boʻlmaydi");
  S.contacts.push({ id: uid(), name: "", rel: "", phone: "+998 ", tg: "", on: true });
  save();
  renderCont();
};
function renderPat() {
  const p = S.patient;
  $("#pName").value = p.name;
  $("#pAge").value = p.age;
  $("#pPhone").value = p.phone;
  $("#pAddr").value = p.addr;
  $("#pNote").value = p.note;
  $("#pFound").value = p.found;
}
$("#savePat").onclick = () => {
  Object.assign(S.patient, {
    name: $("#pName").value.trim() || "Bemor",
    age: +$("#pAge").value || 0,
    phone: $("#pPhone").value,
    addr: $("#pAddr").value,
    note: $("#pNote").value,
    found: $("#pFound").value
  });
  save();
  renderStatus();
  toast("Saqlandi");
};

/* Map page */
$("#rad").oninput = e => {
  S.radius = +e.target.value;
  $("#radV").textContent = fmtD(S.radius);
  drawMaps();
  save();
};
$("#setHome").onclick = () => { picking = true; toast("Xaritada uy joyini bosing"); };
$("#setMyHome").onclick = () => {
  if (!navigator.geolocation) return toast("Brauzerda geolokatsiya qoʻllab-quvvatlanmaydi");
  toast("Joylashuv aniqlanmoqda…");
  navigator.geolocation.getCurrentPosition(pos => {
    S.home = { lat: pos.coords.latitude, lon: pos.coords.longitude };
    setPos(pos.coords.latitude, pos.coords.longitude);
    if (big) big.setView([S.home.lat, S.home.lon], 16);
    ev("ok", "Uy joyi joriy GPS boʻyicha belgilandi");
    toast("Uy joyi yangilandi ✔");
  }, err => toast("GPS xatosi: " + err.message, 4500), { enableHighAccuracy: true, timeout: 10000 });
};
$("#clrTrack").onclick = () => { S.track = []; save(); drawMaps(); };
$("#center").onclick = () => big && big.setView([S.pos.lat, S.pos.lon], 16);

/* ---------- AI ASSISTANT ---------- */
function amsg(t, c) {
  const d = document.createElement("div");
  d.className = "m " + c;
  d.textContent = t;
  $("#msgs").appendChild(d);
  $("#msgs").scrollTop = 1e9;
  return d;
}
async function claude(sys, text, max = 700) {
  if (!S.apiKey) throw new Error("Sozlamalarda API kalit kiriting");
  let r;
  try {
    r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": S.apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true"
      },
      body: JSON.stringify({ model: S.model, max_tokens: max, system: sys, messages: [{ role: "user", content: text }] })
    });
  } catch (e) {
    throw new Error("Internetga ulanib boʻlmadi");
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(r.status === 401 ? "API kalit notoʻgʻri" : "API xatosi " + r.status + " " + (j.error?.message || ""));
  return (j.content || []).filter(b => b.type === "text").map(b => b.text).join("").trim();
}
let aBusy = false;
async function ask(preset) {
  const q = (typeof preset === "string" ? preset : $("#aq").value).trim();
  if (!q || aBusy) return;
  aBusy = true;
  if (typeof preset !== "string") $("#aq").value = "";
  amsg(q, "u");
  const w = amsg("Oʻylayapman…", "s");
  const ctx = `Bemor: ${S.patient.name}, ${S.patient.age} yosh. Manzil: ${S.patient.addr}. Eslatma: ${S.patient.note}
Hozirgi holat: ${outside() ? "xavfsiz hududdan TASHQARIDA" : "xavfsiz hududda"}, uydan ${fmtD(dist(S.home, S.pos))}, koordinata ${S.pos.lat.toFixed(5)},${S.pos.lon.toFixed(5)}. Batareya ${S.bat}%, yurak ${S.hr}/daq.
Xavfsiz hudud radiusi: ${S.radius} m. Kunlik odatlar: ${S.routines.map(r => r.time + " " + r.title + " (" + r.place + ")").join("; ")}.
Soʻnggi voqealar:\n${S.events.slice(-80).map(e => dt(e.t) + " [" + e.level + "] " + e.text).join("\n")}`;
  try {
    const a = await claude("Sen «Yoʻldosh» ilovasining yordamchisisan. Xotirasi zaif keksa odamning oilasiga oʻzbek tilida, qisqa va mehribon ohangda javob ber (2-5 gap). Faqat berilgan maʼlumotga tayan, oʻylab topma. Tashxis qoʻyma; xavfli holatda yaqinlar bilan bogʻlanishni va kerak boʻlsa 103 ga qoʻngʻiroq qilishni tavsiya qil.", ctx + "\n\nSavol: " + q);
    w.className = "m a";
    w.textContent = a;
  } catch (e) {
    w.textContent = "Xato: " + e.message;
  }
  aBusy = false;
}
$("#asend").onclick = () => ask();
$("#aq").onkeydown = e => { if (e.key === "Enter") ask(); };
$$("[data-q]").forEach(b => b.onclick = () => ask(b.dataset.q));

/* ---------- SETTINGS ---------- */
function renderSet() {
  $("#apiKey").value = S.apiKey;
  $("#model").value = S.model;
  $("#consent").checked = !!S.consent;
  $("#consentD").textContent = S.consentAt ? "Rozilik qayd etilgan: " + dt(S.consentAt) : "Rozilik hali belgilanmagan.";
}
$("#showK").onclick = () => { const i = $("#apiKey"); i.type = i.type === "password" ? "text" : "password"; };
$("#saveSet").onclick = () => {
  S.apiKey = $("#apiKey").value.trim();
  S.model = $("#model").value;
  save();
  toast("Saqlandi");
};
$("#testApi").onclick = async () => {
  $("#saveSet").click();
  $("#apiMsg").textContent = "Tekshirilmoqda…";
  try {
    const t = await claude("Oʻzbekcha javob ber.", "Bir soʻz bilan: tayyormisan?", 20);
    $("#apiMsg").textContent = "API ishlayapti ✔ " + t;
  } catch (e) {
    $("#apiMsg").textContent = "Xato: " + e.message;
  }
};
$("#consent").onchange = e => {
  S.consent = e.target.checked;
  S.consentAt = e.target.checked ? Date.now() : null;
  save();
  renderSet();
  ev("ok", e.target.checked ? "Kuzatuvga rozilik qayd etildi" : "Rozilik bekor qilindi");
};
$("#exportAll").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...S, apiKey: "" }, null, 2)], { type: "application/json" }));
  a.download = "yoldosh_malumot.json";
  a.click();
};
$("#resetAll").onclick = () => {
  if (confirm("Barcha maʼlumot (bemor, yaqinlar, jurnal) oʻchirilsinmi? Qaytarib boʻlmaydi.")) {
    localStorage.removeItem("yoldosh");
    location.reload();
  }
};

/* ---------- DEVICES: PHONE GPS + BLE + WEB SERIAL ---------- */
let port = null, writer = null;
let bleDev = null, bleChar = null;
let gpsWatch = null;

const hasLiveDevice = () => !!(port || bleDev || gpsWatch !== null);

function updateModePills() {
  const live = hasLiveDevice();
  const label = gpsWatch !== null ? "Telefon GPS faol"
    : bleDev ? "Bluetooth ulangan"
    : port ? "USB ulangan"
    : "Namoyish rejimi";
  [$("#modeP"), $("#mobModeP")].forEach(el => {
    if (!el) return;
    el.textContent = label;
    el.className = "pill " + (live ? "ok" : "warn");
  });
}

function serLog(t) {
  const p = $("#serlog");
  p.textContent = (p.textContent + t + "\n").split("\n").slice(-60).join("\n");
  p.scrollTop = 1e9;
}

async function sendDevice(line) {
  if (writer) {
    try {
      await writer.write(new TextEncoder().encode(line + "\n"));
      serLog("→ USB: " + line);
    } catch (e) { serLog("USB yuborib boʻlmadi: " + e.message); }
  } else if (bleChar) {
    try {
      await bleChar.writeValue(new TextEncoder().encode(line + "\n"));
      serLog("→ BLE: " + line);
    } catch (e) { serLog("BLE yuborib boʻlmadi: " + e.message); }
  }
}

function nmea(l) {
  const p = l.split(",");
  if (!/RMC$/.test(p[0]) || p[2] !== "A") return null;
  const cv = (v, h) => {
    const d = Math.floor(+v / 100), m = +v - d * 100;
    let x = d + m / 60;
    if (h === "S" || h === "W") x = -x;
    return x;
  };
  return { lat: cv(p[3], p[4]), lon: cv(p[5], p[6]) };
}

function onLine(l) {
  l = l.trim();
  if (!l) return;
  serLog("← " + l);
  if (l.startsWith("GPS,")) {
    const [, a, b, c] = l.split(",");
    if (isFinite(+a) && isFinite(+b)) {
      if (c) S.bat = +c;
      setPos(+a, +b);
    }
  } else if (l.startsWith("HR,")) {
    S.hr = +l.split(",")[1] || S.hr;
    renderStatus();
  } else if (l === "SOS") {
    SC.sos();
  } else if (l.startsWith("$")) {
    const g = nmea(l);
    if (g) setPos(g.lat, g.lon);
  }
}

// 1) Android / Browser Phone GPS
$("#gpsBtn").onclick = () => {
  if (gpsWatch !== null) {
    navigator.geolocation.clearWatch(gpsWatch);
    gpsWatch = null;
    $("#gpsBtn").textContent = "Telefon GPS ni yoqish";
    $("#devSt").textContent = hasLiveDevice() ? "Ulangan" : "Ulanmagan";
    $("#devSt").className = "pill " + (hasLiveDevice() ? "ok" : "warn");
    updateModePills();
    ev("ok", "Telefon GPS kuzatuvi toʻxtatildi");
    return;
  }
  if (!navigator.geolocation) return toast("Brauzerda GPS qoʻllab-quvvatlanmaydi");
  clearInterval(simT);
  simClock = null;
  gpsWatch = navigator.geolocation.watchPosition(
    pos => {
      const { latitude, longitude, accuracy } = pos.coords;
      if (navigator.getBattery) {
        navigator.getBattery().then(b => { S.bat = Math.round(b.level * 100); }).catch(() => {});
      }
      serLog(`← GPS (${Math.round(accuracy)}m): ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`);
      setPos(latitude, longitude);
    },
    err => {
      serLog("GPS xato: " + err.message);
      toast("GPS ruxsati berilmadi yoki HTTPS kerak: " + err.message, 5000);
    },
    { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
  );
  $("#gpsBtn").textContent = "Telefon GPS ni oʻchirish";
  $("#devSt").textContent = "Telefon GPS faol";
  $("#devSt").className = "pill ok";
  updateModePills();
  ev("ok", "Telefon GPS kuzatuvi yoqildi");
};

// 2) Web Bluetooth (BLE Nordic UART Service for ESP32 on Android Chrome)
const NUS_SVC = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_RX = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
const NUS_TX = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

$("#bleBtn").onclick = async () => {
  if (bleDev) {
    try { bleDev.gatt.disconnect(); } catch (e) {}
    bleDev = null; bleChar = null;
    $("#bleBtn").textContent = "Bluetooth (ESP32 BLE)";
    $("#devSt").textContent = hasLiveDevice() ? "Ulangan" : "Ulanmagan";
    $("#devSt").className = "pill " + (hasLiveDevice() ? "ok" : "warn");
    updateModePills();
    return;
  }
  if (!navigator.bluetooth) {
    return toast("Web Bluetooth faqat Android/Desktop Chrome (HTTPS yoki localhost) da ishlaydi.", 5000);
  }
  try {
    bleDev = await navigator.bluetooth.requestDevice({
      filters: [{ services: [NUS_SVC] }],
      optionalServices: [NUS_SVC]
    });
    bleDev.addEventListener("gattserverdisconnected", () => {
      bleDev = null; bleChar = null;
      $("#bleBtn").textContent = "Bluetooth (ESP32 BLE)";
      $("#devSt").textContent = hasLiveDevice() ? "Ulangan" : "Ulanmagan";
      $("#devSt").className = "pill " + (hasLiveDevice() ? "ok" : "warn");
      updateModePills();
      serLog("BLE aloqa uzildi");
    });
    const srv = await bleDev.gatt.connect();
    const svc = await srv.getPrimaryService(NUS_SVC);
    const tx = await svc.getCharacteristic(NUS_TX);
    try { bleChar = await svc.getCharacteristic(NUS_RX); } catch (e) {}
    clearInterval(simT); simClock = null;
    let bleBuf = "";
    tx.addEventListener("characteristicvaluechanged", e => {
      bleBuf += new TextDecoder().decode(e.target.value);
      let i;
      while ((i = bleBuf.indexOf("\n")) >= 0) {
        onLine(bleBuf.slice(0, i));
        bleBuf = bleBuf.slice(i + 1);
      }
    });
    await tx.startNotifications();
    $("#bleBtn").textContent = "Bluetooth uzish";
    $("#devSt").textContent = "BLE ulangan";
    $("#devSt").className = "pill ok";
    updateModePills();
    ev("ok", "Qurilma Bluetooth (BLE) orqali ulandi");
  } catch (e) {
    bleDev = null; bleChar = null;
    toast("Bluetooth ulanmadi: " + e.message, 5000);
  }
};

// 3) USB Serial (Desktop Chrome/Edge)
$("#serBtn").onclick = async () => {
  if (port) {
    try { await port.close(); } catch (e) {}
    port = null; writer = null;
    $("#serBtn").textContent = "USB (Kompyuter)";
    $("#devSt").textContent = hasLiveDevice() ? "Ulangan" : "Ulanmagan";
    $("#devSt").className = "pill " + (hasLiveDevice() ? "ok" : "warn");
    updateModePills();
    return;
  }
  if (!navigator.serial) {
    return toast("Android telefonda USB Serial oʻrniga «Telefon GPS» yoki «Bluetooth (ESP32 BLE)» dan foydalaning.", 5000);
  }
  try {
    port = await navigator.serial.requestPort();
    await port.open({ baudRate: 115200 });
    writer = port.writable.getWriter();
    clearInterval(simT); simClock = null;
    $("#serBtn").textContent = "USB uzish";
    $("#devSt").textContent = "USB ulangan";
    $("#devSt").className = "pill ok";
    updateModePills();
    ev("ok", "Qurilma USB orqali ulandi");
    const rd = port.readable.pipeThrough(new TextDecoderStream()).getReader();
    let buf = "";
    (async () => {
      try {
        for (;;) {
          const { value, done } = await rd.read();
          if (done) break;
          buf += value;
          let i;
          while ((i = buf.indexOf("\n")) >= 0) {
            onLine(buf.slice(0, i));
            buf = buf.slice(i + 1);
          }
        }
      } catch (e) {
        serLog("Aloqa uzildi");
      }
    })();
  } catch (e) {
    port = null; writer = null;
    toast("Ulanmadi: " + e.message, 5000);
  }
};

// Code tabs on Qurilma page
$$("[data-code]").forEach(b => b.onclick = () => {
  $$("[data-code]").forEach(x => x.classList.toggle("on", x === b));
  $("#codeUsb").style.display = b.dataset.code === "usb" ? "block" : "none";
  $("#codeBle").style.display = b.dataset.code === "ble" ? "block" : "none";
});

/* ---------- BOOT ---------- */
let booted = false;
function boot() {
  if (booted) return;
  booted = true;
  mini = mkMap("minimap", L1);
  big = mkMap("bigmap", L2);
  if (big) {
    big.on("click", e => {
      if (!picking) return;
      picking = false;
      S.home = { lat: e.latlng.lat, lon: e.latlng.lng };
      save();
      drawMaps();
      renderStatus();
      ev("ok", "Uy joyi yangilandi");
    });
  }
  $("#rad").value = S.radius;
  $("#radV").textContent = fmtD(S.radius);
  wasOut = outside();
  updateModePills();
  renderStatus();
  renderEvents();
  renderRout();
  renderRules();
  renderCont();
  renderPat();
  renderSet();
  badge();
  if (!S.events.length) ev("ok", "Yoʻldosh ishga tushirildi (namoyish maʼlumotlari bilan)");
  amsg("Salom! Bemorning bugungi yurishi, odatlari yoki xavfli holatlar haqida soʻrang.", "s");
  setInterval(checkTimers, 15000);
  setInterval(renderTimeline, 60000);
}
if (sessionStorage.getItem("yoldosh_in")) boot();
}
