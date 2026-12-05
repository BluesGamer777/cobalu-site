/* Cobalu home and product pages: scroll reveals for the sections below the hero. Same-origin, no dependencies.
   Without JavaScript, or with reduced motion, everything is simply visible. */
(function () {
  "use strict";
  var d = document;
  var calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  // reduced motion: hold the how-it-works diagrams on their first frame
  if (calm) d.querySelectorAll(".pp-diagram svg").forEach(function (s) { if (s.pauseAnimations) s.pauseAnimations(); });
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
