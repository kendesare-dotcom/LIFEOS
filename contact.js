(function () {
  var f = document.getElementById("fb"), t0 = Date.now();
  f.addEventListener("submit", function (e) {
    var err = "", m = f.message.value.trim();
    if (!f.elements.name.value.trim()) err = "Enter your name.";
    else if (m.length < 10) err = "Write at least 10 characters.";
    else if ((m.match(/https?:\/\//g) || []).length > 2) err = "Remove some links. Two at most.";
    else if (Date.now() - t0 < 3000) err = "That was very fast. Wait a moment and send again.";
    if (err) { e.preventDefault(); document.getElementById("fbErr").textContent = err; }
  });
})();
