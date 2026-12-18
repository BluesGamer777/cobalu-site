/* Consult form (/consult): preselects the topic from ?topic=, counts message characters, checks fields, and sends the
   form with fetch so the page can show a success or error message in place. If this script does not run, the form
   still posts natively to /api/consult and the Worker redirects back to #sent or #failed, and the email address is
   always on the page. */
(function () {
  "use strict";
  var form = document.getElementById("consult-form");
  if (!form) return;
  var card = form.closest(".cx-card");
  var sent = document.getElementById("sent");
  var failed = document.getElementById("failed");
  var failedText = document.getElementById("failed-text");
  var btn = form.querySelector("button[type=submit]");
  var params = new URLSearchParams(location.search);

  // Preselect the topic from ?topic=
  var topic = params.get("topic");
  var sel = form.elements.topic;
  var alias = { consulting: "cybersecurity", "sovereign-ai": "ai", "private-ai": "ai", api: "other" }; // old topic names and links
  if (topic && alias[topic]) topic = alias[topic];
  if (topic && sel) {
    for (var i = 0; i < sel.options.length; i++) if (sel.options[i].value === topic) { sel.value = topic; break; }
  }

  // Native-post results (no-JS path) also arrive here when JS is on: show the message without relying on :target.
  if (params.get("sent") === "1" && location.hash === "#sent") { card.classList.add("is-sent"); sent.classList.add("show"); }

  var msg = form.elements.message, count = document.getElementById("message-count");
  function updateCount() { if (count && msg) count.textContent = msg.value.length + " / " + msg.maxLength; }
  if (msg) { msg.addEventListener("input", updateCount); updateCount(); }

  var MESSAGES = {
    required: "This is required.",
    invalid: "Please check this.",
    too_long: "This is too long."
  };
  function setError(name, code) {
    var el = form.elements[name];
    var out = document.getElementById(name + "-err");
    if (!el || !out) return;
    if (code) { el.setAttribute("aria-invalid", "true"); out.textContent = name === "email" && code === "invalid" ? "Please enter a valid email address." : (MESSAGES[code] || MESSAGES.invalid); }
    else { el.removeAttribute("aria-invalid"); out.textContent = ""; }
  }
  function clientCheck() {
    var errs = {};
    ["name", "email", "message"].forEach(function (n) { if (!form.elements[n].value.trim()) errs[n] = "required"; });
    var em = form.elements.email.value.trim();
    if (em && !/^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[A-Za-z]{2,}$/.test(em)) errs.email = "invalid";
    return errs;
  }
  function showErrors(errs) {
    ["name", "email", "company", "size", "topic", "message"].forEach(function (n) { setError(n, errs[n]); });
    var first = Object.keys(errs)[0];
    if (first && form.elements[first]) form.elements[first].focus();
  }
  function fail(text) {
    failedText.textContent = text;
    failed.classList.add("show");
    failed.focus();
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    failed.classList.remove("show");
    var errs = clientCheck();
    showErrors(errs);
    if (Object.keys(errs).length) return;

    var data = {};
    new FormData(form).forEach(function (v, k) { data[k] = typeof v === "string" ? v : ""; });
    btn.disabled = true;
    var label = btn.firstChild.nodeValue;
    btn.firstChild.nodeValue = "Sending… ";

    fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(data),
      credentials: "same-origin"
    }).then(function (r) {
      return r.json().catch(function () { return { ok: false, error: "unavailable" }; }).then(function (body) { return { status: r.status, body: body }; });
    }).then(function (res) {
      if (res.body && res.body.ok) {
        card.classList.add("is-sent");
        sent.classList.add("show");
        sent.focus();
        return;
      }
      var b = res.body || {};
      if (b.error === "invalid" && b.fields) { showErrors(b.fields); return; }
      if (b.error === "rate_limited") fail("Too many requests from your connection in the last hour. Please email us instead.");
      else fail("We couldn't send your request. Please email us instead, and we'll reply just as fast.");
    }).catch(function () {
      fail("We couldn't reach the server. Please email us instead, and we'll reply just as fast.");
    }).then(function () {
      btn.disabled = false;
      btn.firstChild.nodeValue = label;
    });
  });
})();
