(function () {
"use strict";
var KEY = "lifeos.v1", CFG = window.LIFEOS_CONFIG || {};
var COLORS = [["#4ea8ff","Blue"],["#3ddc97","Green"],["#ffb454","Orange"],["#ff6b8a","Pink"],["#b794f6","Purple"],["#ffe066","Yellow"],["#5ee6e6","Cyan"],["#ff8a5c","Coral"]];
var MODES = { light: ["Light", 20, 10], medium: ["Medium", 40, 10], deep: ["Deep", 60, 15] };
var $ = function (i) { return document.getElementById(i); };
function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function pad(n) { return String(n).padStart(2, "0"); }
function ds(d) { return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
function today() { return ds(new Date()); }
function week() { var n = new Date(), o = [], i, d; for (i = 0; i < 7; i++) { d = new Date(n.getFullYear(), n.getMonth(), n.getDate() - (n.getDay() + 6) % 7 + i); o.push(ds(d)); } return o; }

/* ---------- state ---------- */
var S = { projects: [{ id: "p1", name: "My first project", color: COLORS[0][0], goal: 10 }], tasks: [], logs: [], habits: [], events: [], notified: {},
  pid: "p1", mode: "light", f: 20, r: 10, autoFloat: true, timer: null };
try { var raw = JSON.parse(localStorage.getItem(KEY)); if (raw && typeof raw === "object") Object.assign(S, raw); } catch (e) {}
var saveWarned = false;
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { if (!saveWarned) { saveWarned = true; toast("This browser is not saving data. Check private mode or storage."); } } }
function toast(m) { var t = $("toast"); t.textContent = m; t.style.display = "block"; clearTimeout(toast.h); toast.h = setTimeout(function () { t.style.display = "none"; }, 4500); }
function proj(id) { return S.projects.find(function (p) { return p.id === id; }); }
function color(id) { var p = proj(id); return p ? p.color : "#ffffff"; }

/* ---------- XP and difficulty ---------- */
function mult(f) { return f >= 50 ? 1.5 : f >= 30 ? 1.25 : 1; }
function taskXP() { return Math.round(10 * mult(S.f)); }
function totalXP() {
  var x = 0;
  S.logs.forEach(function (l) { x += l.xp; });
  S.tasks.forEach(function (t) { if (t.done) x += t.xp || 10; });
  S.habits.forEach(function (h) { x += 5 * Object.keys(h.days).length; });
  return x;
}
var lastLevel = null;
function renderLevel() {
  var x = totalXP(), l = Math.floor((1 + Math.sqrt(1 + 4 * x / 50)) / 2), lo = 50 * l * (l - 1), hi = 50 * l * (l + 1);
  $("lvl").textContent = "Level " + l; $("xpTxt").textContent = x + " XP, " + (hi - x) + " to next";
  $("xpBar").style.width = (x - lo) / (hi - lo) * 100 + "%";
  if (lastLevel !== null && l > lastLevel) toast("Level " + l + " reached");
  lastLevel = l;
}
function renderDiff() {
  var n = S.timer.done.length, score = S.f + 10 * n;
  var d = score < 40 ? "Easy" : score < 70 ? "Medium" : "Hard";
  $("diff").textContent = d + " session, " + n + (n === 1 ? " task" : " tasks") + " done";
  $("xpRule").textContent = "Each task is worth " + taskXP() + " XP. Each focused minute is worth " + mult(S.f) + " XP. Longer sessions and more tasks raise the difficulty.";
}

/* ---------- timer ---------- */
function fresh(phase) { var sec = (phase === "break" ? S.r : S.f) * 60; return { phase: phase, running: false, endAt: 0, left: sec, total: sec, logged: 0, done: phase === "break" && S.timer ? S.timer.done : [] }; }
if (!S.timer || !S.timer.done) S.timer = fresh("focus");
function T() { return S.timer; }
function started() { return T().left < T().total; }
/* save worked time to the selected project */
function flush() {
  var t = T(); if (t.phase !== "focus") return;
  var min = Math.floor((t.total - t.left - t.logged) / 60);
  if (min > 0) { S.logs.push({ d: today(), pid: S.pid, min: min, xp: Math.round(min * mult(S.f)) }); t.logged += min * 60; }
}
function sync() { if (T().running) T().left = Math.max(0, Math.round((T().endAt - Date.now()) / 1000)); }
var audio, lock;
function beep() {
  try {
    if (!audio) return;
    [0, .25, .5].forEach(function (at) { var o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 740; g.gain.value = .15; o.connect(g); g.connect(audio.destination); o.start(audio.currentTime + at); o.stop(audio.currentTime + at + .15); });
  } catch (e) {}
}
function notify(msg) { toast(msg); if (!window.Notification || Notification.permission !== "granted" || !navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then(function (r) { r.showNotification("LIFE OS", { body: msg, icon: "/icon-192.png" }); }).catch(function () {}); }
function wake(on) {
  if (on && navigator.wakeLock && !lock) navigator.wakeLock.request("screen").then(function (l) { lock = l; l.addEventListener("release", function () { lock = null; }); }).catch(function () {});
  if (!on && lock) { lock.release(); lock = null; }
}
function start() {
  var t = T(); if (t.running) return;
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch (e) {}
  if (S.autoFloat) float(true);
  try { if (window.Notification && Notification.permission === "default") Notification.requestPermission(); } catch (e) {}
  t.running = true; t.endAt = Date.now() + t.left * 1000; showClock = false; wake(true); save(); paint();
}
function pause() { sync(); T().running = false; wake(false); save(); paint(); }
function reset() { sync(); flush(); S.timer = fresh("focus"); wake(false); save(); paint(); renderAll(); }
function finish() {
  var t = T(); beep();
  if (t.phase === "focus") {
    flush(); S.timer = fresh("break"); S.timer.running = true; S.timer.endAt = Date.now() + S.timer.left * 1000;
    notify("Focus session done. Break for " + S.r + " minutes.");
  } else { S.timer = fresh("focus"); wake(false); notify("Break over. Ready for the next session."); }
  save(); paint(); renderAll();
}
function tick() {
  if (T().running) { sync(); if (T().left <= 0) return finish(); paint(); }
  else if (showClock) paint();
}

/* ---------- flip clock ---------- */
var showClock = false;
function half(cls, v) { return '<div class="half ' + cls + '"><span>' + v + "</span></div>"; }
function flip(parts) {
  var box = $("flip");
  if (box.children.length !== parts.length) {
    box.innerHTML = parts.map(function (v) { return '<div class="card" aria-hidden="true" data-v="' + v + '">' + half("up", v) + half("down", v) + half("flap up", v) + half("flap down", v) + "</div>"; }).join("");
    box.classList.toggle("three", parts.length > 2); return;
  }
  parts.forEach(function (v, i) {
    var c = box.children[i], old = c.dataset.v; if (old === v) return;
    var s = c.querySelectorAll("span");
    s[0].textContent = v; s[1].textContent = old; s[2].textContent = old; s[3].textContent = v;
    c.dataset.v = v; c.classList.remove("go"); void c.offsetWidth; c.classList.add("go");
    clearTimeout(c.h); c.h = setTimeout(function () { c.classList.remove("go"); s[1].textContent = v; }, 620);
  });
}
function mmss() { return pad(Math.floor(T().left / 60)) + ":" + pad(T().left % 60); }
function paint() {
  var t = T(), n = new Date();
  var parts = showClock ? [pad(n.getHours()), pad(n.getMinutes()), pad(n.getSeconds())] : mmss().split(":");
  flip(parts); $("flip").setAttribute("aria-label", parts.join(":"));
  var label = showClock ? "Local time" : t.running ? (t.phase === "focus" ? "Focusing" : "On a break") : started() ? "Paused" : t.phase === "focus" ? "Ready to focus" : "Break ready";
  if ($("phase").textContent !== label) $("phase").textContent = label;
  $("start").disabled = t.running; $("pause").disabled = !t.running;
  $("start").textContent = t.running ? "Running" : started() ? "Resume" : t.phase === "focus" ? "Start focus" : "Start break";
  $("stage").classList.toggle("resting", t.phase === "break");
  $("stage").classList.toggle("working", t.running && t.phase === "focus");
  $("clockBtn").setAttribute("aria-pressed", showClock);
  document.title = t.running ? mmss() + " " + (t.phase === "focus" ? "Focus" : "Break") + " | LIFE OS" : "LIFE OS: focus timer, calendar and project progress";
  var away = view !== "home" && (t.running || started());
  $("mini").hidden = !away; $("miniTime").textContent = mmss(); $("miniBtn").textContent = t.running ? "Pause" : "Resume";
  paintFloat();
}
function setDurations(mode, f, r) {
  sync(); flush(); S.mode = mode; S.f = f; S.r = r; S.timer = fresh("focus"); wake(false); showClock = false; save(); renderModes(); paint(); renderAll();
}
function renderModes() {
  $("modes").innerHTML = Object.keys(MODES).map(function (k) { var m = MODES[k]; return '<button type="button" class="btn small" data-m="' + k + '" aria-pressed="' + (S.mode === k) + '">' + m[0] + " " + m[1] + ":" + m[2] + "</button>"; }).join("");
  $("cfgF").value = S.f; $("cfgR").value = S.r;
}

/* ---------- floating window ---------- */
var pipWin, video, canvas;
function paintFloat() {
  if (pipWin && !pipWin.closed) {
    var d = pipWin.document;
    d.getElementById("t").textContent = mmss(); d.getElementById("p").textContent = T().phase === "focus" ? "Focus" : "Break";
    d.getElementById("b").textContent = T().running ? "Pause" : "Start";
  }
  if (canvas) {
    var g = canvas.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 480, 270); g.fillStyle = "#fff"; g.textAlign = "center";
    g.font = "120px Digits, sans-serif"; g.fillText(mmss(), 240, 160); g.font = "28px Inter, sans-serif"; g.fillText(T().phase === "focus" ? "Focus" : "Break", 240, 220);
  }
}
function float(auto) {
  var fail = function () { if (!auto) toast("This browser can't open a floating window. Try Chrome or Edge."); };
  if (window.documentPictureInPicture) {
    if (pipWin && !pipWin.closed) return;
    window.documentPictureInPicture.requestWindow({ width: 260, height: 180 }).then(function (w) {
      pipWin = w; var d = w.document, l = d.createElement("link");
      l.rel = "stylesheet"; l.href = location.origin + "/styles.css"; d.head.appendChild(l);
      d.title = "LIFE OS timer"; d.body.className = "pip";
      d.body.innerHTML = '<span id="p" class="muted"></span><b id="t"></b><button id="b" class="btn small" type="button"></button>';
      d.getElementById("b").onclick = function () { T().running ? pause() : start(); };
      w.addEventListener("pagehide", function () { pipWin = null; }); paintFloat();
    }).catch(fail);
  } else if (document.pictureInPictureEnabled && HTMLCanvasElement.prototype.captureStream) {
    if (video && document.pictureInPictureElement === video) return;
    if (!video) {
      canvas = document.createElement("canvas"); canvas.width = 480; canvas.height = 270; paintFloat();
      video = document.createElement("video"); video.muted = true; video.playsInline = true; video.srcObject = canvas.captureStream();
    }
    video.play().then(function () { paintFloat(); return video.requestPictureInPicture(); }).catch(fail);
    paintFloat();
  } else fail();
}

/* ---------- tasks and projects ---------- */
function options(sel) { return '<option value="">No project</option>' + S.projects.map(function (p) { return '<option value="' + p.id + '"' + (p.id === sel ? " selected" : "") + ">" + esc(p.name) + "</option>"; }).join(""); }
function taskLi(t) { return '<li><label><input type="checkbox" data-done="' + t.id + '"><span>' + esc(t.title) + '</span></label><span class="muted">+' + taskXP() + ' XP</span><button type="button" class="x" data-del="' + t.id + '" aria-label="Delete task ' + esc(t.title) + '">&times;</button></li>'; }
function openTasks(pid) { return S.tasks.filter(function (t) { return !t.done && t.pid === pid; }); }
function addTask(pid, title) { title = title.trim(); if (!title) return toast("Type a task first."); S.tasks.push({ id: uid(), pid: pid, title: title, done: false }); save(); renderAll(); }
function renderSession() {
  if (S.pid && !proj(S.pid)) S.pid = "";
  $("proj").innerHTML = options(S.pid);
  $("sessList").innerHTML = openTasks(S.pid).map(taskLi).join("") || '<li class="empty">No open tasks. Add one for this session.</li>';
  renderDiff();
}
function hours(pid, days) { return S.logs.reduce(function (a, l) { return a + (l.pid === pid && days.indexOf(l.d) > -1 ? l.min : 0); }, 0) / 60; }
function pie(frac, c, name) {
  var p = Math.round(frac * 100);
  return '<svg class="pie" viewBox="0 0 36 36" role="img" aria-label="' + esc(name) + ": " + p + ' percent of weekly goal"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#2b2b2b" stroke-width="3.5"/><circle cx="18" cy="18" r="15.9" fill="none" stroke="' + c + '" stroke-width="3.5" stroke-dasharray="' + p + ' 100" pathLength="100" transform="rotate(-90 18 18)"/><text x="18" y="21">' + p + "%</text></svg>";
}
function renderCards() {
  var w = week(), dayN = w.indexOf(today()) + 1;
  $("cards").innerHTML = S.projects.map(function (p) {
    var h = hours(p.id, w), frac = Math.min(1, h / p.goal);
    var status = frac >= 1 ? "Complete" : h === 0 ? "Not started" : h >= p.goal * (dayN - 1) / 7 ? "On track" : "Behind";
    return '<article class="panel project" style="--c:' + p.color + '"><div class="top">' + pie(frac, p.color, p.name) + "<div><h2>" + esc(p.name) + '</h2><p class="muted">' + h.toFixed(1) + " of " + p.goal + ' h this week</p><span class="badge">' + status + '</span></div><button type="button" class="btn small" data-edit="' + p.id + '">Edit</button></div>' +
      '<ul class="list">' + (openTasks(p.id).map(taskLi).join("") || '<li class="empty">Nothing left to do.</li>') + "</ul>" +
      '<form class="row" data-add="' + p.id + '"><input maxlength="120" required placeholder="Add a task" aria-label="New task for ' + esc(p.name) + '"><button class="btn">Add</button></form></article>';
  }).join("") || '<p class="muted">No projects yet. Create one to track weekly hours.</p>';
}
function renderChart() {
  var w = week(), now = w.indexOf(today()), series = S.projects.map(function (p) {
    var sum = 0; return { p: p, v: w.slice(0, now + 1).map(function (d) { sum += hours(p.id, [d]); return sum; }) };
  });
  var none = 0, other = w.slice(0, now + 1).map(function (d) { none += hours("", [d]); return none; });
  if (none) series.push({ p: { name: "No project", color: "#ffffff" }, v: other });
  var max = Math.max.apply(null, [1].concat(series.map(function (s) { return s.v[s.v.length - 1]; })));
  max = Math.ceil(max);
  var x = function (i) { return 40 + i * 90; }, y = function (v) { return 180 - v / max * 160; };
  var worked = w.filter(function (d) { return S.logs.some(function (l) { return l.d === d; }); });
  var total = S.logs.reduce(function (a, l) { return a + (w.indexOf(l.d) > -1 ? l.min : 0); }, 0) / 60;
  var out = "";
  [0, .5, 1].forEach(function (k) { out += '<line x1="40" x2="580" y1="' + y(max * k) + '" y2="' + y(max * k) + '" stroke="#2b2b2b"/><text x="4" y="' + (y(max * k) + 4) + '">' + +(max * k).toFixed(1) + "h</text>"; });
  ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].forEach(function (n, i) { out += '<text x="' + x(i) + '" y="200" text-anchor="middle">' + n + "</text>"; if (worked.indexOf(w[i]) > -1) out += '<circle cx="' + x(i) + '" cy="212" r="4" fill="#fff"/>'; });
  series.forEach(function (s) {
    out += '<polyline fill="none" stroke="' + s.p.color + '" stroke-width="2.5" points="' + s.v.map(function (v, i) { return x(i) + "," + y(v); }).join(" ") + '"/>';
    s.v.forEach(function (v, i) { out += '<circle cx="' + x(i) + '" cy="' + y(v) + '" r="3.5" fill="' + s.p.color + '"/>'; });
  });
  var summary = worked.length + " of 7 days worked, " + total.toFixed(1) + " h total";
  $("weekSum").textContent = summary;
  $("chart").innerHTML = '<svg viewBox="0 0 600 220" role="img" aria-label="Cumulative hours per project this week. ' + summary + '">' + out + "</svg>";
  $("legend").innerHTML = series.map(function (s) { return '<span class="muted"><span class="dot" style="background:' + s.p.color + '"></span> ' + esc(s.p.name) + " " + s.v[s.v.length - 1].toFixed(1) + " h</span>"; }).join("");
}
function renderHabits() {
  var w = week(), L = ["M", "T", "W", "T", "F", "S", "S"];
  $("habits").innerHTML = S.habits.length ? '<div class="habit"><span></span>' + L.map(function (l) { return "<b>" + l + "</b>"; }).join("") + "<span></span></div>" + S.habits.map(function (h) {
    return '<div class="habit"><span>' + esc(h.name) + "</span>" + w.map(function (d, i) { return '<input type="checkbox" data-habit="' + h.id + '" data-d="' + d + '"' + (h.days[d] ? " checked" : "") + (d > today() ? " disabled" : "") + ' aria-label="' + esc(h.name) + " on " + d + '">'; }).join("") + '<button type="button" class="x" data-hdel="' + h.id + '" aria-label="Delete habit ' + esc(h.name) + '">&times;</button></div>';
  }).join("") : '<p class="muted">No habits yet. Add one to start a weekly checklist.</p>';
}
function renderDone() {
  $("doneList").innerHTML = S.tasks.filter(function (t) { return t.done && !t.hidden; }).sort(function (a, b) { return b.at - a.at; }).map(function (t) {
    var p = proj(t.pid);
    return '<li><span class="dot" style="background:' + color(t.pid) + '"></span><span class="grow"><s>' + esc(t.title) + '</s><br><span class="muted">' + (p ? esc(p.name) + ", " : "") + new Date(t.at).toLocaleDateString() + ", +" + t.xp + ' XP</span></span><button type="button" class="btn small" data-undo="' + t.id + '">Undo</button></li>';
  }).join("") || '<li class="empty">Tasks you tick off move here.</li>';
}

/* ---------- calendar and Google ---------- */
var sel = today(), month = new Date(new Date().getFullYear(), new Date().getMonth(), 1), token = null, gEvents = [], tokenClient, account = "";
var API = "https://www.googleapis.com/calendar/v3/calendars/primary/events";
function when(date, time) { return new Date(date + "T" + time); }
function gcalLink(e) {
  var f = function (t) { return e.date.replace(/-/g, "") + "T" + t.replace(":", "") + "00"; };
  return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + encodeURIComponent(e.title) + "&dates=" + f(e.start) + "/" + f(e.end) + "&ctz=" + encodeURIComponent(Intl.DateTimeFormat().resolvedOptions().timeZone);
}
function api(url, opt) {
  opt = opt || {}; opt.headers = { Authorization: "Bearer " + token, "Content-Type": "application/json" };
  return fetch(url, opt).then(function (r) {
    if (r.status === 401) { token = null; account = ""; gEvents = []; renderCal(); throw new Error("Your Google sign-in expired. Sign in again."); }
    if (!r.ok) throw new Error("Google Calendar returned error " + r.status + ".");
    return r.status === 204 ? null : r.json();
  });
}
function gLoad() {
  if (!token) return Promise.resolve();
  var a = new Date(month), b = new Date(month.getFullYear(), month.getMonth() + 1, 1);
  return api(API + "?singleEvents=true&orderBy=startTime&maxResults=250&timeMin=" + a.toISOString() + "&timeMax=" + b.toISOString()).then(function (j) {
    account = /@/.test(j.summary || "") ? j.summary : "";
    gEvents = (j.items || []).map(function (i) {
      var all = !!i.start.date, s = all ? when(i.start.date, "00:00") : new Date(i.start.dateTime), e = all ? s : new Date(i.end.dateTime);
      return { gid: i.id, title: i.summary || "(no title)", date: ds(s), start: all ? "" : pad(s.getHours()) + ":" + pad(s.getMinutes()), end: all ? "" : pad(e.getHours()) + ":" + pad(e.getMinutes()) };
    });
    renderCal();
  }).catch(function (e) { toast(e.message); });
}
function connect() {
  if (!CFG.googleClientId) return toast("Google sign-in is not set up yet. The site owner adds a client ID to config.js.");
  if (tokenClient) return tokenClient.requestAccessToken({ prompt: "select_account" });
  if (connect.loading) return;
  connect.loading = true;
  var s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client";
  s.onerror = function () { connect.loading = false; s.remove(); toast("Couldn't reach Google. Check your connection or blocker."); };
  s.onload = function () {
    tokenClient = window.google.accounts.oauth2.initTokenClient({ client_id: CFG.googleClientId, scope: "https://www.googleapis.com/auth/calendar.events",
      callback: function (r) { if (r.error) return toast("Google sign-in was cancelled.");
        if (!window.google.accounts.oauth2.hasGrantedAllScopes(r, "https://www.googleapis.com/auth/calendar.events")) return toast("Tick the calendar permission on the Google screen, then sign in again."); token = r.access_token; renderCal(); gLoad(); toast("Signed in with Google"); },
      error_callback: function () { toast("Sign-in window closed or blocked. Press Sign in again."); } });
    tokenClient.requestAccessToken({ prompt: "select_account" });
  };
  document.head.appendChild(s);
}
function signOut() {
  if (window.google && token) window.google.accounts.oauth2.revoke(token, function () {});
  token = null; account = ""; gEvents = []; renderCal(); toast("Signed out of Google");
}
function dayItems(d) {
  var mine = S.events.filter(function (e) { return e.date === d; }), ids = S.events.map(function (e) { return e.gid; });
  return mine.concat(gEvents.filter(function (e) { return e.date === d && ids.indexOf(e.gid) < 0; })).sort(function (a, b) { return a.start.localeCompare(b.start); });
}
function renderCal() {
  $("gStat").textContent = token ? "Signed in" + (account ? " as " + account : " to Google") : "Sign in to sync your Google Calendar";
  $("gBtn").textContent = token ? "Refresh" : "Sign in with Google";
  $("gOut").hidden = !token;
  $("month").textContent = month.toLocaleDateString("en", { month: "long", year: "numeric" });
  var y = month.getFullYear(), m = month.getMonth(), n = new Date(y, m + 1, 0).getDate(), off = (month.getDay() + 6) % 7, h = "", i;
  ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].forEach(function (d) { h += "<b>" + d + "</b>"; });
  for (i = 0; i < off; i++) h += "<span></span>";
  for (i = 1; i <= n; i++) {
    var d = y + "-" + pad(m + 1) + "-" + pad(i), it = dayItems(d);
    h += '<button type="button" class="day' + (d === today() ? " today" : "") + '" data-day="' + d + '" aria-pressed="' + (d === sel) + '" aria-label="' + d + ", " + it.length + ' items">' + i + "<i>" + it.slice(0, 3).map(function (e) { return '<span class="dot" style="background:' + color(e.pid) + '"></span>'; }).join("") + "</i></button>";
  }
  $("grid").innerHTML = h;
  $("dayLbl").textContent = when(sel, "00:00").toLocaleDateString("en", { weekday: "long", month: "long", day: "numeric" });
  $("evProj").innerHTML = options($("evProj").value || S.pid);
  $("dayList").innerHTML = dayItems(sel).map(function (e) {
    var id = e.id || e.gid;
    return '<li><span class="dot" style="background:' + color(e.pid) + '"></span><span class="grow">' + esc(e.title) + '<br><span class="muted">' + (e.start ? e.start + (e.type === "reminder" ? "" : " to " + e.end) : "All day") + (e.gid ? ", on Google" : "") + "</span></span>" +
      (e.type === "block" ? '<button type="button" class="btn small" data-run="' + id + '">Focus</button>' : "") +
      (e.id && !e.gid ? '<a class="btn small" target="_blank" rel="noopener" href="' + gcalLink(e) + '">Add to Google</a>' : "") +
      '<button type="button" class="x" data-evdel="' + id + '" aria-label="Delete ' + esc(e.title) + '">&times;</button></li>';
  }).join("") || '<li class="empty">Nothing planned. Block time below.</li>';
}
function saveEvent(ev) {
  ev.preventDefault();
  var e = { id: uid(), type: $("evType").value, title: $("evTitle").value.trim(), date: sel, start: $("evStart").value, end: $("evEnd").value, pid: $("evProj").value, remind: +$("evRem").value };
  if (!e.title) return toast("Give it a title.");
  if (e.type === "reminder") { var a = when(e.date, e.start); a.setMinutes(a.getMinutes() + 15); e.end = ds(a) === e.date ? pad(a.getHours()) + ":" + pad(a.getMinutes()) : "23:59"; }
  if (e.end <= e.start) return toast("End time must be after start time.");
  S.events.push(e); save(); $("evTitle").value = ""; renderCal();
  if (!token) return;
  var z = Intl.DateTimeFormat().resolvedOptions().timeZone;
  api(API, { method: "POST", body: JSON.stringify({ summary: e.title, start: { dateTime: e.date + "T" + e.start + ":00", timeZone: z }, end: { dateTime: e.date + "T" + e.end + ":00", timeZone: z }, reminders: { useDefault: false, overrides: [{ method: "popup", minutes: e.remind }] } }) })
    .then(function (j) { e.gid = j.id; save(); toast("Saved to Google Calendar"); gLoad(); renderCal(); }).catch(function (x) { toast(x.message); });
}
function delEvent(id) {
  var e = S.events.find(function (x) { return x.id === id; }) || gEvents.find(function (x) { return x.gid === id; }); if (!e) return;
  if (e.gid && !confirm(token ? "Delete this from LIFE OS and Google Calendar?" : "Remove from LIFE OS only? It stays on Google Calendar.")) return;
  var done = function () { S.events = S.events.filter(function (x) { return x !== e; }); gEvents = gEvents.filter(function (x) { return !e.gid || x.gid !== e.gid; }); save(); renderCal(); };
  if (e.gid && token) api(API + "/" + encodeURIComponent(e.gid), { method: "DELETE" }).then(done).catch(function (x) { toast(x.message); }); else done();
}
function runBlock(id) {
  var e = dayItems(sel).find(function (x) { return (x.id || x.gid) === id; }); if (!e) return;
  if ((T().running || started()) && !confirm("Replace the current session?")) return;
  var len = (when(e.date, e.end) - when(e.date, e.start)) / 60000, k = len >= 60 ? "deep" : len >= 40 ? "medium" : "light";
  sync(); flush(); if (proj(e.pid)) S.pid = e.pid;
  setDurations(k, MODES[k][1], MODES[k][2]); location.hash = "#home";
}
function reminders() {
  var now = Date.now();
  S.events.forEach(function (e) {
    var at = when(e.date, e.start) - e.remind * 60000;
    if (!S.notified[e.id] && now >= at && now < +when(e.date, e.start) + 60000) { S.notified[e.id] = 1; save(); notify(e.title + " at " + e.start); beep(); }
  });
}

/* ---------- project dialog ---------- */
var editing = null, picked = COLORS[0][0];
function swatches() { $("pColors").innerHTML = COLORS.map(function (c) { return '<button type="button" class="swatch" style="background:' + c[0] + '" data-c="' + c[0] + '" aria-label="' + c[1] + '" aria-pressed="' + (c[0] === picked) + '"></button>'; }).join(""); }
function openProj(id) {
  var p = proj(id); editing = p ? id : null; picked = p ? p.color : COLORS[S.projects.length % COLORS.length][0];
  $("dlgTitle").textContent = p ? "Edit project" : "New project"; $("pName").value = p ? p.name : ""; $("pGoal").value = p ? p.goal : 10; $("pLog").value = "";
  $("pLogWrap").hidden = !p; $("pDel").hidden = !p; swatches(); $("projDlg").showModal();
}

/* ---------- routing and events ---------- */
var view = "home";
function renderAll() { renderSession(); renderCards(); renderChart(); renderHabits(); renderDone(); renderCal(); renderLevel(); }
function route() {
  var h = location.hash.slice(1); view = ["calendar", "progress"].indexOf(h) > -1 ? h : "home";
  document.querySelectorAll(".view").forEach(function (v) { v.classList.toggle("on", v.id === view); });
  document.querySelectorAll(".tab").forEach(function (a) { a.dataset.v === view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"); });
  window.scrollTo(0, 0); paint();
}
window.addEventListener("hashchange", route);
document.addEventListener("click", function (ev) {
  var b = ev.target.closest("button"); if (!b) return; var d = b.dataset;
  if (d.m) { if ((T().running || started()) && !confirm("Switch focus level and restart the timer?")) return; setDurations(d.m, MODES[d.m][1], MODES[d.m][2]); }
  else if (d.del) { S.tasks = S.tasks.filter(function (t) { return t.id !== d.del; }); save(); renderAll(); }
  else if (d.undo) { S.tasks.forEach(function (t) { if (t.id === d.undo) t.done = false; }); T().done = T().done.filter(function (i) { return i !== d.undo; }); save(); renderAll(); }
  else if (d.edit) openProj(d.edit);
  else if (d.c) { picked = d.c; swatches(); }
  else if (d.hdel) { if (confirm("Delete this habit?")) { S.habits = S.habits.filter(function (h) { return h.id !== d.hdel; }); save(); renderAll(); } }
  else if (d.day) { sel = d.day; renderCal(); }
  else if (d.evdel) delEvent(d.evdel);
  else if (d.run) runBlock(d.run);
});
document.addEventListener("change", function (ev) {
  var el = ev.target, d = el.dataset;
  if (d.done) { var t = S.tasks.find(function (x) { return x.id === d.done; }); t.done = true; t.hidden = false; t.at = Date.now(); t.xp = taskXP(); T().done.push(t.id); save(); toast("Done. +" + t.xp + " XP"); renderAll(); }
  else if (d.habit) { var h = S.habits.find(function (x) { return x.id === d.habit; }); if (el.checked) h.days[d.d] = 1; else delete h.days[d.d]; save(); renderLevel(); }
});
document.addEventListener("submit", function (ev) {
  var f = ev.target; if (!f.dataset.add) return; ev.preventDefault(); addTask(f.dataset.add, f.querySelector("input").value);
});
$("start").onclick = start; $("pause").onclick = pause;
$("reset").onclick = function () { showClock = false; reset(); };
$("miniBtn").onclick = function () { T().running ? pause() : start(); };
$("clockBtn").onclick = function () { showClock = !showClock; paint(); };
$("floatBtn").onclick = function () { float(false); };
$("fullBtn").onclick = function () { var s = $("stage"); if (document.fullscreenElement) document.exitFullscreen(); else if (s.requestFullscreen) s.requestFullscreen(); else toast("Full screen is not supported here."); };
/* cat motion: off by default only if the device asks for reduced motion */
function catMotion() { var on = S.catMove === undefined ? !matchMedia("(prefers-reduced-motion: reduce)").matches : S.catMove; $("catMove").checked = on; $("stage").classList.toggle("still", !on); }
$("catMove").onchange = function () { S.catMove = this.checked; save(); catMotion(); };
catMotion();
$("autoFloat").checked = S.autoFloat; $("autoFloat").onchange = function () { S.autoFloat = this.checked; save(); };
$("cfgForm").onsubmit = function (e) { e.preventDefault(); var f = Math.round(+$("cfgF").value), r = Math.round(+$("cfgR").value); if (!(f >= 1 && f <= 99 && r >= 1 && r <= 60)) return toast("Work: 1 to 99 minutes. Break: 1 to 60."); setDurations("custom", f, r); toast("Timer set to " + f + ":" + r); };
$("proj").onchange = function () { sync(); flush(); S.pid = this.value; save(); renderAll(); };
$("taskForm").onsubmit = function (e) { e.preventDefault(); addTask(S.pid, $("taskIn").value); $("taskIn").value = ""; };
$("habitForm").onsubmit = function (e) { e.preventDefault(); var n = $("habitIn").value.trim(); if (!n) return toast("Name the habit."); S.habits.push({ id: uid(), name: n, days: {} }); $("habitIn").value = ""; save(); renderAll(); };
$("newProj").onclick = function () { openProj(); };
$("pCancel").onclick = function () { $("projDlg").close(); };
$("projForm").onsubmit = function (e) {
  e.preventDefault();
  var name = $("pName").value.trim(), goal = +$("pGoal").value, extra = Math.round(+$("pLog").value || 0);
  if (!name) return toast("Name the project.");
  if (!(goal >= .5 && goal <= 100)) return toast("Weekly goal: 0.5 to 100 hours.");
  if (editing) { Object.assign(proj(editing), { name: name, goal: goal, color: picked }); if (extra > 0 && extra <= 720) S.logs.push({ d: today(), pid: editing, min: extra, xp: extra }); }
  else { var id = uid(); S.projects.push({ id: id, name: name, goal: goal, color: picked }); if (!S.pid) S.pid = id; }
  save(); $("projDlg").close(); renderAll();
};
$("pDel").onclick = function () {
  if (!confirm("Delete this project? Its tasks and hours move to No project.")) return;
  S.projects = S.projects.filter(function (p) { return p.id !== editing; });
  [S.tasks, S.logs, S.events].forEach(function (a) { a.forEach(function (x) { if (x.pid === editing) x.pid = ""; }); });
  if (S.pid === editing) S.pid = ""; save(); $("projDlg").close(); renderAll();
};
$("clearDone").onclick = function () { if (!confirm("Clear the completed list? XP is kept.")) return; S.tasks.forEach(function (t) { if (t.done) t.hidden = true; }); save(); renderDone(); };
$("export").onclick = function () { var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: "application/json" })); a.download = "lifeos-data.json"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000); };
$("erase").onclick = function () { if (!confirm("Erase every project, task and habit on this device?")) return; S.timer.running = false; try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); };
$("gBtn").onclick = function () { token ? gLoad() : connect(); };
$("gOut").onclick = signOut;
$("prevM").onclick = function () { month.setMonth(month.getMonth() - 1); renderCal(); gLoad(); };
$("nextM").onclick = function () { month.setMonth(month.getMonth() + 1); renderCal(); gLoad(); };
$("evForm").onsubmit = saveEvent;
$("evType").onchange = function () { $("evEnd").disabled = this.value === "reminder"; };

var installEvt = null, standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
$("install").hidden = standalone;
window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); installEvt = e; });
$("install").onclick = function () {
  if (installEvt) { installEvt.prompt(); installEvt = null; }
  else toast(/iphone|ipad|ipod/i.test(navigator.userAgent) ? "In Safari, tap Share, then Add to Home Screen." : "Open your browser menu and choose Install app or Add to Home screen.");
};
window.addEventListener("appinstalled", function () { $("install").hidden = true; });
document.addEventListener("visibilitychange", function () { if (!document.hidden) { tick(); if (T().running) wake(true); } });
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(function () {});

renderModes(); renderAll(); route();
setInterval(tick, 250); setInterval(reminders, 15000); reminders();
})();
