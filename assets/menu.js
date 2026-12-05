/* Products dropdown (home and product pages). Hover and keyboard focus open it with CSS alone;
   this adds aria-expanded, Escape to close, and tap-to-open on touch screens. Same-origin, no dependencies. */
(function () {
  "use strict";
  var d = document;
  var touch = window.matchMedia && matchMedia("(hover: none)");
  d.querySelectorAll(".nav-dd").forEach(function (dd) {
    var link = dd.querySelector(".nav-dd-link");
    if (!link) return;
    function sync() {
      var open = dd.classList.contains("open") || dd.matches(":hover") || dd.matches(":focus-within");
      link.setAttribute("aria-expanded", open ? "true" : "false");
    }
    ["mouseenter", "mouseleave", "focusin", "focusout"].forEach(function (ev) { dd.addEventListener(ev, function () { setTimeout(sync, 0); }); });
    link.addEventListener("click", function (e) {
      if (touch && touch.matches && !dd.classList.contains("open")) { e.preventDefault(); dd.classList.add("open"); sync(); }
    });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && dd.classList.contains("open")) { dd.classList.remove("open"); sync(); link.focus(); }
    });
    d.addEventListener("click", function (e) { if (!dd.contains(e.target) && dd.classList.contains("open")) { dd.classList.remove("open"); sync(); } });
  });
})();
