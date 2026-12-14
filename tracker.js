/* Tracker database, settings, achievements and alarms. Shares globals with app.js. */
"use strict";
var XP = { easy: 10, medium: 25, hard: 50 }, DIFF = { easy: "Easy", medium: "Medium", hard: "Hard" };
var PRI_COLORS = ["#ff6b8a", "#ffb454", "#4ea8ff", "#b794f6", "#5ee6e6"];
function diffOf(min) { return min >= 90 ? "hard" : min >= 30 ? "medium" : "easy"; }

/* ---------- data ---------- */
S.lists = S.lists || { types: [["📝", "Assignment"], ["📕", "Exam"], ["🛠️", "Project"], ["📌", "Task"], ["💼", "Work"]], pris: ["High", "Medium", "Low"], stats: ["Incomplete", "In progress", "On hold"], grades: ["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "D", "F"] };
S.earned = S.earned || {}; S.treats = S.treats || {}; S.claimed = S.claimed || {}; S.spent = S.spent || [];
S.shop = S.shop || [{ id: "s1", name: "Coffee or milk tea", cost: 3 }, { id: "s2", name: "A piece of cake", cost: 5 }, { id: "s3", name: "Movie night", cost: 10 }];
S.tasks.forEach(function (t) {
  if (t.status === "done" || t.status === "incomplete" || !t.status) t.status = "Incomplete";
  if (t.status === "progress") t.status = "Incomplete";
  if (t.type === "work") t.type = "Work"; if (!t.type || t.type === "task") t.type = "Task";
  if (t.pri === undefined) t.pri = 1;
  ["desc", "due", "time", "rep", "grade"].forEach(function (k) { t[k] = t[k] || ""; });
  t.min = t.min || 0;
});
function typeIcon(name) { var t = S.lists.types.find(function (x) { return x[1] === name; }); return t ? t[0] : "📌"; }
function subName(id) { var p = proj(id); return p ? p.name : "No subject"; }
function dot(id) { return '<span class="dot" style="background:' + color(id) + '"></span>'; }
function dueInfo(t) {
  if (!t.due) return { text: "No due date", short: "", late: false };
  var n = Math.round((when(t.due, "12:00") - when(today(), "12:00")) / 864e5);
  return { late: n < 0, short: String(n), text: n < 0 ? "Overdue by " + -n + (n === -1 ? " day" : " days") : n === 0 ? "Due today" : n === 1 ? "Due tomorrow" : "Due in " + n + " days" };
}
function byDue(a, b) { return (a.due || "9999").localeCompare(b.due || "9999") || a.pri - b.pri; }
function findTask(id) { return S.tasks.find(function (t) { return t.id === id; }); }
function newTask(o) { return Object.assign({ id: uid(), title: "", pid: S.pid, type: "Task", desc: "", pri: 1, status: S.lists.stats[0], due: "", time: "", min: 0, rep: "", grade: "", done: false }, o); }
function addTask(pid, title, extra) {
  title = title.trim(); if (!title) return toast("Type a name first.");
  S.tasks.push(newTask(Object.assign({ pid: pid, title: title }, extra))); save(); renderAll(true);
}
function complete(id, done) {
  var t = findTask(id); if (!t || t.done === done) return;
  if (done) {
    sync(); if (S.active === id) flush();
    t.done = true; t.at = Date.now(); t.xp = XP[diffOf(t.min)];
    if (t.rep && t.due && !t.next) {
      var d = when(t.due, "12:00"), step = t.rep === "daily" ? 1 : 7;
      do { d.setDate(d.getDate() + step); } while (ds(d) < today());
      var n = newTask(Object.assign({}, t, { id: uid(), done: false, due: ds(d), min: 0, status: S.lists.stats[0], grade: "", next: "" }));
      S.tasks.push(n); t.next = n.id;
    }
    if (S.active === id) S.active = "";
    toast("Completed. " + DIFF[diffOf(t.min)] + ", +" + t.xp + " XP");
  } else {
    t.done = false;
    var copy = findTask(t.next); if (copy && !copy.done && !copy.min) S.tasks.splice(S.tasks.indexOf(copy), 1);
    t.next = "";
  }
  save(); renderAll(true);
}

/* ---------- focus page ---------- */
function taskLi(t) {
  var d = dueInfo(t), on = S.active === t.id, name = esc(t.title);
  var meta = subName(t.pid) + ", " + t.type + (t.due ? ", " + d.text : "") + ", " + t.min + " min, +" + XP[diffOf(t.min)] + " XP";
  return '<li class="task" style="--c:' + color(t.pid) + '"><input type="checkbox" data-done="' + t.id + '" aria-label="Complete ' + name + '"><div class="body"><p class="title">' + name + "</p>" + (t.desc ? '<p class="desc">' + esc(t.desc) + "</p>" : "") + '<p class="muted' + (d.late ? " late" : "") + '">' + esc(meta) + '</p><div class="row"><button type="button" class="btn small" data-time="' + t.id + '" aria-pressed="' + on + '">' + (on ? "Timing" : "Time it") + '</button><button type="button" class="btn small" data-tedit="' + t.id + '">Edit</button><button type="button" class="btn small" data-del="' + t.id + '" aria-label="Delete ' + name + '">Delete</button></div></div></li>';
}
function openTasks(pid) { return S.tasks.filter(function (t) { return !t.done && t.pid === pid; }).sort(byDue); }
function renderSession() {
  if (S.pid && !proj(S.pid)) S.pid = "";
  $("proj").innerHTML = options(S.pid); $("subEdit").hidden = !S.pid;
  $("sessList").innerHTML = S.tasks.filter(function (t) { return !t.done; }).sort(function (a, b) { return (b.pid === S.pid) - (a.pid === S.pid) || byDue(a, b); }).map(taskLi).join("") || '<li class="empty">Nothing pending. Add an item here or on the Tracker.</li>';
  $("taskPri").innerHTML = opts(S.lists.pris.map(function (p, i) { return [i, p]; }), 1);
  var n = S.tasks.filter(function (t) { return t.done && ds(new Date(t.at)) === today(); }).length;
  $("today").textContent = "Today: " + n + " done, " + S.logs.reduce(function (a, l) { return a + (l.d === today() ? l.min : 0); }, 0) + " min focused";
  $("xpRule").textContent = "Press Time it so focus minutes count toward that item. More time means higher difficulty and more XP.";
}

/* ---------- tracker overview ---------- */
function opts(pairs, sel) { return pairs.map(function (p) { return '<option value="' + esc(p[0]) + '"' + (String(p[0]) === String(sel) ? " selected" : "") + ">" + esc(p[1]) + "</option>"; }).join(""); }
function donut(title, data) {
  var n = data.reduce(function (a, d) { return a + d[2]; }, 0), at = 0;
  var arcs = data.map(function (d) { if (!d[2]) return ""; var p = d[2] / n * 100, o = '<circle cx="18" cy="18" r="15.9" fill="none" stroke="' + d[1] + '" stroke-width="3.8" pathLength="100" stroke-dasharray="' + p + " " + (100 - p) + '" stroke-dashoffset="' + -at + '" transform="rotate(-90 18 18)"/>'; at += p; return o; }).join("");
  return '<div class="panel"><h2>' + title + '</h2><div class="row"><svg class="pie big" viewBox="0 0 36 36" role="img" aria-label="' + esc(data.map(function (d) { return d[2] + " " + d[0]; }).join(", ")) + '"><circle cx="18" cy="18" r="15.9" fill="none" stroke="#2b2b2b" stroke-width="3.8"/>' + arcs + '<text x="18" y="21">' + n + '</text></svg><ul class="key">' + data.filter(function (d) { return d[2]; }).map(function (d) { return '<li><span class="dot" style="background:' + d[1] + '"></span> ' + esc(d[0]) + ": " + d[2] + "</li>"; }).join("") + (n ? "" : "<li>Nothing yet</li>") + "</ul></div></div>";
}
function bars(title, rows) {
  var max = Math.max.apply(null, [1].concat(rows.map(function (r) { return r[1] + r[2]; })));
  return '<div class="panel"><h2>' + title + "</h2>" + rows.map(function (r) { return '<div class="hbar"><span>' + esc(r[0]) + '</span><i><i style="width:' + r[1] / max * 100 + '%;background:#3ddc97"></i><i style="width:' + r[2] / max * 100 + "%;background:" + r[3] + '"></i></i><span>' + r[1] + "/" + (r[1] + r[2]) + "</span></div>"; }).join("") + '<p class="muted">Done out of total</p></div>';
}
function count(f) { return S.tasks.filter(f).length; }
function renderOverview() {
  var n = S.tasks.length, done = count(function (t) { return t.done; }), late = count(function (t) { return !t.done && dueInfo(t).late; }), pct = n ? Math.round(done / n * 100) : 0;
  $("kpis").innerHTML = [["Total items", n, ""], ["Completed", done, pct + "% of all"], ["Pending", n - done, late + " overdue"], ["Streak", streak(), "days in a row"]].map(function (k) { return '<div><span class="muted">' + k[0] + "</span><b>" + k[1] + '</b><span class="muted">' + k[2] + "</span></div>"; }).join("");
  $("oBar").style.width = pct + "%"; $("oBarWrap").setAttribute("aria-valuenow", pct);
  var open = S.tasks.filter(function (t) { return !t.done; }).sort(byDue);
  function li(t) { var d = dueInfo(t); return "<li>" + dot(t.pid) + '<span class="grow">' + esc(typeIcon(t.type) + " " + t.title) + '<br><span class="muted' + (d.late ? " late" : "") + '">' + d.text + (t.time ? " at " + t.time : "") + ", " + esc(S.lists.pris[t.pri] || "") + '</span></span><button type="button" class="btn small" data-tedit="' + t.id + '">Edit</button></li>'; }
  $("dueToday").innerHTML = open.filter(function (t) { return t.due === today(); }).map(li).join("") || '<li class="empty">Nothing due today.</li>';
  $("prio").innerHTML = open.filter(function (t) { return t.due !== today(); }).slice(0, 7).map(li).join("") || '<li class="empty">No other pending items.</li>';
  var grades = S.lists.grades.map(function (g, i) { return [g, COLOR_LIST[i % COLOR_LIST.length], count(function (t) { return t.grade === g; })]; });
  $("charts").innerHTML = bars("Progress by type", S.lists.types.map(function (x) { return [x[1], count(function (t) { return t.type === x[1] && t.done; }), count(function (t) { return t.type === x[1] && !t.done; }), "#4ea8ff"]; })) +
    donut("Status", [["Completed", "#3ddc97", done]].concat(S.lists.stats.map(function (s, i) { return [s, ["#ff6b8a", "#4ea8ff", "#ffb454", "#b794f6", "#5ee6e6"][i % 5], count(function (t) { return !t.done && t.status === s; })]; }))) +
    bars("Priority", S.lists.pris.map(function (p, i) { return [p, count(function (t) { return t.pri === i && t.done; }), count(function (t) { return t.pri === i && !t.done; }), PRI_COLORS[i % 5]]; })) +
    donut("Grades", grades);
}
var COLOR_LIST = COLORS.map(function (c) { return c[0]; });

/* ---------- spreadsheet ---------- */
var tab = "open", sortKey = "due", sortDir = 1;
var COLS = [["title", "Name", 200], ["type", "Type", 130], ["pid", "Subject", 150], ["desc", "Description", 220], ["pri", "Priority", 100], ["status", "Status", 120], ["due", "Due date", 140], ["time", "Due time", 110], ["left", "Days left", 80], ["min", "Minutes", 80], ["diff", "Difficulty", 90], ["rep", "Repeat", 110], ["grade", "Grade", 80]];
function cell(t, k) {
  var a = ' data-f="' + k + '" data-id="' + t.id + '" aria-label="' + esc((t.title || "New item") + " " + k) + '"';
  var sel = function (pairs, v, c) { return "<td><select" + a + (c ? ' style="color:' + c + '"' : "") + ">" + opts(pairs, v) + "</select></td>"; };
  if (k === "title" || k === "desc") return "<td><input" + a + ' value="' + esc(t[k]) + '" maxlength="' + (k === "title" ? 120 : 500) + '"></td>';
  if (k === "type") return sel(S.lists.types.map(function (x) { return [x[1], x[0] + " " + x[1]]; }), t.type);
  if (k === "pid") return sel([["", "No subject"]].concat(S.projects.map(function (p) { return [p.id, p.name]; })), t.pid, color(t.pid));
  if (k === "pri") return sel(S.lists.pris.map(function (p, i) { return [i, p]; }), t.pri, PRI_COLORS[t.pri % 5]);
  if (k === "status") return t.done ? '<td class="ro" style="color:#3ddc97">Completed</td>' : sel(S.lists.stats.map(function (s) { return [s, s]; }), t.status, t.status === S.lists.stats[0] ? "#ff8fa6" : "#4ea8ff");
  if (k === "due") return '<td><input type="date"' + a + ' value="' + t.due + '"></td>';
  if (k === "time") return '<td><input type="time"' + a + ' value="' + t.time + '"></td>';
  if (k === "min") return '<td><input type="number" min="0" max="6000"' + a + ' value="' + t.min + '"></td>';
  if (k === "rep") return sel([["", "No"], ["daily", "Daily"], ["weekly", "Weekly"]], t.rep);
  if (k === "grade") return sel([["", ""]].concat(S.lists.grades.map(function (g) { return [g, g]; })), t.grade);
  var d = dueInfo(t);
  if (k === "left") return '<td class="ro' + (d.late && !t.done ? " late" : "") + '">' + (t.done ? "-" : d.short) + "</td>";
  return '<td class="ro">' + DIFF[diffOf(t.min)] + "</td>";
}
function visible() {
  var sub = $("fSub").value, type = $("fType").value, q = $("fFind").value.trim().toLowerCase();
  return S.tasks.filter(function (t) { return t.done === (tab === "done") && (sub === "*" || t.pid === sub) && (!type || t.type === type) && (!q || (t.title + " " + t.desc + " " + subName(t.pid)).toLowerCase().indexOf(q) > -1); }).sort(function (a, b) {
    var v = function (t) { return sortKey === "pid" ? subName(t.pid) : sortKey === "left" ? t.due || "9999" : sortKey === "due" ? t.due || "9999" : sortKey === "diff" ? t.min : t[sortKey]; };
    var x = v(a), y = v(b); return sortDir * (typeof x === "number" ? x - y : String(x).localeCompare(String(y)));
  });
}
function renderSheet(force) {
  var el = document.activeElement;
  if (!force && el && el.closest && el.closest("#sheet") && el.type !== "checkbox") return;
  var sub = $("fSub").value, type = $("fType").value;
  $("fSub").innerHTML = '<option value="*">All subjects</option>' + options(sub); $("fSub").value = sub === "" && $("fSub").dataset.ready ? "" : proj(sub) ? sub : "*"; $("fSub").dataset.ready = 1;
  $("fType").innerHTML = '<option value="">All types</option>' + opts(S.lists.types.map(function (x) { return [x[1], x[1]]; }), type);
  var rows = visible();
  $("sheet").innerHTML = "<thead><tr><th><button type=\"button\">Done</button></th><th><button type=\"button\">#</button></th>" + COLS.map(function (c) { return '<th style="min-width:' + c[2] + 'px" aria-sort="' + (sortKey === c[0] ? (sortDir > 0 ? "ascending" : "descending") : "none") + '"><button type="button" data-sort="' + c[0] + '">' + c[1] + (sortKey === c[0] ? (sortDir > 0 ? " ↑" : " ↓") : "") + "</button></th>"; }).join("") + '<th><span class="sr">Delete</span></th></tr></thead><tbody>' +
    rows.map(function (t, i) { return '<tr class="' + (t.done ? "done" : "") + '"><td class="c"><input type="checkbox" data-done="' + t.id + '"' + (t.done ? " checked" : "") + ' aria-label="Completed ' + esc(t.title) + '"></td><td class="n">' + (i + 1) + "</td>" + COLS.map(function (c) { return cell(t, c[0]); }).join("") + '<td><button type="button" class="x" data-del="' + t.id + '" aria-label="Delete ' + esc(t.title) + '">&times;</button></td></tr>'; }).join("") +
    (tab === "open" ? '<tr><td></td><td class="n">+</td><td><input id="newRow" placeholder="Type a name to add a row" aria-label="New row" maxlength="120"></td>' + '<td></td>'.repeat(COLS.length) + "</tr>" : rows.length ? "" : '<tr><td colspan="' + (COLS.length + 3) + '" class="ro">Tick an item and it moves here.</td></tr>') + "</tbody>";
  $("tabOpen").textContent = "Pending (" + count(function (t) { return !t.done; }) + ")"; $("tabDone").textContent = "Done (" + count(function (t) { return t.done; }) + ")";
  $("tabOpen").setAttribute("aria-pressed", tab === "open"); $("tabDone").setAttribute("aria-pressed", tab === "done");
}
function newRows(text) {
  /* one row per line, so a column pasted from Excel works */
  var names = text.split(/\r?\n/).map(function (s) { return s.split("\t")[0].trim().slice(0, 120); }).filter(Boolean).slice(0, 200);
  if (!names.length) return;
  $("newRow").value = ""; /* stops a second change event adding the row twice */
  var sub = $("fSub").value, type = $("fType").value;
  names.forEach(function (n) { S.tasks.push(newTask({ title: n, pid: sub === "*" ? S.pid : sub, type: type || "Task" })); });
  $("fFind").value = ""; save(); $("newRow").blur(); renderAll(true); $("newRow").focus();
}
$("sheet").addEventListener("change", function (e) {
  if (e.target.id === "newRow") return newRows(e.target.value);
  var d = e.target.dataset, t = d.f && findTask(d.id); if (!t) return;
  var v = e.target.value;
  if (d.f === "title") { if (!v.trim()) { e.target.value = t.title; return toast("A row needs a name."); } v = v.trim(); }
  if (d.f === "pri") v = +v;
  if (d.f === "min") { v = Math.max(0, Math.min(6000, Math.round(+v) || 0)); e.target.value = v; }
  t[d.f] = v; if (t.done && d.f === "min") t.xp = XP[diffOf(v)];
  save();
  var tr = e.target.closest("tr"), i = 2;
  COLS.forEach(function (c) { var td = tr.children[i++]; if (c[0] === "left" || c[0] === "diff") td.outerHTML = cell(t, c[0]); });
  if (e.target.tagName === "SELECT") e.target.style.color = d.f === "pid" ? color(v) : d.f === "pri" ? PRI_COLORS[v % 5] : d.f === "status" ? (v === S.lists.stats[0] ? "#ff8fa6" : "#4ea8ff") : "";
  renderOverview(); renderSession(); renderCal(); renderCards(); renderReview(); checkAch();
});
$("sheet").addEventListener("paste", function (e) {
  if (e.target.id !== "newRow") return;
  var text = e.clipboardData.getData("text"); if (text.indexOf("\n") > -1) { e.preventDefault(); newRows(text); }
});
$("sheet").addEventListener("keydown", function (e) {
  if (e.key !== "Enter" || !e.target.closest("td")) return;
  e.preventDefault();
  if (e.target.id === "newRow") return newRows(e.target.value);
  var td = e.target.closest("td"), next = td.parentNode.nextElementSibling;
  var f = next && next.children[td.cellIndex].querySelector("input,select");
  if (f) f.focus(); else e.target.blur();
});
["fSub", "fType"].forEach(function (i) { $(i).onchange = function () { renderSheet(true); }; });
$("fFind").oninput = function () { renderSheet(true); };
$("tabOpen").onclick = function () { tab = "open"; renderSheet(true); };
$("tabDone").onclick = function () { tab = "done"; renderSheet(true); };
$("csv").onclick = function () {
  var q = function (v) { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  var lines = [["Done", "Name", "Type", "Subject", "Description", "Priority", "Status", "Due date", "Due time", "Minutes", "Difficulty", "Repeat", "Grade"]].concat(S.tasks.map(function (t) { return [t.done ? "Yes" : "No", t.title, t.type, subName(t.pid), t.desc, S.lists.pris[t.pri], t.done ? "Completed" : t.status, t.due, t.time, t.min, DIFF[diffOf(t.min)], t.rep, t.grade]; }));
  var a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["﻿" + lines.map(function (l) { return l.map(q).join(","); }).join("\r\n")], { type: "text/csv" })); a.download = "lifeos-tracker.csv"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
};

/* ---------- item dialog ---------- */
var editTask = null;
function openItem(id) {
  var t = findTask(id); editTask = t ? id : null; var v = t || newTask({});
  $("tTitle").textContent = t ? "Edit item" : "New item";
  $("tType").innerHTML = opts(S.lists.types.map(function (x) { return [x[1], x[1]]; }), v.type);
  $("tPri").innerHTML = opts(S.lists.pris.map(function (p, i) { return [i, p]; }), v.pri);
  $("tStatus").innerHTML = opts(S.lists.stats.map(function (s) { return [s, s]; }), v.status); $("tStatus").disabled = v.done;
  $("tSub").innerHTML = options(v.pid);
  $("tName").value = v.title; $("tDesc").value = v.desc; $("tDue").value = v.due; $("tTime").value = v.time; $("tMin").value = v.min; $("tRep").value = v.rep;
  $("taskDlg").showModal();
}
$("addItem").onclick = function () { openItem(); };
$("tCancel").onclick = function () { $("taskDlg").close(); };
$("tForm").onsubmit = function (e) {
  e.preventDefault();
  var name = $("tName").value.trim(); if (!name) return toast("Name the item.");
  var t = findTask(editTask); if (!t) { t = newTask({}); S.tasks.push(t); }
  Object.assign(t, { title: name, type: $("tType").value, pid: $("tSub").value, desc: $("tDesc").value.trim(), pri: +$("tPri").value, status: $("tStatus").value, due: $("tDue").value, time: $("tTime").value, rep: $("tRep").value, min: Math.max(0, Math.min(6000, Math.round(+$("tMin").value) || 0)) });
  if (t.done) t.xp = XP[diffOf(t.min)];
  save(); $("taskDlg").close(); renderAll(true);
};
document.addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
  if (d.sort) { sortDir = sortKey === d.sort ? -sortDir : 1; sortKey = d.sort; renderSheet(true); }
  else if (d.time) { sync(); flush(); S.active = S.active === d.time ? "" : d.time; var t = findTask(S.active); if (t && t.pid) S.pid = t.pid; save(); renderAll(true); }
});
$("subNew").onclick = $("setSub").onclick = function () { openProj(); };
$("subEdit").onclick = function () { openProj(S.pid); };

/* ---------- settings ---------- */
var LISTS = { lTypes: "types", lPris: "pris", lStats: "stats" };
function renderSettings() {
  $("setSubs").innerHTML = S.projects.map(function (p) { return "<li>" + dot(p.id) + '<span class="grow">' + esc(p.name) + '<br><span class="muted">' + p.goal + ' h weekly goal</span></span><button type="button" class="btn small" data-edit="' + p.id + '">Edit</button></li>'; }).join("") || '<li class="empty">No subjects yet.</li>';
  Object.keys(LISTS).forEach(function (box) {
    var k = LISTS[box];
    $(box).innerHTML = S.lists[k].map(function (v, i) {
      var fixed = k === "stats" && i === 0, at = ' data-l="' + k + '" data-i="' + i + '"';
      var inputs = k === "types" ? '<input style="width:64px"' + at + ' data-p="0" maxlength="4" value="' + esc(v[0]) + '" aria-label="Icon for ' + esc(v[1]) + '"><input class="grow"' + at + ' data-p="1" maxlength="24" value="' + esc(v[1]) + '" aria-label="Type name">' : '<input class="grow"' + at + ' maxlength="24" value="' + esc(v) + '" aria-label="Name"' + (fixed ? " disabled" : "") + ">";
      return '<div class="row">' + inputs + (fixed || k === "pris" ? "" : '<button type="button" class="x" data-ldel="' + k + '" data-i="' + i + '" aria-label="Remove">&times;</button>') + "</div>";
    }).join("") + (k === "pris" ? "" : '<button type="button" class="btn small" data-ladd="' + k + '">Add</button>');
  });
  $("grades").value = S.lists.grades.join(", ");
}
$("settings").addEventListener("change", function (e) {
  if (e.target.id === "grades") { S.lists.grades = e.target.value.split(",").map(function (g) { return g.trim().slice(0, 6); }).filter(Boolean); save(); return renderAll(true); }
  var d = e.target.dataset; if (!d.l) return;
  var list = S.lists[d.l], i = +d.i, v = e.target.value.trim();
  var names = list.map(function (x) { return d.l === "types" ? x[1] : x; });
  if (!v || (d.p !== "0" && names.indexOf(v) > -1)) { toast("Use a unique, non-empty name."); return renderSettings(); }
  if (d.l === "types") { if (d.p === "1") S.tasks.forEach(function (t) { if (t.type === list[i][1]) t.type = v; }); list[i][+d.p] = v; }
  else { if (d.l === "stats") S.tasks.forEach(function (t) { if (t.status === list[i]) t.status = v; }); list[i] = v; }
  save(); renderAll(true);
});
$("settings").addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
  if (d.ladd) { var n = "New " + (S.lists[d.ladd].length + 1); S.lists[d.ladd].push(d.ladd === "types" ? ["⭐", n] : n); }
  else if (d.ldel) {
    var list = S.lists[d.ldel]; if (list.length < 2) return toast("Keep at least one.");
    var gone = list.splice(+d.i, 1)[0];
    S.tasks.forEach(function (t) { if (d.ldel === "types" && t.type === gone[1]) t.type = list[0][1]; if (d.ldel === "stats" && t.status === gone) t.status = list[0]; });
  } else return;
  save(); renderAll(true);
});

/* ---------- achievements and rewards ---------- */
function mins() { return S.logs.reduce(function (a, l) { return a + l.min; }, 0); }
function ticks() { return S.habits.reduce(function (a, h) { return a + Object.keys(h.days).length; }, 0); }
function done() { return count(function (t) { return t.done; }); }
function level() { return Math.floor((1 + Math.sqrt(1 + 4 * totalXP() / 50)) / 2); }
var ACH = [
  ["first", "🌱", "First step", "Finish 1 item", done, 1, 1, "A piece of chocolate"],
  ["five", "✅", "Getting things done", "Finish 5 items", done, 5, 3, "A piece of cake"],
  ["twenty", "🏆", "Task master", "Finish 25 items", done, 25, 8, "Order your favorite meal"],
  ["focus1", "⏱️", "Locked in", "Focus for 1 hour in total", mins, 60, 2, "A good coffee or milk tea"],
  ["focus10", "🔥", "Deep worker", "Focus for 10 hours", mins, 600, 6, "Movie night"],
  ["focus50", "💎", "Marathon mind", "Focus for 50 hours", mins, 3000, 15, "Buy something on your wishlist"],
  ["streak3", "📅", "Three in a row", "3-day streak", streak, 3, 3, "An ice cream"],
  ["streak7", "⚡", "Full week", "7-day streak", streak, 7, 7, "A day out"],
  ["streak30", "👑", "Unstoppable", "30-day streak", streak, 30, 20, "A big treat you choose"],
  ["habit10", "🔁", "Habit starter", "Tick habits 10 times", ticks, 10, 3, "A long relaxing break"],
  ["lvl5", "⭐", "Level 5", "Reach level 5", level, 5, 5, "A new book or game"],
  ["lvl10", "🌟", "Level 10", "Reach level 10", level, 10, 10, "A dinner out"]
];
function treat(a) { return S.treats[a[0]] || a[7]; }
function balance() { return ACH.reduce(function (n, a) { return n + (S.earned[a[0]] ? a[6] : 0); }, 0) - S.spent.reduce(function (n, x) { return n + x.cost; }, 0); }
function checkAch() {
  var fresh = ACH.filter(function (a) { return !S.earned[a[0]] && a[4]() >= a[5]; });
  if (!fresh.length) return;
  fresh.forEach(function (a) { S.earned[a[0]] = Date.now(); }); save(); renderRewards();
  popup("Achievement unlocked", fresh.map(function (a) { return a[1] + " " + a[2] + ": +" + a[6] + " tokens. Reward: " + treat(a) + "."; }).join(" "), "Nice", "achievement");
}
function renderRewards() {
  $("tokens").textContent = balance() + (balance() === 1 ? " token" : " tokens");
  $("achs").innerHTML = ACH.map(function (a) {
    var got = S.earned[a[0]], v = Math.min(a[4](), a[5]);
    return '<article class="panel ach ' + (got ? "earned" : "locked") + '"><span class="icon" aria-hidden="true">' + a[1] + "</span><h2>" + a[2] + '</h2><p class="muted">' + a[3] + ", " + a[6] + " tokens</p><i class=\"bar\"><i style=\"width:" + (got ? 100 : v / a[5] * 100) + '%"></i></i><label class="field">Real-life reward <input data-treat="' + a[0] + '" maxlength="60" value="' + esc(treat(a)) + '"></label>' + (!got ? '<span class="muted">Locked</span>' : S.claimed[a[0]] ? '<span class="badge">Enjoyed</span>' : '<button type="button" class="btn solid" data-claim="' + a[0] + '">Claim reward</button>') + "</article>";
  }).join("");
  $("shop").innerHTML = S.shop.map(function (s) { return '<li><span class="grow">' + esc(s.name) + '<br><span class="muted">' + s.cost + ' tokens</span></span><button type="button" class="btn small" data-buy="' + s.id + '"' + (balance() < s.cost ? " disabled" : "") + '>Redeem</button><button type="button" class="x" data-sdel="' + s.id + '" aria-label="Remove ' + esc(s.name) + '">&times;</button></li>'; }).join("");
  $("history").textContent = S.spent.length ? "Redeemed: " + S.spent.slice(-5).map(function (x) { return x.name; }).join(", ") : "";
}
$("achievements").addEventListener("change", function (e) { var k = e.target.dataset.treat; if (k) { S.treats[k] = e.target.value.trim(); save(); renderRewards(); } });
$("achievements").addEventListener("click", function (e) {
  var b = e.target.closest("button"); if (!b) return; var d = b.dataset;
  if (d.claim) { S.claimed[d.claim] = 1; toast("Enjoy it. You earned this."); jingle("coin"); }
  else if (d.buy) { var s = S.shop.find(function (x) { return x.id === d.buy; }); if (balance() < s.cost || !confirm("Spend " + s.cost + " tokens on " + s.name + "?")) return; S.spent.push({ name: s.name, cost: s.cost }); toast("Enjoy your " + s.name); jingle("coin"); }
  else if (d.sdel) S.shop = S.shop.filter(function (x) { return x.id !== d.sdel; });
  else return;
  save(); renderRewards();
});
$("shopForm").onsubmit = function (e) {
  e.preventDefault(); var n = $("shopName").value.trim(), c = Math.round(+$("shopCost").value);
  if (!n || !(c >= 1 && c <= 999)) return toast("Add a name and a cost from 1 to 999.");
  S.shop.push({ id: uid(), name: n, cost: c }); $("shopName").value = $("shopCost").value = ""; save(); renderRewards();
};

/* ---------- alarms ---------- */
var audio, ringer, free = 0, waiting = [];
function unlockAudio() { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== "running") audio.resume(); } catch (e) {} }
document.addEventListener("pointerdown", unlockAudio);
document.addEventListener("keydown", unlockAudio);
/* notes are [frequency, start, length] in seconds */
function tones(notes, type, volume, at) {
  notes.forEach(function (n) {
    var o = audio.createOscillator(), g = audio.createGain(), s = at + n[1];
    o.type = type; o.frequency.value = n[0];
    g.gain.setValueAtTime(volume, s); g.gain.setValueAtTime(volume, s + n[2] * .7); g.gain.linearRampToValueAtTime(0, s + n[2]);
    o.connect(g); g.connect(audio.destination); o.start(s); o.stop(s + n[2]);
  });
}
/* game jingles, played one after another if several arrive together */
var JINGLES = {
  achievement: [[523, 0, .12], [659, .11, .12], [784, .22, .12], [1047, .33, .14], [784, .48, .1], [1047, .58, .4]],
  level: [[392, 0, .12], [523, .12, .12], [659, .24, .12], [784, .36, .24], [659, .62, .12], [784, .74, .12], [1047, .86, .6], [1319, .86, .6]],
  coin: [[988, 0, .08], [1319, .08, .35]]
};
function jingle(name) {
  unlockAudio(); if (!audio) return;
  var at = Math.max(audio.currentTime, free);
  tones(JINGLES[name], "square", .09, at);
  free = at + 1.6;
}
/* digital alarm clock: four sharp beeps, then a gap */
function beepBeep() {
  if (navigator.vibrate) try { navigator.vibrate([90, 70, 90, 70, 90, 70, 90]); } catch (e) {}
  if (!audio) return;
  if (audio.state !== "running") audio.resume();
  tones([0, .14, .28, .42].map(function (s) { return [2048, s, .08]; }), "square", .22, audio.currentTime);
}
function popup(title, msg, button, sound) {
  var p = $("pop");
  if ($("alarm").open) { waiting.push([title, msg, button, sound]); return; }
  if (sound) jingle(sound);
  if (p.open) { $("popM").textContent += " " + title + ": " + msg; return; }
  $("popT").textContent = title; $("popM").textContent = msg; $("popOk").textContent = button; p.showModal();
}
function hush() { clearInterval(ringer); ringer = null; if (navigator.vibrate) try { navigator.vibrate(0); } catch (e) {} }
function notify(msg) {
  toast(msg);
  if (!window.Notification || Notification.permission !== "granted" || !navigator.serviceWorker) return;
  navigator.serviceWorker.ready.then(function (r) { r.showNotification("LIFE OS", { body: msg, icon: "/icon-192.png", vibrate: [400, 150, 400] }); }).catch(function () {});
}
function hush() { clearInterval(ringer); ringer = null; if (navigator.vibrate) try { navigator.vibrate(0); } catch (e) {} }
function alarm(title, msg) {
  hush(); unlockAudio();
  if ($("pop").open) $("pop").close();
  $("alarmT").textContent = title; $("alarmM").textContent = msg;
  var clock = function () { var n = new Date(); $("alarmTime").textContent = pad(n.getHours()) + ":" + pad(n.getMinutes()); };
  clock(); if (!$("alarm").open) $("alarm").showModal();
  notify(title + ". " + msg); beepBeep();
  /* rings until stopped; gives up after 10 minutes */
  var until = Date.now() + 600000;
  ringer = setInterval(function () { clock(); if (Date.now() > until) hush(); else beepBeep(); }, 1000);
}
$("alarmStop").onclick = function () { $("alarm").close(); };
$("alarm").addEventListener("close", function () { hush(); waiting.splice(0).forEach(function (w) { popup(w[0], w[1], w[2], w[3]); }); });
$("popOk").onclick = function () { $("pop").close(); };
$("testRing").onclick = function () { unlockAudio(); alarm("Alarm test", "This is how a finished session sounds."); };
$("testReward").onclick = function () { popup("Level up", "This is how reaching a new level sounds.", "Nice", "level"); };
$("install2").onclick = function () { $("install").onclick(); };
function reminders() {
  var now = Date.now(), tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
  [today(), ds(tomorrow)].forEach(function (day) {
    S.events.concat(S.tasks.filter(function (t) { return !t.done && t.time; }).map(function (t) { return { id: t.id, title: t.title, date: t.due, start: t.time, remind: 0 }; })).forEach(function (e) {
      if (!occurs(e, day)) return;
      var key = e.id + day + e.start, start = +when(day, e.start);
      if (!S.notified[key] && now >= start - e.remind * 60000 && now < start + 300000) { S.notified[key] = 1; save(); alarm(e.type === "block" ? "Time to work" : "Reminder", e.title + " at " + e.start); }
    });
  });
}

/* ---------- weekly review ---------- */
var back = 0;
function weekOf(n) { var now = new Date(), i, o = []; for (i = 0; i < 7; i++) o.push(ds(new Date(now.getFullYear(), now.getMonth(), now.getDate() - (now.getDay() + 6) % 7 - n * 7 + i))); return o; }
function stats(w) {
  var has = function (d) { return w.indexOf(d) > -1; };
  var logs = S.logs.filter(function (l) { return has(l.d); }), fin = S.tasks.filter(function (t) { return t.done && has(ds(new Date(t.at))); });
  var r = { logs: logs, finished: fin, min: 0, xp: 0, ticks: 0, days: {} };
  logs.forEach(function (l) { r.min += l.min; r.xp += l.xp; r.days[l.d] = (r.days[l.d] || 0) + l.min; });
  fin.forEach(function (t) { r.xp += t.xp || 10; });
  S.habits.forEach(function (x) { Object.keys(x.days).filter(has).forEach(function (d) { r.ticks++; r.xp += x.days[d] === 1 ? 5 : x.days[d]; }); });
  return r;
}
function hrs(min) { return (min / 60).toFixed(1) + " h"; }
function renderReview() {
  var w = weekOf(back), a = stats(w), b = stats(weekOf(back + 1));
  var day = function (d, o) { return when(d, "12:00").toLocaleDateString("en", o || { month: "short", day: "numeric" }); };
  $("rRange").textContent = day(w[0]) + " to " + day(w[6]); $("rNext").disabled = back === 0;
  var diff = a.min - b.min, best = Object.keys(a.days).sort(function (x, y) { return a.days[y] - a.days[x]; })[0];
  var overdue = S.tasks.filter(function (t) { return !t.done && dueInfo(t).late; }).sort(byDue);
  var soon = S.tasks.filter(function (t) { var n = +dueInfo(t).short; return !t.done && t.due && n >= 0 && n <= 7; }).sort(byDue);
  var items = function (list, note, empty) { return '<ul class="list">' + (list.map(function (t) { return "<li>" + dot(t.pid) + '<span class="grow">' + esc(t.title) + '<br><span class="muted">' + esc(subName(t.pid)) + ", " + note(t) + "</span></span></li>"; }).join("") || '<li class="empty">' + empty + "</li>") + "</ul>"; };
  var summary = !a.min && !a.finished.length && !a.ticks ? "No activity recorded " + (back ? "that week." : "yet this week.") :
    "You focused " + hrs(a.min) + " and finished " + a.finished.length + (a.finished.length === 1 ? " item. " : " items. ") + (diff > 0 ? "That is " + hrs(diff) + " more focus than the week before." : diff < 0 ? "That is " + hrs(-diff) + " less focus than the week before." : "Focus time matches the week before.") + (best ? " Your best day was " + day(best, { weekday: "long" }) + "." : "");
  var subjects = S.projects.map(function (p) { var m = a.logs.reduce(function (n, l) { return n + (l.pid === p.id ? l.min : 0); }, 0); return '<div class="hbar"><span>' + esc(p.name) + '</span><i><i style="width:' + Math.min(100, m / 60 / p.goal * 100) + "%;background:" + p.color + '"></i></i><span>' + Math.round(m / 60 / p.goal * 100) + "%</span></div>"; }).join("");
  $("rBody").innerHTML = "<p>" + summary + '</p><div class="stats">' + [["Hours studied", hrs(a.min)], ["Items finished", a.finished.length], ["XP earned", a.xp], ["Habit ticks", a.ticks]].map(function (k) { return '<div><span class="muted">' + k[0] + "</span><b>" + k[1] + "</b></div>"; }).join("") + "</div>" +
    (subjects ? "<h3>Weekly goal by subject</h3>" + subjects : "") +
    '<div class="cols"><div><h3>Finished</h3>' + items(a.finished, function (t) { return day(ds(new Date(t.at))); }, "Nothing finished.") + "</div><div><h3>Overdue now</h3>" + items(overdue, function (t) { return dueInfo(t).text; }, "Nothing overdue.") + "<h3>Due in the next 7 days</h3>" + items(soon, function (t) { return dueInfo(t).text; }, "Nothing due soon.") + "</div></div>";
}
$("rPrev").onclick = function () { back++; renderReview(); };
$("rNext").onclick = function () { if (back) back--; renderReview(); };

/* ---------- restore from backup ---------- */
/* a backup is an outside file, so every field is rebuilt and checked before use */
function clean(d) {
  var list = function (v) { return Array.isArray(v) ? v.filter(function (x) { return x && typeof x === "object"; }).slice(0, 20000) : []; };
  var str = function (v, n) { return typeof v === "string" ? v.slice(0, n) : ""; };
  var id = function (v) { return typeof v === "string" && /^[\w-]{1,200}$/.test(v) ? v : ""; };
  var num = function (v, lo, hi, def) { return typeof v === "number" && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; };
  var date = function (v) { return typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ""; };
  var time = function (v) { return typeof v === "string" && /^\d{2}:\d{2}$/.test(v) ? v : ""; };
  var rep = function (v) { return v === "daily" || v === "weekly" ? v : ""; };
  var map = function (v, f) { var o = {}; if (v && typeof v === "object") Object.keys(v).forEach(function (k) { if (/^[\w:-]{1,250}$/.test(k) && k !== "__proto__") o[k] = f(v[k]); }); return o; };
  var names = function (v) { return Array.isArray(v) ? v.map(function (x) { return str(x, 24); }).filter(Boolean).slice(0, 50) : []; };
  var o = {
    projects: list(d.projects).map(function (p) { return { id: id(p.id), name: str(p.name, 40) || "Subject", color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : "#ffffff", goal: num(p.goal, .5, 100, 10) }; }).filter(function (p) { return p.id; }).slice(0, 50),
    tasks: list(d.tasks).map(function (t) { var o = { id: id(t.id), pid: id(t.pid), title: str(t.title, 120), type: str(t.type, 24), desc: str(t.desc, 500), pri: Math.round(num(t.pri, 0, 49, 1)), status: str(t.status, 24), due: date(t.due), time: time(t.time), min: num(t.min, 0, 1e6, 0), rep: rep(t.rep), grade: str(t.grade, 6), done: t.done === true, next: id(t.next) }; if (o.done) { o.at = num(t.at, 0, 1e14, Date.now()); o.xp = num(t.xp, 0, 1000, 10); } return o; }).filter(function (t) { return t.id; }),
    logs: list(d.logs).map(function (l) { return { d: date(l.d), pid: id(l.pid), min: num(l.min, 0, 1500, 0), xp: num(l.xp, 0, 5000, 0) }; }).filter(function (l) { return l.d; }),
    habits: list(d.habits).map(function (x) { return { id: id(x.id), name: str(x.name, 60), min: num(x.min, 1, 600, 15), days: map(x.days, function (v) { return num(v, 0, 50, 0); }) }; }).filter(function (x) { return x.id; }),
    events: list(d.events).map(function (e) { return { id: id(e.id), type: e.type === "block" || e.type === "reminder" ? e.type : "event", title: str(e.title, 100), date: date(e.date), start: time(e.start), end: time(e.end), pid: id(e.pid), gid: id(e.gid), remind: num(e.remind, 0, 40320, 10), rep: rep(e.rep) }; }).filter(function (e) { return e.id && e.date; }),
    notified: map(d.notified, function () { return 1; }),
    earned: map(d.earned, function (v) { return num(v, 1, 1e14, 1); }),
    treats: map(d.treats, function (v) { return str(v, 60); }),
    claimed: map(d.claimed, function () { return 1; }),
    spent: list(d.spent).map(function (x) { return { name: str(x.name, 60), cost: num(x.cost, 0, 999, 0) }; }),
    pid: id(d.pid), active: id(d.active), mode: ["light", "medium", "deep", "custom"].indexOf(d.mode) > -1 ? d.mode : "light",
    f: num(d.f, 1, 99, 20), r: num(d.r, 1, 60, 10), autoFloat: d.autoFloat !== false, seenGuide: true, timer: null
  };
  if (Array.isArray(d.shop)) o.shop = list(d.shop).map(function (x) { return { id: id(x.id), name: str(x.name, 60), cost: num(x.cost, 1, 999, 1) }; }).filter(function (x) { return x.id; });
  var l = d.lists || {}, types = (Array.isArray(l.types) ? l.types : []).filter(Array.isArray).map(function (x) { return [str(x[0], 4), str(x[1], 24)]; }).filter(function (x) { return x[1]; }).slice(0, 50);
  if (types.length && names(l.pris).length && names(l.stats).length) o.lists = { types: types, pris: names(l.pris), stats: names(l.stats), grades: names(l.grades) };
  return o;
}
$("restore").onclick = function () { $("restoreFile").click(); };
$("restoreFile").onchange = function () {
  var file = this.files[0]; this.value = ""; if (!file) return;
  if (file.size > 5e6) return toast("That file is too large to be a LIFE OS backup.");
  var reader = new FileReader();
  reader.onload = function () {
    var data;
    try { data = JSON.parse(reader.result); if (!Array.isArray(data.tasks) || !Array.isArray(data.projects) || !Array.isArray(data.logs)) throw 0; data = clean(data); }
    catch (e) { return toast("That is not a LIFE OS backup file."); }
    if (!confirm("Replace everything here with the backup (" + data.tasks.length + " tasks, " + data.projects.length + " subjects)?")) return;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { return toast("This browser could not save the backup."); }
    erasing = true; T().running = false; location.reload();
  };
  reader.readAsText(file);
};

/* ---------- new user guide ---------- */
$("guideOk").onclick = $("guideX").onclick = function () { $("guide").close(); };
$("guide").addEventListener("close", function () { S.seenGuide = true; save(); });
$("openGuide").onclick = function () { $("guide").showModal(); };

/* another tab or the installed app changed the data: use the newest copy */
window.addEventListener("storage", function (e) {
  if (e.key !== KEY) return;
  if (e.newValue === null) { erasing = true; return location.reload(); }
  try { Object.assign(S, JSON.parse(e.newValue)); } catch (x) { return; }
  paint(); renderAll();
});

/* ---------- render and start ---------- */
function renderAll(force) { renderSession(); renderOverview(); renderSheet(force === true); renderCards(); renderChart(); renderHabits(); renderDone(); renderReview(); renderCal(); renderSettings(); renderRewards(); renderLevel(); checkAch(); }
function streak() {
  var days = {}, d = new Date(), n = 0;
  S.logs.forEach(function (l) { days[l.d] = 1; });
  S.tasks.forEach(function (t) { if (t.done) days[ds(new Date(t.at))] = 1; });
  S.habits.forEach(function (h) { Object.assign(days, h.days); });
  if (!days[ds(d)]) d.setDate(d.getDate() - 1);
  while (days[ds(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
/* pick up where you left off */
function park() { if (!T().running) return; sync(); T().running = false; flush(); save(); }
if (T().running && T().seen && Date.now() - T().seen > 90000) { T().left = Math.max(1, Math.round((T().endAt - T().seen) / 1000)); T().running = false; save(); }
var erasing = false;
window.addEventListener("pagehide", function () { if (!erasing) park(); });
window.addEventListener("pageshow", function (e) { if (e.persisted) paint(); });
if (!location.hash && S.view && S.view !== "home") history.replaceState(null, "", "#" + S.view);
save(); renderModes(); renderAll(true); route();
if (!S.seenGuide) $("guide").showModal();
setInterval(tick, 250); setInterval(reminders, 10000); reminders();
