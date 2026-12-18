/* Products, Services and Company menus (every page). The three triggers are buttons, not links: they only open and
   close their menu and never navigate. On devices that can hover, hovering a trigger opens its menu with CSS. A mouse
   click toggles the menu: if hovering already opened it, the click keeps it open (pinned) instead of closing it again,
   and the next click closes it, even while the pointer is still over it. On touch screens (no hover) a tap toggles a
   menu open and closed. With the keyboard, Enter or Space toggles the menu, Arrow Down opens it and focuses the first
   link, and its links are then next in the tab order. Opening one closes the others: only one is open at a time. Escape,
   clicking or tapping outside, moving the pointer away from a pinned menu, or tabbing out closes it. This script also
   keeps aria-expanded in sync. Same-origin, no dependencies. */
(function () {
  "use strict";
  var d = document;
  var noHover = window.matchMedia && matchMedia("(hover: none)");
  function isTouch() { return !!(noHover && noHover.matches); }
  function hovered(dd) { return !isTouch() && dd.matches(":hover"); }
  var all = [];
  d.querySelectorAll(".nav-dd").forEach(function (dd) {
    var link = dd.querySelector(".nav-dd-link");
    if (!link) return;
    function isOpen() {
      if (dd.classList.contains("dismissed")) return false;
      return dd.classList.contains("open") || hovered(dd);
    }
    function sync() { link.setAttribute("aria-expanded", isOpen() ? "true" : "false"); }
    function close() { dd.classList.remove("open"); dd.classList.remove("dismissed"); sync(); }
    function setOpen(opening) {
      all.forEach(function (o) { if (o.dd !== dd) o.close(); });
      dd.classList.remove("dismissed");
      if (!opening && hovered(dd)) dd.classList.add("dismissed");
      dd.classList.toggle("open", opening);
      sync();
    }
    function toggle() {
      if (dd.classList.contains("open")) { setOpen(false); return; }
      if (hovered(dd) && !dd.classList.contains("dismissed")) {
        // Hover already shows the menu: pin it open rather than closing it on the same click.
        all.forEach(function (o) { if (o.dd !== dd) o.close(); });
        dd.classList.add("open");
        sync();
        return;
      }
      setOpen(true);
    }
    all.push({ dd: dd, close: close, sync: sync });
    dd.addEventListener("mouseenter", function () {
      setTimeout(function () {
        if (!isTouch()) all.forEach(function (o) { if (o.dd !== dd) o.close(); });
        all.forEach(function (o) { o.sync(); });
      }, 0);
    });
    dd.addEventListener("mouseleave", function () {
      // Leaving a pinned menu closes it, like a normal hover menu; a menu closed by click is ready to open again.
      setTimeout(function () {
        if (!isTouch()) { dd.classList.remove("open"); dd.classList.remove("dismissed"); }
        all.forEach(function (o) { o.sync(); });
      }, 0);
    });
    link.addEventListener("click", function () { toggle(); });
    link.addEventListener("keydown", function (e) {
      var k = e.key;
      if (k === "Enter" || k === " " || k === "Spacebar" || k === "ArrowDown") {
        e.preventDefault();
        if (k === "ArrowDown") setOpen(true); else toggle();
        if (k === "ArrowDown") { var first = dd.querySelector(".nav-dd-panel a"); if (first) first.focus(); }
      }
    });
    dd.addEventListener("focusout", function (e) {
      if (e.relatedTarget && dd.contains(e.relatedTarget)) return;
      setTimeout(function () { if (!dd.contains(d.activeElement)) { dd.classList.remove("open"); sync(); } }, 0);
    });
    d.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && (dd.classList.contains("open") || d.activeElement === link) && isOpen()) {
        setOpen(false);
        link.focus();
      }
    });
    d.addEventListener("click", function (e) {
      if (dd.contains(e.target)) return;
      if (dd.classList.contains("open")) { dd.classList.remove("open"); sync(); }
    });
    sync();
  });
})();
