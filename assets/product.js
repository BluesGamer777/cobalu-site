/* Cobalu home and product pages: scroll reveals for the sections below the hero. Same-origin, no dependencies.
   Without JavaScript, or with reduced motion, everything is simply visible. */
(function () {
  "use strict";
  var d = document;
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // reduced motion: freeze the how-it-works diagrams on a late, populated frame (85% through the longest loop),
  // not frame 0, where elements that fade in would still be invisible
  if (calm) d.querySelectorAll(".pp-diagram svg").forEach(function (s) {
    if (!s.pauseAnimations) return;
    var longest = 0;
    s.querySelectorAll("animate,animateMotion,animateTransform").forEach(function (a) {
      var m = /^\s*([\d.]+)\s*(ms|s)?\s*$/.exec(a.getAttribute("dur") || "");
      if (m) longest = Math.max(longest, parseFloat(m[1]) * (m[2] === "ms" ? 0.001 : 1));
    });
    s.pauseAnimations();
    if (longest && s.setCurrentTime) s.setCurrentTime(longest * 0.85);
  });
  if (!("IntersectionObserver" in window) || calm) return;
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.add("in");
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  function arm() {
    d.querySelectorAll("[data-reveal]:not([data-armed])").forEach(function (el, i) {
      el.setAttribute("data-armed", "1");
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      el.style.setProperty("--d", String(i % 4));
      el.classList.add("rv");
      io.observe(el);
    });
  }
  arm();
  setTimeout(arm, 400);
})();
