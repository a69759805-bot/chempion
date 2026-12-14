var KEY = "kuntartibi", tasks = [], proofs = {}, audio = null, beepTimer = null, lastNotify = 0;
var DAYS = ["Ya", "Du", "Se", "Ch", "Pa", "Ju", "Sh"]; // 0 = yakshanba

try { tasks = JSON.parse(localStorage.getItem(KEY) || "[]"); } catch (e) { tasks = []; }

// Eski ishlarni yangi tizimga o'tkazish
tasks.forEach(function (t) {
  if (!t.days && t.daily) t.days = [0, 1, 2, 3, 4, 5, 6];
});

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(tasks)); } catch (e) {}
}

function today() {
  var d = new Date();
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}

function tomorrow() {
  var d = new Date();
  d.setDate(d.getDate() + 1);
  return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate();
}

function hm(d) {
  return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0");
}

function esc(s) {
  return s.replace(/[&<>"]/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
  });
}

function isToday(t) {
  if (t.days) return t.days.indexOf(new Date().getDay()) !== -1;
  return t.date === today();
}

function daysText(t) {
  if (!t.days) return "Bugun";
  if (t.days.length === 7) return "Har kuni";
  var order = [1, 2, 3, 4, 5, 6, 0];
  return order.filter(function (d) { return t.days.indexOf(d) !== -1; })
    .map(function (d) { return DAYS[d]; }).join(", ");
}

function state(t) {
  if (!isToday(t)) return "later";
  if (t.doneDate === today()) return "done";
  if (t.skip === today()) return "wait";
  return hm(new Date()) >= t.time ? "ring" : "wait";
}

// ---- Ovoz va bildirishnoma ruxsati ----
document.getElementById("snd").onclick = function () {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    beep();
  } catch (e) {}
  try {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }
  } catch (e) {}
  document.getElementById("sndm").textContent = "Ovoz va bildirishnoma yoqildi ✅";
};

function beep() {
  if (!audio) return;
  var o = audio.createOscillator(), g = audio.createGain();
  o.type = "square";
  o.frequency.value = 880;
  g.gain.value = 0.15;
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.25);
}

// ---- Boshqa sahifada bo'lsa ham chiqadigan yozuv ----
function notify(names) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  try {
    var n = new Notification("⏰ Siz ishni bajarmadingiz!", {
      body: names + " — isbot yuklang, aks holda signal to‘xtamaydi!",
      tag: "kuntartibi",
      renotify: true,
      requireInteraction: true
    });
    n.onclick = function () { window.focus(); n.close(); };
  } catch (e) {}
}

// ---- Kunlarni tanlash tugmalari ----
var chips = document.querySelectorAll(".dchip");

function setDays(arr) {
  chips.forEach(function (c) {
    var on = arr.indexOf(Number(c.getAttribute("data-d"))) !== -1;
    c.classList.toggle("on", on);
  });
}

chips.forEach(function (c) {
  c.onclick = function () { c.classList.toggle("on"); };
});
document.getElementById("qAll").onclick = function () { setDays([0, 1, 2, 3, 4, 5, 6]); };
document.getElementById("qWork").onclick = function () { setDays([1, 2, 3, 4, 5]); };
document.getElementById("qEnd").onclick = function () { setDays([6, 0]); };

function selectedDays() {
  var arr = [];
  chips.forEach(function (c) {
    if (c.classList.contains("on")) arr.push(Number(c.getAttribute("data-d")));
  });
  return arr;
}

// ---- Ro'yxatni chizish ----
function render() {
  var list = document.getElementById("list"), html = "", other = "";
  var ring = 0, total = 0, dn = 0;
  tasks.sort(function (a, b) { return a.time < b.time ? -1 : 1; });

  tasks.forEach(function (t) {
    var s = state(t);

    if (s === "later") {
      if (t.days) {
        other += '<div class="card other"><div class="task">' +
          '<div class="badge">' + t.time + '</div>' +
          '<div class="info"><div class="t">' + esc(t.name) + '</div>' +
          '<div class="m">' + daysText(t) + '</div></div>' +
          '<button class="del" data-del="' + t.id + '">🗑</button></div></div>';
      }
      return;
    }

    total++;
    if (s === "done") dn++;
    if (s === "ring") ring++;

    var cls = s === "done" ? "done" : s === "ring" ? "ring" : "";
    var icon = s === "done" ? "✅" : s === "ring" ? "🚨" : "🕒";

    html += '<div class="card ' + cls + '"><div class="task">' +
      '<div class="badge">' + t.time + '</div>' +
      '<div class="info"><div class="t">' + icon + ' ' + esc(t.name) + '</div>' +
      '<div class="m">' + daysText(t) +
      (s === "ring" ? " · VAQT KELDI!" : s === "done" ? " · Bajarildi" : "") + '</div></div>' +
      '<button class="del" data-del="' + t.id + '">🗑</button></div>';

    if (s === "ring") {
      html += '<div class="proof"><div class="m">Ishni bajarganingni isbotla: rasm yoki video yubor.</div>' +
        '<div class="upl">' +
        '<label class="up" for="g' + t.id + '">🖼 Galereyadan</label>' +
        '<input class="hid" id="g' + t.id + '" type="file" accept="image/*,video/*" data-file="' + t.id + '">' +
        '<label class="up" for="c' + t.id + '">📷 Kameradan</label>' +
        '<input class="hid" id="c' + t.id + '" type="file" accept="image/*,video/*" capture="environment" data-file="' + t.id + '">' +
        '</div>' +
        (proofs[t.id] ? proofs[t.id].html : "") +
        '<button class="main ok" data-done="' + t.id + '"' + (proofs[t.id] ? "" : " disabled") + '>✔ Bajarildi</button>' +
        '</div>';
    }
    html += "</div>";
  });

  list.innerHTML = html || '<div class="card empty">Bugun ish yo‘q.<br>Yuqoridan yangi ish qo‘shing ✨</div>';
  document.getElementById("other").innerHTML = other;
  document.getElementById("otherTtl").style.display = other ? "block" : "none";

  document.getElementById("stat").textContent = dn + "/" + total;
  document.getElementById("ringfg").style.strokeDashoffset = 214 * (1 - (total ? dn / total : 0));

  if (ring && !beepTimer) beepTimer = setInterval(beep, 800);
  if (!ring && beepTimer) { clearInterval(beepTimer); beepTimer = null; }
}

// ---- Ish qo'shish ----
document.getElementById("add").onclick = function () {
  var n = document.getElementById("name").value.trim();
  var tm = document.getElementById("time").value;
  var days = selectedDays();
  var err = document.getElementById("err");

  if (!n) { err.textContent = "Ish nomini yozing."; return; }
  if (!tm) { err.textContent = "Vaqtni tanlang."; return; }
  if (!days.length) { err.textContent = "Kamida bitta kunni tanlang."; return; }
  err.textContent = "";

  var task = {
    id: Date.now(),
    name: n,
    time: tm,
    days: days,
    doneDate: "",
    skip: ""
  };

  // Vaqt bugun o'tib ketgan bo'lsa, bugun chalinmasin
  if (tm <= hm(new Date())) task.skip = today();

  tasks.push(task);
  document.getElementById("name").value = "";
  save();
  render();
};

// ---- O'chirish va "Bajarildi" ----
function onListClick(e) {
  var d = e.target.getAttribute("data-del");
  var k = e.target.getAttribute("data-done");
  if (d) {
    tasks = tasks.filter(function (t) { return String(t.id) !== d; });
    save();
    render();
  }
  if (k) {
    tasks.forEach(function (t) {
      if (String(t.id) === k && proofs[t.id]) {
        t.doneDate = today();
        delete proofs[t.id];
      }
    });
    save();
    render();
  }
}
document.getElementById("list").addEventListener("click", onListClick);
document.getElementById("other").addEventListener("click", onListClick);

// ---- Isbot (rasm/video) yuklash ----
document.getElementById("list").addEventListener("change", function (e) {
  var id = e.target.getAttribute("data-file");
  if (!id) return;
  var f = e.target.files[0];
  if (!f) return;
  var u = URL.createObjectURL(f);
  proofs[id] = {
    html: f.type.indexOf("video") === 0
      ? '<video src="' + u + '" controls></video>'
      : '<img src="' + u + '" alt="isbot">'
  };
  render();
});

// ---- Soat, vaqt tekshiruvi va eslatma (har soniyada) ----
function tick() {
  var now = new Date();
  document.getElementById("clock").textContent =
    now.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  document.getElementById("date").textContent =
    now.toLocaleDateString("uz-UZ", { weekday: "long", day: "numeric", month: "long" });

  var ringing = tasks.filter(function (t) { return state(t) === "ring"; });
  var cur = document.querySelectorAll(".ring").length;

  if ((ringing.length ? 1 : 0) !== (cur ? 1 : 0) || (ringing.length && !beepTimer)) render();

  if (ringing.length) {
    document.title = now.getSeconds() % 2 ? "🚨 Ishni bajar!" : "⏰ Kun tartibi";
    if (Date.now() - lastNotify > 15000) {
      lastNotify = Date.now();
      notify(ringing.map(function (t) { return t.name; }).join(", "));
    }
  } else {
    document.title = "Kun tartibi";
  }
}

setInterval(tick, 1000);
tick();
render();