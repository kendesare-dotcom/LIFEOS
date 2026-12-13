/* Cookie consent + analytics. Analytics loads only after "Accept". */
(function () {
  var KEY = "lifeos.consent", cfg = window.LIFEOS_CONFIG || {};
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function loadGA() {
    if (!/^G-[A-Z0-9]+$/.test(cfg.gaId || "") || window.gtag) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag("js", new Date()); gtag("config", cfg.gaId);
    var s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + cfg.gaId;
    document.head.appendChild(s);
  }
  function banner() {
    if (document.getElementById("consent")) return;
    var b = document.createElement("div");
    b.id = "consent"; b.setAttribute("role", "region"); b.setAttribute("aria-label", "Cookie consent");
    b.innerHTML = '<p>LIFE OS saves your data in this browser. With your OK we also use analytics cookies. <a href="/privacy.html">Privacy policy</a></p>' +
      '<div class="row"><button type="button" data-c="yes" class="btn">Accept analytics</button><button type="button" data-c="no" class="btn">Decline</button></div>';
    b.addEventListener("click", function (e) {
      var c = e.target.getAttribute("data-c"); if (!c) return;
      var had = get();
      try { localStorage.setItem(KEY, c); } catch (x) {}
      b.remove();
      if (c === "yes") loadGA(); else if (had === "yes") location.reload();
    });
    document.body.appendChild(b);
  }
  if (get() === "yes") loadGA(); else if (!get()) banner();
  document.addEventListener("click", function (e) { if (e.target.id === "cookieSettings") banner(); });
})();
