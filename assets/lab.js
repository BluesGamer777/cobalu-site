/* /lab preview pages: mark the concept in use in the switcher. */
(function () {
  "use strict";
  var c = new URLSearchParams(location.search).get("c") || "resolve";
  document.querySelectorAll("[data-concept-link]").forEach(function (a) {
    if (a.getAttribute("data-concept-link") === c) a.setAttribute("aria-current", "true");
  });
})();
