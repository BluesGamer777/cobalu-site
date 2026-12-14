/* Products and Services dropdowns (every page). On devices that can hover, hover and keyboard focus open them with CSS
   alone and clicking a link goes to its page as normal. On touch screens (no hover) a tap toggles a menu open and
   closed, so a second tap closes it instead of navigating away, and opening one closes the other: only one is open at
   a time. This script also keeps aria-expanded in sync and handles Escape and tapping outside. Same-origin, no
   dependencies. */
(function () {
  "use strict";
  var d = document;
  var noHover = window.matchMedia && matchMedia("(hover: none)");
  function isTouch() { return !!(noHover && noHover.matches); }
  var all = [];
  d.querySelectorAll(".nav-dd").forEach(function (dd) {
    var link = dd.querySelector(".nav-dd-link");
    if (!link) return;
    function sync() {
      var open = dd.classList.contains("open") || (!isTouch() && (dd.matches(":hover") || dd.matches(":focus-within")));
      link.setAttribute("aria-expanded", open ? "true" : "false");
    }
    function close() { dd.classList.remove("open"); sync(); }
    all.push({ dd: dd, close: close, sync: sync });
    ["mouseenter", "mouseleave", "focusin", "focusout"].forEach(function (ev) { dd.addEventListener(ev, function () { setTimeout(function () { all.forEach(function (o) { o.sync(); }); }, 0); }); });
    link.addEventListener("click", function (e) {
      if (!isTouch()) return;
      e.preventDefault();
      var opening = !dd.classList.contains("open");
      all.forEach(function (o) { if (o.dd !== dd) o.close(); });
      dd.classList.toggle("open", opening);
      sync();
    });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && dd.classList.contains("open")) { dd.classList.remove("open"); sync(); link.focus(); }
    });
    d.addEventListener("click", function (e) { if (!dd.contains(e.target) && dd.classList.contains("open")) { dd.classList.remove("open"); sync(); } });
    sync();
  });
})();
