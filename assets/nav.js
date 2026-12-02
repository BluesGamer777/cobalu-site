/* Cobalu sub-pages: sticky header state, mobile menu, back-to-top, scroll reveals. Same-origin, no dependencies. */
(function () {
  "use strict";
  var d = document, root = d.documentElement;
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var header = d.querySelector(".site-header");
  var btn = d.querySelector(".menu-btn");
  var nav = d.getElementById("site-nav");

  /* mobile menu */
  function setMenu(open) {
    if (!btn || !nav) return;
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    nav.classList.toggle("open", open);
    if (header) header.classList.toggle("menu-open", open);
  }
  if (btn && nav) {
    btn.addEventListener("click", function () { setMenu(btn.getAttribute("aria-expanded") !== "true"); });
    nav.addEventListener("click", function (e) { if (e.target.closest("a")) setMenu(false); });
    d.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("open")) { setMenu(false); btn.focus(); } });
    d.addEventListener("click", function (e) { if (nav.classList.contains("open") && !e.target.closest(".site-header")) setMenu(false); });
    window.addEventListener("resize", function () { if (window.innerWidth > 960) setMenu(false); });
  }

  /* back to top */
  var top = d.createElement("button");
  top.type = "button"; top.className = "to-top"; top.setAttribute("aria-label", "Back to top");
  top.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>';
  top.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); });
  d.body.appendChild(top);

  /* scroll state: header shadow, progress line, back-to-top visibility */
  var progress = d.querySelector(".sh-progress"), ticking = false;
  function onScroll() {
    ticking = false;
    var y = window.pageYOffset || root.scrollTop;
    if (header) header.classList.toggle("scrolled", y > 24);
    top.classList.toggle("show", y > 700);
    if (progress) {
      var max = root.scrollHeight - window.innerHeight;
      progress.style.transform = "scaleX(" + (max > 0 ? Math.min(1, y / max) : 0).toFixed(4) + ")";
    }
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* scroll reveals */
  if (reduce || !("IntersectionObserver" in window)) return;
  var targets = [];
  function add(el, i) { el.classList.add("reveal"); el.style.setProperty("--d", String(i || 0)); targets.push(el); }
  d.querySelectorAll(".sec > .eyebrow, .sec > .sec-title, .sec > .note, .sec > .code, .sec > .quote, .pn-card, .legal-card, .specs > *").forEach(function (el, i) {
    var sibs = el.parentNode.children, idx = Array.prototype.indexOf.call(sibs, el);
    add(el, el.parentNode.classList.contains("specs") || el.classList.contains("pn-card") ? idx : 0);
  });
  d.querySelectorAll(".sec > .body-grid").forEach(function (g) {
    var kids = g.children;
    if (kids.length > 1) Array.prototype.forEach.call(kids, function (k, i) { add(k, i % 6); });
    else add(g, 0);
  });
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      var el = e.target; io.unobserve(el);
      el.classList.add("in");
      setTimeout(function () { el.classList.remove("reveal", "in"); el.style.removeProperty("--d"); }, 1400);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  targets.forEach(function (el) { io.observe(el); });
})();
