(function () {
  "use strict";

  var LEGACY_KEY = "multitool-week-board-v1";
  var LEGACY_ACCOUNTS_KEY = "multitool-week-board-accounts-v1";
  var LEGACY_CURRENT_KEY = "multitool-week-board-current-v1";
  var LEGACY_DATA_PREFIX = "multitool-week-board-v1:";
  var STORE_NS = "week-board:v2:";
  var ACCOUNTS_KEY = STORE_NS + "accounts";
  var CURRENT_KEY = STORE_NS + "session";
  var DATA_PREFIX = STORE_NS + "data:";
  var HASH_ITERATIONS = 2000;
  var DAY_NAMES = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"];
  var DAY_SHORT = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
  var MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var COLORS = ["#2b6cb0", "#b83280", "#2f855a", "#b7791f", "#6b46c1", "#c05621", "#2c7a7b", "#975a16", "#4a5568", "#c53030"];

  var weekStart = mondayOf(new Date());
  var todayIdx = isoIdx(new Date());
  var filterUndone = false;
  var openKey = null;
  var storageOK = true;
  var schedDay = todayIdx;
  var schedMode = "base";
  var state = { subjects: [], schedule: {}, homework: {}, weekOverrides: {}, times: [], profile: { name: "", className: "", school: "" } };

  var board = document.getElementById("board");
  var rangeEl = document.getElementById("range");
  var progressEl = document.getElementById("progress");
  var filterBtn = document.getElementById("filter");
  var foot = document.getElementById("foot");
  var overlay = document.getElementById("overlay");
  var schedTabsEl = document.getElementById("sched-tabs");
  var slist = document.getElementById("slist");
  var schedEmpty = document.getElementById("sched-empty");
  var schedMsg = document.getElementById("sched-msg");
  var addForm = document.getElementById("add-form");
  var subjectInput = document.getElementById("subject-input");
  var toastEl = document.getElementById("toast");
  var toastTimer = null;
  var lastTrigger = null;
  var importOverlay = document.getElementById("import-overlay");
  var importFile = document.getElementById("import-file");
  var importFileName = document.getElementById("import-file-name");
  var importTextEl = document.getElementById("import-text");
  var importPreview = document.getElementById("import-preview");
  var applyImportBtn = document.querySelector('[data-act="apply-import"]');
  var importData = null;
  var lastImportTrigger = null;
  var accounts = [];
  var currentAccount = null;
  var authMode = "login";
  var authEl = document.getElementById("auth");
  var appEl = document.getElementById("app");
  var authForm = document.getElementById("auth-form");
  var authNumber = document.getElementById("auth-number");
  var authPassword = document.getElementById("auth-password");
  var authPassword2 = document.getElementById("auth-password2");
  var authPassword2Label = document.getElementById("auth-password2-label");
  var authMsg = document.getElementById("auth-msg");
  var authSubmit = document.getElementById("auth-submit");
  var authTabsEl = document.querySelector(".auth-tabs");
  var cabinetEl = document.getElementById("cabinet-overlay");
  var cabSub = document.getElementById("cab-sub");
  var cabName = document.getElementById("cab-name");
  var cabClass = document.getElementById("cab-class");
  var cabSchool = document.getElementById("cab-school");
  var cabProfileMsg = document.getElementById("cab-profile-msg");
  var cabTimes = document.getElementById("cab-times");
  var cabTimesMsg = document.getElementById("cab-times-msg");
  var cabPassOld = document.getElementById("cab-pass-old");
  var cabPassNew = document.getElementById("cab-pass-new");
  var cabPassNew2 = document.getElementById("cab-pass-new2");
  var cabPassMsg = document.getElementById("cab-pass-msg");
  var cabDataMsg = document.getElementById("cab-data-msg");
  var importDataFile = document.getElementById("import-data-file");
  var lastCabinetTrigger = null;
  var authSaved = document.getElementById("auth-saved");
  var authSavedList = document.getElementById("auth-saved-list");
  var authImportFile = document.getElementById("auth-import-file");
  var cabAccounts = document.getElementById("cab-accounts");
  var cabAccountsMsg = document.getElementById("cab-accounts-msg");
  var cabDeletePass = document.getElementById("cab-delete-pass");
  var importAllFile = document.getElementById("import-all-file");
  var guestFile = document.getElementById("guest-file");
  var brandSub = document.querySelector(".brand p");
  var cabPublishMsg = document.getElementById("cab-publish-msg");
  var GUEST_DONE_KEY = "week-board:v2:guest-done";
  var GUEST_FLAG_KEY = "week-board:v2:guest-mode";
  var readOnly = false;
  var guestMode = false;
  var published = null;
  var guestDone = {};

  function uid() { return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  function iso(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function addDays(d, n) {
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    x.setDate(x.getDate() + n);
    return x;
  }
  function mondayOf(date) {
    var d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    var wd = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - wd);
    return d;
  }
  function isoIdx(date) { return ((date.getDay() + 6) % 7) + 1; }
  function dayDate(day) { return addDays(weekStart, day - 1); }
  function todayIso() { return iso(new Date()); }

  function dayList(day) {
    var over = state.weekOverrides[iso(dayDate(day))];
    return over || state.schedule[day] || [];
  }
  function hasOverride(day) {
    return !!state.weekOverrides[iso(dayDate(day))];
  }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function subject(id) {
    for (var i = 0; i < state.subjects.length; i++) if (state.subjects[i].id === id) return state.subjects[i];
    return { id: id, name: "Предмет", color: "#9aa5b4" };
  }
  function hwKey(subjectId, dateIso) { return subjectId + "|" + dateIso; }
  function hwEntry(subjectId, dateIso) { return state.homework[hwKey(subjectId, dateIso)] || null; }
  function escAttr(s) { return esc(s).replace(/'/g, "&#39;"); }

  function normalize(raw) {
    var out = {
      subjects: [],
      schedule: {},
      homework: {},
      weekOverrides: {},
      times: [],
      profile: { name: "", className: "", school: "" }
    };
    if (raw && Array.isArray(raw.subjects)) {
      raw.subjects.forEach(function (s) {
        if (s && typeof s.id === "string" && typeof s.name === "string" && s.name.trim()) {
          out.subjects.push({ id: s.id, name: s.name.slice(0, 60), color: typeof s.color === "string" ? s.color : COLORS[out.subjects.length % COLORS.length] });
        }
      });
    }
    var ids = {};
    out.subjects.forEach(function (s) { ids[s.id] = true; });
    for (var d = 1; d <= 7; d++) {
      var list = raw && raw.schedule && Array.isArray(raw.schedule[d]) ? raw.schedule[d] : [];
      out.schedule[d] = list.filter(function (id) { return ids[id]; });
    }
    if (raw && raw.homework && typeof raw.homework === "object") {
      Object.keys(raw.homework).forEach(function (k) {
        var v = raw.homework[k];
        if (typeof v === "string" && v.trim()) out.homework[k] = { text: v.slice(0, 2000), done: false };
        else if (v && typeof v.text === "string" && v.text.trim()) out.homework[k] = { text: v.text.slice(0, 2000), done: !!v.done };
      });
    }
    if (raw && raw.weekOverrides && typeof raw.weekOverrides === "object") {
      Object.keys(raw.weekOverrides).forEach(function (key) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !Array.isArray(raw.weekOverrides[key])) return;
        out.weekOverrides[key] = raw.weekOverrides[key].filter(function (id) { return ids[id]; });
      });
    }
    if (raw && Array.isArray(raw.times)) {
      out.times = raw.times.slice(0, 12).map(function (t) { return typeof t === "string" ? t.slice(0, 20) : ""; });
    }
    if (raw && raw.profile && typeof raw.profile === "object") {
      out.profile = {
        name: typeof raw.profile.name === "string" ? raw.profile.name.slice(0, 40) : "",
        className: typeof raw.profile.className === "string" ? raw.profile.className.slice(0, 20) : "",
        school: typeof raw.profile.school === "string" ? raw.profile.school.slice(0, 80) : ""
      };
    }
    return out;
  }

  function emptyState() {
    return { subjects: [], schedule: {}, homework: {}, weekOverrides: {}, times: [], profile: { name: "", className: "", school: "" } };
  }

  function removeAccountData(number) {
    try { localStorage.removeItem(DATA_PREFIX + number); } catch (e) { }
  }
  function clearSession() {
    try { localStorage.removeItem(CURRENT_KEY); } catch (e) { }
  }
  function migrateStorage() {
    try {
      if (localStorage.getItem(ACCOUNTS_KEY)) return;
      var legacyAccounts = localStorage.getItem(LEGACY_ACCOUNTS_KEY);
      if (!legacyAccounts) return;
      var list = JSON.parse(legacyAccounts);
      if (!Array.isArray(list) || !list.length) return;
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
      list.forEach(function (acc) {
        if (!acc || !acc.number) return;
        var data = localStorage.getItem(LEGACY_DATA_PREFIX + acc.number);
        if (data && !localStorage.getItem(DATA_PREFIX + acc.number)) {
          localStorage.setItem(DATA_PREFIX + acc.number, data);
        }
      });
      var session = localStorage.getItem(LEGACY_CURRENT_KEY);
      if (session && !localStorage.getItem(CURRENT_KEY)) localStorage.setItem(CURRENT_KEY, session);
    } catch (e) { }
  }

  function accountDataKey() { return currentAccount ? DATA_PREFIX + currentAccount : null; }

  function loadState() {
    state = emptyState();
    var key = accountDataKey();
    if (!key) return;
    try {
      var raw = localStorage.getItem(key);
      if (raw) state = normalize(JSON.parse(raw));
    } catch (e) { storageOK = false; }
  }
  function persist() {
    var key = accountDataKey();
    if (!key) return;
    try {
      localStorage.setItem(key, JSON.stringify(state));
      storageOK = true;
    } catch (e) {
      storageOK = false;
      renderFoot();
    }
  }

  function sha256(text) {
    function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }
    var K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes = [];
    var utf8 = unescape(encodeURIComponent(String(text)));
    for (var i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    var hi = Math.floor(bitLen / 4294967296), lo = bitLen >>> 0;
    bytes.push((hi >>> 24) & 255, (hi >>> 16) & 255, (hi >>> 8) & 255, hi & 255);
    bytes.push((lo >>> 24) & 255, (lo >>> 16) & 255, (lo >>> 8) & 255, lo & 255);
    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = (bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) | (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3];
      }
      for (t = 16; t < 64; t++) {
        var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (h + S1 + ch + K[t] + w[t]) | 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = "";
    for (var j = 0; j < 8; j++) out += ("00000000" + (H[j] >>> 0).toString(16)).slice(-8);
    return out;
  }

  function hashPassword(password, salt, iterations) {
    var value = salt + ":" + password;
    var count = iterations || HASH_ITERATIONS;
    for (var i = 0; i < count; i++) value = sha256(value);
    return value;
  }

  function randomSalt() {
    var bytes = new Uint8Array(8);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
    else for (var i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    var out = "";
    for (var j = 0; j < bytes.length; j++) out += ("0" + bytes[j].toString(16)).slice(-2);
    return out;
  }

  function readAccounts() {
    try {
      var raw = localStorage.getItem(ACCOUNTS_KEY);
      if (!raw) return [];
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.filter(function (a) {
        return a && typeof a.number === "string" && typeof a.salt === "string" && typeof a.hash === "string";
      });
    } catch (e) { return []; }
  }

  function writeAccounts(list) {
    try { localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list)); }
    catch (e) { storageOK = false; }
  }

  function findAccount(number) {
    for (var i = 0; i < accounts.length; i++) if (accounts[i].number === number) return accounts[i];
    return null;
  }

  function authError(message) { authMsg.textContent = message; }

  function setAuthMode(mode) {
    authMode = mode === "register" ? "register" : "login";
    Array.prototype.forEach.call(authTabsEl.querySelectorAll("[data-auth-tab]"), function (tab) {
      tab.setAttribute("aria-selected", String(tab.getAttribute("data-auth-tab") === authMode));
    });
    var register = authMode === "register";
    authPassword2.hidden = !register;
    authPassword2Label.hidden = !register;
    authSubmit.textContent = register ? "Создать аккаунт" : "Войти";
    authPassword.setAttribute("autocomplete", register ? "new-password" : "current-password");
    authPassword.value = "";
    authPassword2.value = "";
    authNumber.removeAttribute("aria-invalid");
    authPassword.removeAttribute("aria-invalid");
    authPassword2.removeAttribute("aria-invalid");
    authMsg.textContent = "";
  }

  function showAuth(mode) {
    authEl.hidden = false;
    appEl.hidden = true;
    if (!cabinetEl.hidden) closeCabinet();
    if (!overlay.hidden) closeSchedule();
    if (!importOverlay.hidden) closeImport();
    setAuthMode(mode || (accounts.length ? "login" : "register"));
    renderSavedAccounts();
    if (!authNumber.value) authNumber.focus();
  }

  function showApp() {
    authEl.hidden = true;
    appEl.hidden = false;
    render();
  }

  function signIn(number) {
    readOnly = false;
    guestMode = false;
    document.body.classList.remove("is-guest");
    try { localStorage.removeItem(GUEST_FLAG_KEY); } catch (e) { }
    if (brandSub) brandSub.textContent = "расписание и домашка — без оценок";
    currentAccount = number;
    try { localStorage.setItem(CURRENT_KEY, number); } catch (e) { }
    authForm.reset();
    authMsg.textContent = "";
    loadState();
    showApp();
    toast("Вы вошли как № " + number);
  }

  function signOut() {
    persist();
    clearSession();
    currentAccount = null;
    state = emptyState();
    openKey = null;
    filterUndone = false;
    showAuth("login");
    authNumber.value = "";
  }

  function migrateLegacy(number) {
    try {
      if (accounts.length !== 1) return;
      var legacy = localStorage.getItem(LEGACY_KEY);
      var target = DATA_PREFIX + number;
      if (legacy && !localStorage.getItem(target)) localStorage.setItem(target, legacy);
    } catch (e) { }
  }

  function initAuth() {
    migrateStorage();
    accounts = readAccounts();
    var saved = null;
    try { saved = localStorage.getItem(CURRENT_KEY); } catch (e) { }
    if (saved && findAccount(saved)) {
      currentAccount = saved;
      loadState();
      showApp();
      return;
    }
    var guestFlag = null;
    try { guestFlag = localStorage.getItem(GUEST_FLAG_KEY); } catch (e) { }
    if (guestFlag) {
      enterGuest();
      return;
    }
    showAuth(accounts.length ? "login" : "register");
  }
  function toast(text) {
    toastEl.textContent = text;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove("show"); }, 1700);
  }

  function totalLessons() {
    var n = 0;
    for (var d = 1; d <= 7; d++) n += (state.schedule[d] || []).length;
    return n;
  }

  function formatRange() {
    var end = addDays(weekStart, 6);
    var m1 = MONTHS_GEN[weekStart.getMonth()];
    var m2 = MONTHS_GEN[end.getMonth()];
    if (weekStart.getMonth() === end.getMonth()) return weekStart.getDate() + " — " + end.getDate() + " " + m2 + " " + end.getFullYear();
    if (weekStart.getFullYear() === end.getFullYear()) return weekStart.getDate() + " " + m1 + " — " + end.getDate() + " " + m2 + " " + end.getFullYear();
    return weekStart.getDate() + " " + m1 + " " + weekStart.getFullYear() + " — " + end.getDate() + " " + m2 + " " + end.getFullYear();
  }

  function renderRange() {
    rangeEl.textContent = formatRange();
  }

  function renderProgress(doneCount, total) {
    if (!total) {
      progressEl.innerHTML = "<p>На этой неделе заданий нет</p>";
      return;
    }
    var pct = Math.round(doneCount / total * 100);
    progressEl.innerHTML = '<div class="bar" aria-hidden="true"><span style="width:' + pct + '%"></span></div>' +
      "<p>Сделано " + doneCount + " из " + total + "</p>";
  }

  function editorHtml(key, text, idx) {
    return '<div class="editor" data-test="hw-editor">' +
      '<label class="sr-only" for="ed-' + idx + '">Домашнее задание</label>' +
      '<textarea id="ed-' + idx + '" data-test="hw-input" rows="3" maxlength="2000" placeholder="Что задали?">' + esc(text) + "</textarea>" +
      '<div class="editor-actions">' +
      '<button class="mini-btn primary" type="button" data-act="save" data-key="' + escAttr(key) + '" data-test="hw-save">Сохранить</button>' +
      '<button class="mini-btn" type="button" data-act="cancel">Отмена</button>' +
      (text ? '<button class="linkish" type="button" data-act="del" data-key="' + escAttr(key) + '">Удалить</button>' : "") +
      "</div></div>";
  }

  function cardHtml(subjectId, dateIso, idx, lessonIndex) {
    var subj = subject(subjectId);
    var key = hwKey(subjectId, dateIso);
    var entry = hwEntry(subjectId, dateIso);
    var text = entry ? entry.text : "";
    var done = entry ? !!entry.done : false;
    if (readOnly) done = !!guestDone[key];
    if (filterUndone && done) return "";
    var isOpen = openKey === key;
    var time = (state.times && state.times[lessonIndex]) || "";

    var body = isOpen
      ? editorHtml(key, text, idx)
      : '<p class="card-hw' + (text ? "" : " is-empty") + '" data-test="hw-text">' + (text ? esc(text) : "Задания нет") + "</p>" +
        '<div class="card-foot">' +
        (text
          ? '<label class="done"><input type="checkbox" data-act="done" data-key="' + escAttr(key) + '" data-test="hw-done"' + (done ? " checked" : "") + '><span>готово</span></label>'
          : "") +
        '<button class="edit" type="button" data-act="edit" data-key="' + escAttr(key) + '" data-test="hw-toggle" aria-label="Изменить задание: ' + escAttr(subj.name) + '">изм.</button>' +
        "</div>";

    return '<article class="card' + (done && text ? " is-done" : "") + '" style="--subj:' + esc(subj.color) + '" data-test="lesson-card" data-key="' + escAttr(key) + '">' +
      (time ? '<p class="card-time">' + esc(time) + "</p>" : "") +
      '<p class="card-subj">' + esc(subj.name) + "</p>" + body + "</article>";
  }

  function dayHtml(day, stats) {
    var date = dayDate(day);
    var ids = dayList(day);
    var isToday = iso(date) === todayIso();
    var overridden = hasOverride(day);
    var cards = "";
    var shown = 0;
    ids.forEach(function (id, i) {
      var key = hwKey(id, iso(date));
      var entry = state.homework[key];
      if (filterUndone && entry && entry.done) return;
      cards += cardHtml(id, iso(date), day + "-" + i, i);
      shown++;
    });

    var body;
    if (!ids.length) {
      body = '<p class="day-note">нет уроков</p>';
    } else if (!shown) {
      body = '<p class="day-note">всё сделано</p>';
    } else {
      body = cards;
    }

    return '<section class="day' + (isToday ? " is-today" : "") + '" data-day="' + day + '">' +
      '<div class="day-head">' +
      '<span class="dname">' + DAY_SHORT[day - 1] + "</span>" +
      '<span class="ddate">' + date.getDate() + "</span>" +
      (overridden ? '<span class="day-flag" title="Изменено на эту неделю">изм.</span>' : "") +
      '<button class="day-add" type="button" data-act="add-day" data-day="' + day + '" aria-label="Добавить урок: ' + DAY_NAMES[day - 1] + '">+</button>' +
      "</div>" +
      '<div class="day-body">' + body + "</div></section>";
  }

  function countWeek() {
    var total = 0, done = 0;
    for (var d = 1; d <= 7; d++) {
      var dateIso = iso(dayDate(d));
      dayList(d).forEach(function (id) {
        var hwKeyValue = hwKey(id, dateIso);
        var entry = state.homework[hwKeyValue];
        if (entry && entry.text) {
          total++;
          if (readOnly ? !!guestDone[hwKeyValue] : !!entry.done) done++;
        }
      });
    }
    return { total: total, done: done };
  }

  function onboarding() {
    return '<div class="hero">' +
      "<h2>Соберите своё расписание</h2>" +
      "<p>Добавьте уроки по дням — на доске появятся карточки, где можно записать домашнее задание и отметить его выполненным. Оценок здесь нет.</p>" +
      '<div class="hero-actions">' +
      '<button class="btn primary" type="button" data-act="open-schedule">Добавить уроки</button>' +
      '<button class="btn ghost" type="button" data-act="demo" data-test="load-demo">Посмотреть пример</button>' +
      "</div></div>";
  }

  function renderBoard() {
    if (!totalLessons()) {
      board.innerHTML = readOnly ? guestEmpty() : onboarding();
      return;
    }
    var html = "";
    for (var d = 1; d <= 7; d++) html += dayHtml(d);
    board.innerHTML = html;
    var stats = countWeek();
    renderProgress(stats.done, stats.total);
  }

  function renderFoot() {
    if (readOnly && guestMode) {
      var klass = state.profile && state.profile.className ? esc(state.profile.className) : "Расписание класса";
      var school = state.profile && state.profile.school ? " · " + esc(state.profile.school) : "";
      foot.innerHTML = "<p>" + klass + school + " · только просмотр</p>" +
        '<button class="linkish" type="button" data-act="guest-exit">Вход</button>';
      return;
    }
    var note = storageOK ? "Данные хранятся только в этом браузере." : "Сохранение недоступно: изменения пропадут после закрытия страницы.";
    var klass = state.profile && state.profile.className ? " · " + esc(state.profile.className) : "";
    foot.innerHTML = "<p>Аккаунт № " + esc(currentAccount || "—") + klass +
      ' · <button class="linkish" type="button" data-act="open-cabinet">Кабинет</button>' +
      ' · <button class="linkish" type="button" data-act="logout">Выйти</button></p>' +
      "<p>" + note + "</p>" +
      '<button class="linkish" type="button" data-act="clear-all">Очистить дневник</button>';
  }

  function render() {
    renderRange();
    filterBtn.setAttribute("aria-pressed", String(filterUndone));
    renderBoard();
    renderFoot();
  }

  function viewList() {
    if (schedMode === "week") {
      var over = state.weekOverrides[iso(dayDate(schedDay))];
      if (over) return over;
    }
    return state.schedule[schedDay] || [];
  }
  function editList() {
    if (schedMode === "week") {
      var key = iso(dayDate(schedDay));
      if (!state.weekOverrides[key]) state.weekOverrides[key] = (state.schedule[schedDay] || []).slice();
      return state.weekOverrides[key];
    }
    return state.schedule[schedDay] || (state.schedule[schedDay] = []);
  }

  function renderSchedule() {
    var weekMode = schedMode === "week";
    var resetBtn = document.getElementById("reset-override");
    var sub = document.getElementById("sched-sub");
    if (sub) sub.textContent = weekMode ? "Только эта неделя: " + formatRange() : "Основное — повторяется каждую неделю";
    if (resetBtn) resetBtn.hidden = !(weekMode && hasOverride(schedDay));
    Array.prototype.forEach.call(document.querySelectorAll(".sched-mode"), function (b) {
      b.setAttribute("aria-selected", String(b.getAttribute("data-mode") === schedMode));
    });

    var tabs = "";
    for (var d = 1; d <= 7; d++) {
      var marked = weekMode && hasOverride(d);
      tabs += '<button class="sched-tab" type="button" role="tab" data-sched-day="' + d + '" aria-selected="' + (d === schedDay) + '">' + DAY_SHORT[d - 1] + (marked ? '<span class="over-dot" aria-hidden="true">·</span>' : "") + "</button>";
    }
    schedTabsEl.innerHTML = tabs;

    var ids = viewList();
    var rows = "";
    ids.forEach(function (id, i) {
      var subj = subject(id);
      rows += '<li class="srow">' +
        '<span class="snum" aria-hidden="true">' + (i + 1) + "</span>" +
        '<span class="sdot" style="background:' + esc(subj.color) + '" aria-hidden="true"></span>' +
        '<span class="sname">' + esc(subj.name) + "</span>" +
        '<button class="mini" type="button" data-act="up" data-id="' + escAttr(id) + '" aria-label="Поднять ' + escAttr(subj.name) + '"' + (i === 0 ? " disabled" : "") + ">↑</button>" +
        '<button class="mini" type="button" data-act="down" data-id="' + escAttr(id) + '" aria-label="Опустить ' + escAttr(subj.name) + '"' + (i === ids.length - 1 ? " disabled" : "") + ">↓</button>" +
        '<button class="mini del" type="button" data-act="remove" data-id="' + escAttr(id) + '" aria-label="Убрать ' + escAttr(subj.name) + '">×</button>' +
        "</li>";
    });
    slist.innerHTML = rows;
    slist.hidden = ids.length === 0;
    schedEmpty.hidden = ids.length !== 0;

    var options = "";
    state.subjects.forEach(function (s) { options += '<option value="' + escAttr(s.name) + '"></option>'; });
    document.getElementById("subject-options").innerHTML = options;
  }

  function openSchedule(day, trigger) {
    lastTrigger = trigger || null;
    schedDay = day || todayIdx;
    schedMode = "base";
    schedMsg.textContent = "";
    subjectInput.value = "";
    subjectInput.removeAttribute("aria-invalid");
    overlay.hidden = false;
    document.body.classList.add("lock");
    renderSchedule();
    subjectInput.focus();
  }
  function closeSchedule() {
    overlay.hidden = true;
    document.body.classList.remove("lock");
    if (lastTrigger && document.body.contains(lastTrigger)) lastTrigger.focus();
  }

  /* --- личный кабинет --- */

  var cabTimesDraft = [];

  function cabinetMsg(el, text, ok) {
    el.textContent = text || "";
    el.className = "cab-msg" + (ok ? " is-ok" : "");
  }

  function openCabinet(trigger) {
    lastCabinetTrigger = trigger || null;
    fillCabinet();
    cabinetEl.hidden = false;
    document.body.classList.add("lock");
    cabName.focus();
  }
  function closeCabinet() {
    cabinetEl.hidden = true;
    if (overlay.hidden && importOverlay.hidden && authEl.hidden) document.body.classList.remove("lock");
    if (lastCabinetTrigger && document.body.contains(lastCabinetTrigger)) lastCabinetTrigger.focus();
  }
  function fillCabinet() {
    var klass = state.profile && state.profile.className ? " · " + state.profile.className : "";
    cabSub.textContent = "Аккаунт № " + currentAccount + klass;
    cabName.value = (state.profile && state.profile.name) || "";
    cabClass.value = (state.profile && state.profile.className) || "";
    cabSchool.value = (state.profile && state.profile.school) || "";
    cabinetMsg(cabProfileMsg, "");
    cabinetMsg(cabTimesMsg, "");
    cabinetMsg(cabPassMsg, "");
    cabinetMsg(cabDataMsg, "");
    cabPassOld.value = "";
    cabPassNew.value = "";
    cabPassNew2.value = "";
    cabTimesDraft = state.times.length ? state.times.slice() : ["", "", "", "", "", ""];
    renderCabTimes();
    renderCabAccounts();
  }
  function renderCabTimes() {
    var rows = "";
    cabTimesDraft.forEach(function (value, i) {
      rows += '<div class="cab-time"><span>Урок ' + (i + 1) + "</span>" +
        '<input type="text" maxlength="20" value="' + escAttr(value) + '" placeholder="08:30–09:15" data-time-index="' + i + '" aria-label="Время ' + (i + 1) + ' урока">' +
        '<button class="mini del" type="button" data-act="remove-time" data-index="' + i + '" aria-label="Убрать время урока ' + (i + 1) + '">×</button></div>';
    });
    cabTimes.innerHTML = rows;
  }
  function saveTimes() {
    var values = cabTimesDraft.map(function (v) { return String(v || "").trim().slice(0, 20); });
    while (values.length && !values[values.length - 1]) values.pop();
    state.times = values;
    persist();
    renderBoard();
    cabinetMsg(cabTimesMsg, "Звонки сохранены.", true);
    toast("Звонки сохранены");
  }
  function saveProfile() {
    state.profile = {
      name: cabName.value.replace(/\s+/g, " ").trim().slice(0, 40),
      className: cabClass.value.replace(/\s+/g, " ").trim().slice(0, 20),
      school: cabSchool.value.replace(/\s+/g, " ").trim().slice(0, 80)
    };
    persist();
    renderFoot();
    var klass = state.profile.className ? " · " + state.profile.className : "";
    cabSub.textContent = "Аккаунт № " + currentAccount + klass;
    cabinetMsg(cabProfileMsg, "Профиль сохранён.", true);
    toast("Профиль сохранён");
  }
  function changePassword() {
    var acc = findAccount(currentAccount);
    if (!acc) { cabinetMsg(cabPassMsg, "Аккаунт не найден."); return; }
    if (hashPassword(cabPassOld.value, acc.salt, acc.iter || HASH_ITERATIONS) !== acc.hash) {
      cabinetMsg(cabPassMsg, "Текущий пароль неверный.");
      cabPassOld.focus();
      return;
    }
    var next = cabPassNew.value;
    if (next.length < 4) { cabinetMsg(cabPassMsg, "Новый пароль — минимум 4 символа."); cabPassNew.focus(); return; }
    if (next !== cabPassNew2.value) { cabinetMsg(cabPassMsg, "Новые пароли не совпадают."); cabPassNew2.focus(); return; }
    acc.salt = randomSalt();
    acc.hash = hashPassword(next, acc.salt);
    acc.iter = HASH_ITERATIONS;
    writeAccounts(accounts);
    cabPassOld.value = "";
    cabPassNew.value = "";
    cabPassNew2.value = "";
    cabinetMsg(cabPassMsg, "Пароль изменён.", true);
    toast("Пароль изменён");
  }
  function renderSavedAccounts() {
    if (!accounts.length) {
      authSaved.hidden = true;
      authSavedList.innerHTML = "";
      return;
    }
    var html = "";
    accounts.forEach(function (acc) {
      var meta = "";
      try {
        var data = JSON.parse(localStorage.getItem(DATA_PREFIX + acc.number) || "null");
        if (data && data.profile && data.profile.className) meta = data.profile.className;
      } catch (e) { }
      html += '<button class="auth-account" type="button" data-act="pick-account" data-number="' + escAttr(acc.number) + '">№ ' +
        esc(acc.number) + (meta ? "<span>" + esc(meta) + "</span>" : "") + "</button>";
    });
    authSavedList.innerHTML = html;
    authSaved.hidden = false;
  }

  function collectAllData() {
    var data = {};
    accounts.forEach(function (acc) {
      try {
        var raw = localStorage.getItem(DATA_PREFIX + acc.number);
        if (raw) data[acc.number] = JSON.parse(raw);
      } catch (e) { }
    });
    return {
      app: "week-board",
      kind: "accounts",
      version: 2,
      exportedAt: new Date().toISOString(),
      accounts: accounts.slice(),
      data: data
    };
  }

  function downloadText(text, filename, type) {
    var blob = new Blob([text], { type: type || "text/plain" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  function downloadJson(payload, filename) {
    downloadText(JSON.stringify(payload, null, 2), filename, "application/json");
  }

  function exportAll() {
    try {
      downloadJson(collectAllData(), "week-board-accounts-" + iso(new Date()) + ".json");
      cabinetMsg(cabAccountsMsg, "Копия всех аккаунтов сохранена.", true);
      toast("Копия всех аккаунтов сохранена");
    } catch (e) {
      cabinetMsg(cabAccountsMsg, "Не удалось сохранить копию.");
    }
  }

  function readGuestDone() {
    try {
      var raw = localStorage.getItem(GUEST_DONE_KEY);
      var obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) { return {}; }
  }
  function saveGuestDone() {
    try { localStorage.setItem(GUEST_DONE_KEY, JSON.stringify(guestDone)); } catch (e) { }
  }
  function publishedSource(data) {
    if (data && data.data && data.data.subjects) return data.data;
    return data;
  }
  function enterGuest(data) {
    var src = data || (window.DIARY_DATA && typeof window.DIARY_DATA === "object" ? window.DIARY_DATA : null);
    readOnly = true;
    guestMode = true;
    currentAccount = null;
    published = src ? publishedSource(src) : null;
    state = published ? normalize(published) : emptyState();
    guestDone = readGuestDone();
    weekStart = mondayOf(new Date());
    openKey = null;
    if (authEl) authEl.hidden = true;
    appEl.hidden = false;
    document.body.classList.add("is-guest");
    if (brandSub) brandSub.textContent = "расписание класса · только просмотр";
    try { localStorage.setItem(GUEST_FLAG_KEY, "1"); } catch (e) { }
    render();
    if (!published) toast("Расписание ещё не опубликовано");
  }
  function exitGuest() {
    readOnly = false;
    guestMode = false;
    published = null;
    state = emptyState();
    guestDone = {};
    document.body.classList.remove("is-guest");
    if (brandSub) brandSub.textContent = "расписание и домашка — без оценок";
    try { localStorage.removeItem(GUEST_FLAG_KEY); } catch (e) { }
    showAuth(accounts.length ? "login" : "register");
  }
  function guestEmpty() {
    return '<div class="hero">' +
      "<h2>Расписание ещё не опубликовано</h2>" +
      "<p>Попросите того, кто заполняет дневник, нажать «Скачать diary-data.js» в кабинете и положить файл рядом с сайтом. Или загрузите файл вручную.</p>" +
      '<div class="hero-actions">' +
      '<button class="btn primary" type="button" data-act="guest-import">Загрузить файл</button>' +
      '<button class="btn ghost" type="button" data-act="guest-exit">Вход</button>' +
      "</div></div>";
  }
  function publishData() {
    try {
      var homework = {};
      Object.keys(state.homework).forEach(function (key) {
        var item = state.homework[key];
        if (item && item.text) homework[key] = { text: item.text, done: false };
      });
      var payload = {
        app: "week-board",
        kind: "published",
        version: 2,
        publishedAt: new Date().toISOString(),
        profile: state.profile,
        times: state.times.slice(),
        subjects: state.subjects,
        schedule: state.schedule,
        weekOverrides: state.weekOverrides,
        homework: homework
      };
      downloadText("window.DIARY_DATA = " + JSON.stringify(payload, null, 2) + ";\n", "diary-data.js", "text/javascript");
      cabinetMsg(cabPublishMsg, "Файл сохранён. Положите diary-data.js рядом с index.html и обновите сайт.", true);
      toast("Файл для класса сохранён");
    } catch (e) {
      cabinetMsg(cabPublishMsg, "Не удалось подготовить файл.");
    }
  }

  function importAccountsText(text) {
    var payload = JSON.parse(String(text || ""));
    if (!payload || payload.kind !== "accounts" || !Array.isArray(payload.accounts)) {
      throw new Error("bad backup");
    }
    if (!confirm("Добавить аккаунты из копии? Совпадающие номера будут заменены.")) {
      return { ok: false };
    }
    var added = 0, replaced = 0;
    payload.accounts.forEach(function (acc) {
      if (!acc || typeof acc.number !== "string" || typeof acc.salt !== "string" || typeof acc.hash !== "string") return;
      var idx = -1;
      for (var i = 0; i < accounts.length; i++) if (accounts[i].number === acc.number) { idx = i; break; }
      if (idx > -1) { accounts[idx] = acc; replaced++; } else { accounts.push(acc); added++; }
      var data = payload.data && payload.data[acc.number];
      if (data) {
        try { localStorage.setItem(DATA_PREFIX + acc.number, JSON.stringify(normalize(data))); } catch (e) { }
      }
    });
    writeAccounts(accounts);
    if (currentAccount && findAccount(currentAccount)) {
      loadState();
      render();
      if (!cabinetEl.hidden) fillCabinet();
    }
    renderSavedAccounts();
    return { ok: true, added: added, replaced: replaced };
  }

  function resetAccountsInputs() {
    authImportFile.value = "";
    importAllFile.value = "";
  }

  function handleAccountsFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var res = importAccountsText(String(reader.result));
        if (!res.ok) { resetAccountsInputs(); return; }
        var msg = "Аккаунты: добавлено " + res.added + ", заменено " + res.replaced + ".";
        if (!cabinetEl.hidden) cabinetMsg(cabAccountsMsg, msg, true);
        toast(msg);
      } catch (e) {
        if (!cabinetEl.hidden) cabinetMsg(cabAccountsMsg, "Не удалось прочитать копию аккаунтов.");
        else authMsg.textContent = "Не удалось прочитать копию аккаунтов.";
      }
      resetAccountsInputs();
    };
    reader.readAsText(file, "utf-8");
  }

  function renderCabAccounts() {
    var rows = "";
    accounts.forEach(function (acc) {
      var meta = "";
      try {
        var data = JSON.parse(localStorage.getItem(DATA_PREFIX + acc.number) || "null");
        if (data && data.profile && data.profile.className) meta = data.profile.className;
      } catch (e) { }
      rows += '<li><span class="cab-acc-num">№ ' + esc(acc.number) + "</span>" +
        (meta ? '<span class="cab-acc-meta">' + esc(meta) + "</span>" : "") +
        (acc.number === currentAccount ? '<span class="cab-acc-cur">этот</span>' : "") + "</li>";
    });
    cabAccounts.innerHTML = rows;
  }

  function deleteAccount() {
    var acc = findAccount(currentAccount);
    if (!acc) { cabinetMsg(cabAccountsMsg, "Аккаунт не найден."); return; }
    if (hashPassword(cabDeletePass.value, acc.salt, acc.iter || HASH_ITERATIONS) !== acc.hash) {
      cabinetMsg(cabAccountsMsg, "Пароль неверный — аккаунт не удалён.");
      cabDeletePass.focus();
      return;
    }
    if (!confirm("Удалить аккаунт № " + currentAccount + " и весь его дневник? Это необратимо.")) return;
    var number = currentAccount;
    accounts = accounts.filter(function (a) { return a.number !== number; });
    writeAccounts(accounts);
    removeAccountData(number);
    clearSession();
    currentAccount = null;
    state = emptyState();
    cabDeletePass.value = "";
    cabinetEl.hidden = true;
    document.body.classList.remove("lock");
    showAuth(accounts.length ? "login" : "register");
    authNumber.value = "";
    toast("Аккаунт № " + number + " удалён");
  }

  function exportData() {
    try {
      var payload = { app: "week-board", version: 2, exportedAt: new Date().toISOString(), account: currentAccount, data: state };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = "week-board-backup-" + iso(new Date()) + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      cabinetMsg(cabDataMsg, "Копия сохранена в файл.", true);
    } catch (e) {
      cabinetMsg(cabDataMsg, "Не удалось сохранить копию.");
    }
  }

  function saveHomework(key, value) {
    var text = String(value || "").trim();
    if (text) {
      var prev = state.homework[key];
      state.homework[key] = { text: text.slice(0, 2000), done: prev ? !!prev.done : false };
    } else {
      delete state.homework[key];
    }
    openKey = null;
    persist();
    render();
    toast(text ? "Задание сохранено" : "Задание удалено");
  }

  function loadDemo() {
    if (totalLessons() && !confirm("Заменить текущее расписание примером?")) return;
    var names = ["Математика", "Русский язык", "Литература", "История", "Английский язык", "Физика", "Информатика", "Биология", "География", "Физкультура"];
    var subjects = names.map(function (name, i) { return { id: "d" + i + uid(), name: name, color: COLORS[i % COLORS.length] }; });
    function sid(name) {
      for (var i = 0; i < subjects.length; i++) if (subjects[i].name === name) return subjects[i].id;
      return subjects[0].id;
    }
    var schedule = {
      1: [sid("Математика"), sid("Русский язык"), sid("Литература"), sid("История"), sid("Английский язык")],
      2: [sid("Физика"), sid("Математика"), sid("Информатика"), sid("Русский язык"), sid("Физкультура")],
      3: [sid("История"), sid("Биология"), sid("Математика"), sid("Литература"), sid("География")],
      4: [sid("Русский язык"), sid("Английский язык"), sid("Физика"), sid("Математика"), sid("Информатика")],
      5: [sid("География"), sid("Биология"), sid("История"), sid("Физкультура"), sid("Литература")],
      6: [], 7: []
    };
    var base = mondayOf(new Date());
    function dateOf(day) { return iso(addDays(base, day - 1)); }
    var homework = {};
    homework[hwKey(sid("Математика"), dateOf(1))] = { text: "№ 245–248, повторить правила сложения дробей", done: true };
    homework[hwKey(sid("Литература"), dateOf(1))] = { text: "Прочитать главы 1–3, выписать две цитаты", done: false };
    homework[hwKey(sid("Физика"), dateOf(2))] = { text: "§ 12, задачи 3 и 5", done: false };
    homework[hwKey(sid("История"), dateOf(3))] = { text: "Подготовить сообщение о реформах Петра I", done: true };
    homework[hwKey(sid("Русский язык"), dateOf(4))] = { text: "Упражнение 178, повторить правописание приставок", done: false };
    homework[hwKey(sid("Литература"), dateOf(5))] = { text: "Сочинение-миниатюра «Осенний вечер»", done: false };

    state = { subjects: subjects, schedule: schedule, homework: homework, weekOverrides: {}, times: [], profile: state.profile };
    weekStart = mondayOf(new Date());
    openKey = null;
    filterUndone = false;
    persist();
    render();
    toast("Пример загружен");
  }

  function clearAll() {
    if (!confirm("Удалить расписание и все домашние задания?")) return;
    state = emptyState();
    openKey = null;
    persist();
    render();
    toast("Дневник очищен");
  }

  /* --- импорт из Дневник.ру: только расписание и домашние задания --- */

  function plural(n, forms) {
    var a = Math.abs(n) % 100, b = a % 10;
    if (a > 10 && a < 20) return forms[2];
    if (b > 1 && b < 5) return forms[1];
    if (b === 1) return forms[0];
    return forms[2];
  }

  function parseDateText(raw) {
    var s = String(raw || "").replace(/\s+/g, " ").trim();
    if (!s) return null;
    var isoMatch = s.match(/(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      var isoD = new Date(+isoMatch[1], +isoMatch[2] - 1, +isoMatch[3]);
      if (!isNaN(isoD.getTime())) return isoD;
    }
    var m = s.match(/(\d{1,2})[.\/](\d{1,2})(?:[.\/](\d{2,4}))?/);
    if (m) {
      var day = +m[1], mon = +m[2] - 1, year = m[3] ? +m[3] : new Date().getFullYear();
      if (year < 100) year += 2000;
      var d = new Date(year, mon, day);
      if (d.getFullYear() === year && d.getMonth() === mon && d.getDate() === day) return d;
    }
    var w = s.match(/(\d{1,2})\s+([а-яё]+)/i);
    if (w) {
      var idx = MONTHS_GEN.indexOf(w[2].toLowerCase());
      if (idx > -1) return new Date(new Date().getFullYear(), idx, +w[1]);
    }
    return null;
  }

  function addLessonToMap(map, date, name, hw) {
    var cleanName = String(name || "").replace(/\s+/g, " ").trim();
    if (!date || !cleanName || /^\d+([.,]\d+)?$/.test(cleanName)) return;
    var key = iso(date);
    if (!map[key]) map[key] = { date: date, lessons: [] };
    var list = map[key].lessons;
    for (var i = 0; i < list.length; i++) {
      if (list[i].name.toLowerCase() === cleanName.toLowerCase()) {
        if (hw && !list[i].hw) list[i].hw = String(hw).replace(/\s+/g, " ").trim().slice(0, 2000);
        return;
      }
    }
    list.push({
      name: cleanName.slice(0, 60),
      hw: String(hw || "").replace(/\s+/g, " ").trim().slice(0, 2000)
    });
  }

  function daysFromMap(map) {
    return Object.keys(map).map(function (k) { return map[k]; })
      .sort(function (a, b) { return a.date - b.date; });
  }

  function parseDnevnikHtml(html) {
    var doc = new DOMParser().parseFromString(html, "text/html");
    var map = {};

    Array.prototype.forEach.call(doc.querySelectorAll("table[class*='hmw']"), function (table) {
      Array.prototype.forEach.call(table.querySelectorAll("tr"), function (tr) {
        var cells = Array.prototype.map.call(tr.children, function (cell) {
          return String(cell.textContent || "").replace(/\s+/g, " ").trim();
        });
        if (cells.length < 2) return;
        var dateIdx = -1, date = null;
        for (var i = 0; i < cells.length; i++) {
          var d = parseDateText(cells[i]);
          if (d) { date = d; dateIdx = i; break; }
        }
        if (!date) return;
        var name = cells[2] && cells[2] !== cells[dateIdx] && !parseDateText(cells[2]) ? cells[2] : "";
        if (!name) {
          for (var j = dateIdx + 1; j < cells.length; j++) {
            if (cells[j] && !parseDateText(cells[j]) && !/^\d+$/.test(cells[j])) { name = cells[j]; break; }
          }
        }
        if (!name) return;
        var hw = "";
        for (var k = cells.length - 1; k > dateIdx; k--) {
          var cellText = cells[k];
          if (!cellText || cellText === name || parseDateText(cellText)) continue;
          if (/^\d{1,2}([.,]\d{1,2})?(\s*[\/|]\s*\d{1,2}([.,]\d{1,2})?)?$/.test(cellText)) continue;
          hw = cellText;
          break;
        }
        addLessonToMap(map, date, name, hw === name ? "" : hw);
      });
    });

    Array.prototype.forEach.call(doc.querySelectorAll("li[class*='current-progress-schedule__item']"), function (li) {
      var head = li.querySelector("div");
      var date = parseDateText(head ? head.textContent : li.textContent);
      if (!date) return;
      Array.prototype.forEach.call(li.querySelectorAll("li"), function (lesson) {
        var name = String(lesson.textContent || "").replace(/\s+/g, " ").trim().replace(/^\d+[.)]?\s*/, "");
        if (name) addLessonToMap(map, date, name, "");
      });
    });

    return daysFromMap(map);
  }

  function parsePlainText(text) {
    var map = {};
    var current = null;
    String(text || "").split(/\r?\n/).forEach(function (raw) {
      var line = raw.replace(/\s+/g, " ").trim();
      if (!line) return;
      var looksLikeDate = /^(пн|вт|ср|чт|пт|сб|вс|понедельник|вторник|среда|четверг|пятница|суббота|воскресенье)\b/i.test(line) ||
        /^\d{1,2}[.\/]\d{1,2}([.\/]\d{2,4})?$/.test(line);
      var date = parseDateText(line);
      if (date && looksLikeDate) {
        current = date;
        if (!map[iso(date)]) map[iso(date)] = { date: date, lessons: [] };
        return;
      }
      if (!current) return;
      var m = line.match(/^(\d{1,2})[.)]?\s+(.+)$/);
      var body = m ? m[2] : line;
      var parts = body.split(/\s+[—–-]\s+/);
      var name = (parts[0] || "").replace(/[:;.]+$/, "").trim();
      var hw = parts.length > 1 ? parts.slice(1).join(" — ").trim() : "";
      addLessonToMap(map, current, name, hw);
    });
    return daysFromMap(map);
  }

  function parseImportJson(obj) {
    var map = {};
    function push(dateText, name, hw) {
      var date = parseDateText(String(dateText || ""));
      if (date && name) addLessonToMap(map, date, name, hw || "");
    }
    if (obj && Array.isArray(obj.days)) {
      obj.days.forEach(function (d) {
        var date = d.date || d["дата"] || "";
        var lessons = d.lessons || d.items || d["уроки"] || [];
        lessons.forEach(function (l) {
          push(date, l.subject || l.name || l["предмет"], l.homework || l.hw || l["задание"] || "");
        });
      });
    } else if (Array.isArray(obj)) {
      obj.forEach(function (r) {
        push(r.date || r["дата"], r.subject || r.name || r["предмет"], r.homework || r.hw || r["задание"]);
      });
    }
    return daysFromMap(map);
  }

  function parseImportText(text) {
    var t = String(text || "").trim();
    if (!t) return [];
    if (t.charAt(0) === "<") return parseDnevnikHtml(t);
    try { return parseImportJson(JSON.parse(t)); } catch (e) { }
    return parsePlainText(t);
  }

  function showImportError(message) {
    importData = null;
    applyImportBtn.disabled = true;
    importPreview.innerHTML = '<p class="import-error" role="alert">' + esc(message) + "</p>";
  }

  function renderImportPreview() {
    if (!importData || !importData.length) {
      showImportError("Не нашли уроков и заданий. Проверьте, что сохранена страница дневника, и попробуйте ещё раз.");
      return;
    }
    var totalLessons = 0, totalHw = 0, items = "";
    importData.forEach(function (day) {
      var hw = 0;
      day.lessons.forEach(function (l) { if (l.hw) hw++; });
      totalLessons += day.lessons.length;
      totalHw += hw;
      var lines = day.lessons.map(function (l) {
        return esc(l.name) + (l.hw ? " — " + esc(l.hw) : "");
      }).join("<br>");
      items += '<li class="import-day"><p class="import-day-head"><strong>' +
        DAY_SHORT[isoIdx(day.date) - 1] + ", " + day.date.getDate() + " " + MONTHS_GEN[day.date.getMonth()] +
        "</strong><span>" + day.lessons.length + " " + plural(day.lessons.length, ["урок", "урока", "уроков"]) +
        " · " + hw + " " + plural(hw, ["задание", "задания", "заданий"]) + "</span></p>" +
        '<p class="import-day-lessons">' + lines + "</p></li>";
    });
    importPreview.innerHTML =
      '<p class="import-sum">Найдено: ' + totalLessons + " " + plural(totalLessons, ["урок", "урока", "уроков"]) +
      ", " + totalHw + " " + plural(totalHw, ["задание", "задания", "заданий"]) +
      ". Оценки не импортируются.</p>" +
      '<ul class="import-list">' + items + "</ul>";
    applyImportBtn.disabled = false;
  }

  function resetImport() {
    importData = null;
    importTextEl.value = "";
    importFile.value = "";
    importFileName.textContent = "файл не выбран";
    applyImportBtn.disabled = true;
    importPreview.innerHTML = '<p class="import-empty">Файл ещё не выбран. Подойдёт сохранённая страница «Домашние задания» или «Расписание».</p>';
  }

  function openImport(trigger) {
    lastImportTrigger = trigger || null;
    resetImport();
    importOverlay.hidden = false;
    document.body.classList.add("lock");
    var label = importOverlay.querySelector(".file-label");
    if (label) label.focus();
  }

  function closeImport() {
    importOverlay.hidden = true;
    if (overlay.hidden) document.body.classList.remove("lock");
    if (lastImportTrigger && document.body.contains(lastImportTrigger)) lastImportTrigger.focus();
  }

  function handleImportSource(text) {
    var days;
    try { days = parseImportText(text); }
    catch (e) { days = []; }
    if (!days.length) {
      showImportError("Не удалось разобрать данные. Сохраните страницу дневника и выберите файл ещё раз.");
      return;
    }
    importData = days;
    renderImportPreview();
  }

  function findOrCreateSubject(name) {
    var clean = String(name || "").replace(/\s+/g, " ").trim().slice(0, 60);
    for (var i = 0; i < state.subjects.length; i++) {
      if (state.subjects[i].name.toLowerCase() === clean.toLowerCase()) return state.subjects[i];
    }
    var subj = { id: uid(), name: clean, color: COLORS[state.subjects.length % COLORS.length] };
    state.subjects.push(subj);
    return subj;
  }

  function applyImport() {
    if (!importData || !importData.length) return;
    var lessonsCount = 0, hwCount = 0;
    importData.forEach(function (day) {
      var wd = isoIdx(day.date);
      var ids = [];
      day.lessons.forEach(function (lesson) {
        if (!lesson.name) return;
        var subj = findOrCreateSubject(lesson.name);
        if (ids.indexOf(subj.id) === -1) ids.push(subj.id);
        if (lesson.hw) {
          var key = hwKey(subj.id, iso(day.date));
          var prev = state.homework[key];
          state.homework[key] = {
            text: lesson.hw.slice(0, 2000),
            done: prev && prev.text === lesson.hw ? !!prev.done : false
          };
          hwCount++;
        }
      });
      if (ids.length) {
        state.schedule[wd] = ids;
        lessonsCount += ids.length;
      }
    });
    persist();
    weekStart = mondayOf(importData[0].date);
    openKey = null;
    closeImport();
    render();
    toast("Импорт: " + lessonsCount + " " + plural(lessonsCount, ["урок", "урока", "уроков"]) +
      ", " + hwCount + " " + plural(hwCount, ["задание", "задания", "заданий"]));
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var act = btn.getAttribute("data-act");

    if (readOnly) {
      if (act === "guest-exit") { exitGuest(); return; }
      if (act === "guest-import") { guestFile.click(); return; }
      if (["today", "week-prev", "week-next", "filter"].indexOf(act) === -1) return;
    }

    if (act === "guest-enter") { enterGuest(); return; }
    if (act === "publish") { publishData(); return; }

    if (act === "today") {
      weekStart = mondayOf(new Date());
      openKey = null;
      render();
      return;
    }
    if (act === "week-prev" || act === "week-next") {
      weekStart = addDays(weekStart, act === "week-prev" ? -7 : 7);
      openKey = null;
      render();
      return;
    }
    if (act === "filter") {
      filterUndone = !filterUndone;
      openKey = null;
      render();
      return;
    }
    if (act === "open-schedule") { openSchedule(todayIdx, btn); return; }
    if (act === "add-day") { openSchedule(Number(btn.getAttribute("data-day")), btn); return; }
    if (act === "close-schedule") { closeSchedule(); return; }
    if (act === "sched-mode") {
      schedMode = btn.getAttribute("data-mode") === "week" ? "week" : "base";
      schedMsg.textContent = "";
      renderSchedule();
      return;
    }
    if (act === "reset-override") {
      var overrideKey = iso(dayDate(schedDay));
      if (state.weekOverrides[overrideKey]) {
        delete state.weekOverrides[overrideKey];
        persist();
        renderSchedule();
        renderBoard();
        schedMsg.textContent = "День снова как в основном расписании";
      }
      return;
    }
    if (act === "open-import") { openImport(btn); return; }
    if (act === "close-import") { closeImport(); return; }
    if (act === "parse-text") { handleImportSource(importTextEl.value); return; }
    if (act === "apply-import") { applyImport(); return; }
    if (act === "clear-import") { resetImport(); return; }
    if (act === "demo") { loadDemo(); return; }
    if (act === "clear-all") { clearAll(); return; }
    if (act === "logout") { signOut(); return; }
    if (act === "open-cabinet") { openCabinet(btn); return; }
    if (act === "close-cabinet") { closeCabinet(); return; }
    if (act === "cab-schedule") { closeCabinet(); openSchedule(todayIdx, null); return; }
    if (act === "save-profile") { saveProfile(); return; }
    if (act === "save-times") { saveTimes(); return; }
    if (act === "add-time") { cabTimesDraft.push(""); renderCabTimes(); return; }
    if (act === "remove-time") {
      var timeIndex = Number(btn.getAttribute("data-index"));
      if (!isNaN(timeIndex)) { cabTimesDraft.splice(timeIndex, 1); renderCabTimes(); }
      return;
    }
    if (act === "change-password") { changePassword(); return; }
    if (act === "export-data") { exportData(); return; }
    if (act === "export-all") { exportAll(); return; }
    if (act === "delete-account") { deleteAccount(); return; }
    if (act === "pick-account") {
      setAuthMode("login");
      authNumber.value = btn.getAttribute("data-number") || "";
      authPassword.focus();
      return;
    }

    if (act === "edit") {
      var key = btn.getAttribute("data-key");
      openKey = openKey === key ? null : key;
      renderBoard();
      var ta = board.querySelector(".editor textarea");
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
      return;
    }
    if (act === "cancel") { openKey = null; renderBoard(); return; }
    if (act === "save") {
      var editor = btn.closest(".editor");
      var field = editor ? editor.querySelector("textarea") : null;
      saveHomework(btn.getAttribute("data-key"), field ? field.value : "");
      return;
    }
    if (act === "del") {
      delete state.homework[btn.getAttribute("data-key")];
      openKey = null;
      persist();
      render();
      toast("Задание удалено");
      return;
    }

    if (act === "up" || act === "down") {
      var ids = editList();
      var id = btn.getAttribute("data-id");
      var i = ids.indexOf(id);
      var j = act === "up" ? i - 1 : i + 1;
      if (i > -1 && j > -1 && j < ids.length) {
        ids.splice(j, 0, ids.splice(i, 1)[0]);
        persist();
        renderSchedule();
        renderBoard();
      }
      return;
    }
    if (act === "remove") {
      var list = editList();
      var at = list.indexOf(btn.getAttribute("data-id"));
      if (at > -1) {
        list.splice(at, 1);
        persist();
        renderSchedule();
        renderBoard();
        schedMsg.textContent = "Урок убран из этого дня";
      }
      return;
    }
    if (act === "clear-day") {
      if (!editList().length) return;
      if (!confirm("Убрать все уроки из этого дня?")) return;
      var dayIds = editList();
      dayIds.length = 0;
      persist();
      renderSchedule();
      renderBoard();
      schedMsg.textContent = "День очищен";
      return;
    }
  });

  board.addEventListener("change", function (e) {
    var box = e.target.closest('[data-act="done"]');
    if (!box) return;
    var key = box.getAttribute("data-key");
    if (readOnly) {
      if (box.checked) guestDone[key] = true; else delete guestDone[key];
      saveGuestDone();
      renderBoard();
      return;
    }
    var entry = state.homework[key];
    if (!entry) return;
    entry.done = box.checked;
    persist();
    renderBoard();
  });

  board.addEventListener("keydown", function (e) {
    var ta = e.target;
    if (ta && ta.tagName === "TEXTAREA" && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      var save = ta.closest(".editor").querySelector('[data-act="save"]');
      if (save) save.click();
      return;
    }
    if (e.key === "Escape" && openKey) {
      openKey = null;
      renderBoard();
      var edit = board.querySelector('[data-act="edit"]');
      if (edit) edit.focus();
    }
  });

  schedTabsEl.addEventListener("click", function (e) {
    var tab = e.target.closest("[data-sched-day]");
    if (!tab) return;
    schedDay = Number(tab.getAttribute("data-sched-day"));
    schedMsg.textContent = "";
    renderSchedule();
    subjectInput.focus();
  });

  addForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = subjectInput.value.replace(/\s+/g, " ").trim();
    if (!name) {
      schedMsg.textContent = "Введите название предмета";
      subjectInput.setAttribute("aria-invalid", "true");
      subjectInput.focus();
      return;
    }
    subjectInput.removeAttribute("aria-invalid");
    var subj = null;
    for (var i = 0; i < state.subjects.length; i++) {
      if (state.subjects[i].name.toLowerCase() === name.toLowerCase()) { subj = state.subjects[i]; break; }
    }
    if (!subj) {
      subj = { id: uid(), name: name.slice(0, 60), color: COLORS[state.subjects.length % COLORS.length] };
      state.subjects.push(subj);
    }
    var ids = editList();
    if (ids.indexOf(subj.id) > -1) {
      schedMsg.textContent = "Этот предмет уже есть в этот день";
      subjectInput.select();
      return;
    }
    ids.push(subj.id);
    persist();
    subjectInput.value = "";
    schedMsg.textContent = "Добавлено: " + subj.name;
    renderSchedule();
    renderBoard();
    subjectInput.focus();
  });

  overlay.addEventListener("click", function (e) {
    if (e.target === overlay) closeSchedule();
  });

  importOverlay.addEventListener("click", function (e) {
    if (e.target === importOverlay) closeImport();
  });

  importFile.addEventListener("change", function () {
    var file = importFile.files && importFile.files[0];
    if (!file) return;
    importFileName.textContent = file.name;
    var reader = new FileReader();
    reader.onload = function () {
      var buf = reader.result;
      var text = "";
      try { text = new TextDecoder("utf-8").decode(buf); } catch (e) { text = String(buf); }
      if (text.indexOf("\uFFFD") !== -1) {
        try { text = new TextDecoder("windows-1251").decode(buf); } catch (e) { }
      }
      handleImportSource(text);
    };
    reader.onerror = function () {
      showImportError("Не удалось прочитать файл. Попробуйте сохранить страницу ещё раз.");
    };
    reader.readAsArrayBuffer(file);
  });

  cabTimes.addEventListener("input", function (e) {
    var input = e.target.closest("[data-time-index]");
    if (!input) return;
    var idx = Number(input.getAttribute("data-time-index"));
    if (!isNaN(idx)) cabTimesDraft[idx] = input.value;
  });

  cabinetEl.addEventListener("click", function (e) {
    if (e.target === cabinetEl) closeCabinet();
  });

  importDataFile.addEventListener("change", function () {
    var file = importDataFile.files && importDataFile.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result));
        var src = parsed && parsed.data ? parsed.data : parsed;
        var next = normalize(src);
        var hasData = next.subjects.length || Object.keys(next.schedule).some(function (d) { return next.schedule[d].length; });
        if (!hasData) {
          cabinetMsg(cabDataMsg, "В файле нет расписания.");
          importDataFile.value = "";
          return;
        }
        if (!confirm("Заменить дневник данными из файла?")) {
          importDataFile.value = "";
          return;
        }
        state = next;
        persist();
        render();
        fillCabinet();
        cabinetMsg(cabDataMsg, "Копия загружена.", true);
        toast("Данные загружены");
      } catch (e) {
        cabinetMsg(cabDataMsg, "Не удалось прочитать файл копии.");
      }
      importDataFile.value = "";
    };
    reader.readAsText(file, "utf-8");
  });

  guestFile.addEventListener("change", function () {
    var file = guestFile.files && guestFile.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result).trim();
        var jsonText = text.replace(/^window\.DIARY_DATA\s*=\s*/, "").replace(/;\s*$/, "");
        var obj = JSON.parse(jsonText);
        if (!obj || (!obj.subjects && !(obj.data && obj.data.subjects))) throw new Error("bad");
        enterGuest(obj);
        toast("Расписание класса загружено");
      } catch (e) {
        toast("Не удалось прочитать файл расписания");
      }
      guestFile.value = "";
    };
    reader.readAsText(file, "utf-8");
  });

  authImportFile.addEventListener("change", function () {
    handleAccountsFile(authImportFile.files && authImportFile.files[0]);
  });

  importAllFile.addEventListener("change", function () {
    handleAccountsFile(importAllFile.files && importAllFile.files[0]);
  });

  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!cabinetEl.hidden) {
      e.preventDefault();
      closeCabinet();
      return;
    }
    if (!importOverlay.hidden) {
      e.preventDefault();
      closeImport();
      return;
    }
    if (!overlay.hidden) {
      e.preventDefault();
      closeSchedule();
    }
  });

  authTabsEl.addEventListener("click", function (e) {
    var tab = e.target.closest("[data-auth-tab]");
    if (!tab) return;
    setAuthMode(tab.getAttribute("data-auth-tab"));
  });

  authForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var number = authNumber.value.replace(/\D/g, "");
    var pass = authPassword.value;
    authNumber.removeAttribute("aria-invalid");
    authPassword.removeAttribute("aria-invalid");
    authPassword2.removeAttribute("aria-invalid");
    authMsg.textContent = "";
    if (!/^\d{4,20}$/.test(number)) {
      authNumber.setAttribute("aria-invalid", "true");
      authError("Номер — от 4 до 20 цифр.");
      authNumber.focus();
      return;
    }
    if (pass.length < 4) {
      authPassword.setAttribute("aria-invalid", "true");
      authError("Пароль — минимум 4 символа.");
      authPassword.focus();
      return;
    }
    if (authMode === "register") {
      if (authPassword2.value !== pass) {
        authPassword2.setAttribute("aria-invalid", "true");
        authError("Пароли не совпадают.");
        authPassword2.focus();
        return;
      }
      if (findAccount(number)) {
        setAuthMode("login");
        authNumber.value = number;
        authError("Такой номер уже есть — войдите в него.");
        authPassword.focus();
        return;
      }
      var salt = randomSalt();
      accounts.push({
        number: number,
        salt: salt,
        hash: hashPassword(pass, salt),
        iter: HASH_ITERATIONS,
        created: Date.now()
      });
      writeAccounts(accounts);
      migrateLegacy(number);
      signIn(number);
      return;
    }
    var acc = findAccount(number);
    if (!acc) {
      authError("Аккаунт с таким номером не найден.");
      authNumber.focus();
      return;
    }
    if (hashPassword(pass, acc.salt, acc.iter || HASH_ITERATIONS) !== acc.hash) {
      authPassword.setAttribute("aria-invalid", "true");
      authError("Неверный пароль.");
      authPassword.focus();
      return;
    }
    signIn(number);
  });

  initAuth();


  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

})();
