/* Cobalu cookie notice: no tracking cookies. Dismissing stores that choice in localStorage. */
(function () {
  "use strict";
  var KEY = "cobalu-notice-dismissed";
  try { if (window.localStorage && localStorage.getItem(KEY) === "1") return; } catch (e) { /* private mode: still show the notice */ }

  var bar = document.createElement("div");
  bar.className = "cookie-notice";
  bar.setAttribute("role", "region");
  bar.setAttribute("aria-label", "Cookie notice");
  bar.innerHTML =
    '<div class="cookie-notice-inner">' +
      '<p>This site uses no tracking cookies. If you dismiss this notice, that choice is stored in your browser (localStorage). <a href="privacy.html">Privacy statement</a></p>' +
      '<button type="button">Dismiss</button>' +
    "</div>";

  function dismiss() {
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    document.body.classList.remove("has-cookie-notice");
    bar.remove();
  }

  bar.querySelector("button").addEventListener("click", dismiss);
  document.addEventListener("keydown", function onKey(e) {
    if (e.key !== "Escape") return;
    dismiss();
    document.removeEventListener("keydown", onKey);
  });

  function mount() {
    document.body.classList.add("has-cookie-notice");
    document.body.appendChild(bar);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
