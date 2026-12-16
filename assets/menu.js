/* Products and Services dropdowns (every page). On devices that can hover, hovering opens a menu with CSS and clicking
   its link goes to its page as normal. On touch screens (no hover) a tap toggles a menu open and closed, so a second tap
   closes it instead of navigating away. With the keyboard, Tab moves past a closed menu's trigger without walking
   through its links; Enter, Space or Arrow Down opens it (Arrow Down also focuses the first link), and its links are
   then next in the tab order. Opening one closes the other: only one is open at a time. Escape, tapping outside or
   tabbing out closes it. This script also keeps aria-expanded in sync. Same-origin, no dependencies. */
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
      var open = dd.classList.contains("open") || (!isTouch() && dd.matches(":hover"));
      link.setAttribute("aria-expanded", open ? "true" : "false");
    }
    function close() { dd.classList.remove("open"); sync(); }
    function setOpen(opening) {
      all.forEach(function (o) { if (o.dd !== dd) o.close(); });
      dd.classList.toggle("open", opening);
      sync();
    }
    all.push({ dd: dd, close: close, sync: sync });
    ["mouseenter", "mouseleave"].forEach(function (ev) { dd.addEventListener(ev, function () { setTimeout(function () { all.forEach(function (o) { o.sync(); }); }, 0); }); });
    link.addEventListener("click", function (e) {
      if (!isTouch()) return;
      e.preventDefault();
      setOpen(!dd.classList.contains("open"));
    });
    link.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "Enter" || k === " " || k === "Spacebar" || k === "ArrowDown") {
        e.preventDefault();
        var opening = k === "ArrowDown" ? true : !dd.classList.contains("open");
        setOpen(opening);
        if (opening && k === "ArrowDown") { var first = dd.querySelector(".nav-dd-panel a"); if (first) first.focus(); }
      }
    });
    dd.addEventListener("focusout", function (e) {
      if (e.relatedTarget && dd.contains(e.relatedTarget)) return;
      setTimeout(function () { if (!dd.contains(d.activeElement)) close(); }, 0);
    });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && dd.classList.contains("open")) { close(); link.focus(); }
    });
    d.addEventListener("click", function (e) { if (!dd.contains(e.target) && dd.classList.contains("open")) close(); });
    sync();
  });
})();
