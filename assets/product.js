/* Cobalu product pages: scroll reveals for the sections below the hero. Same-origin, no dependencies.
   Without JavaScript, or with reduced motion, everything is simply visible. */
(function () {
  "use strict";
  var d = document;
  if (!("IntersectionObserver" in window) || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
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
