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
      '<p><span class="cn-long">This site uses no tracking cookies. If you dismiss this notice, that choice is stored in your browser (localStorage).</span><span class="cn-short">No tracking cookies. Dismissing is saved in your browser.</span> <a href="/privacy">Privacy<span class="cn-long">&nbsp;statement</span></a></p>' +
      '<button type="button">Dismiss</button>' +
    "</div>";

  var ro = null;
  // publish the bar's height as --cn-h so page padding and the hero scroll cues can clear it
  function measure() { document.documentElement.style.setProperty("--cn-h", bar.offsetHeight + "px"); }

  function dismiss() {
    try { localStorage.setItem(KEY, "1"); } catch (e) {}
    document.body.classList.remove("has-cookie-notice");
    document.documentElement.style.removeProperty("--cn-h");
    if (ro) ro.disconnect();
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
    measure();
    if (window.ResizeObserver) { ro = new ResizeObserver(measure); ro.observe(bar); }
    else window.addEventListener("resize", measure);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
