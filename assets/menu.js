/* Products dropdown (home and product pages). On devices that can hover, hover and keyboard focus open it with CSS
   alone and clicking the link goes to #products as normal. On touch screens (no hover) a tap toggles it open and
   closed, so a second tap closes the menu instead of navigating away. This script also keeps aria-expanded in sync
   and handles Escape and tapping outside. Same-origin, no dependencies. */
(function () {
  "use strict";
  var d = document;
  var noHover = window.matchMedia && matchMedia("(hover: none)");
  function isTouch() { return !!(noHover && noHover.matches); }
  d.querySelectorAll(".nav-dd").forEach(function (dd) {
    var link = dd.querySelector(".nav-dd-link");
    if (!link) return;
    function sync() {
      var open = dd.classList.contains("open") || (!isTouch() && (dd.matches(":hover") || dd.matches(":focus-within")));
      link.setAttribute("aria-expanded", open ? "true" : "false");
    }
    ["mouseenter", "mouseleave", "focusin", "focusout"].forEach(function (ev) { dd.addEventListener(ev, function () { setTimeout(sync, 0); }); });
    link.addEventListener("click", function (e) {
      if (!isTouch()) return;
      e.preventDefault();
      dd.classList.toggle("open");
      sync();
    });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && dd.classList.contains("open")) { dd.classList.remove("open"); sync(); link.focus(); }
    });
    d.addEventListener("click", function (e) { if (!dd.contains(e.target) && dd.classList.contains("open")) { dd.classList.remove("open"); sync(); } });
    sync();
  });
})();
