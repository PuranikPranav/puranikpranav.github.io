"use strict";

if (window.SITE?.sampleApi && !document.documentElement.classList.contains("embed")) {
  const byId = id => document.getElementById(id);
  const message = byId("message");
  const submit = byId("classify");
  const result = byId("verdict");
  const confirm = byId("fictional");
  const prize = "Congratulations! You won a $1,000 gift card. Claim your prize now before the offer expires!";
  const meeting = "Hi Sam, can we move our meeting to Thursday at 2? I'll bring the updated draft. Thanks!";
  let pending;

  // A guard against accidentally pasting contact information, not a PII detector.
  const hasContact = () => /@|(?:\d[ .()+-]*){7}/.test(message.value);
  const custom = () => !!message.value.trim() && ![prize, meeting].includes(message.value);
  function ready() {
    return message.value.trim() && !hasContact() && (!custom() || confirm.checked);
  }

  function reset() {
    pending?.abort();
    pending = null;
    result.replaceChildren();
    confirm.checked = false;
    byId("sample-confirm").hidden = !custom() || hasContact();
    if (hasContact()) result.textContent = "Remove email addresses, phone numbers and long numbers before trying this sample.";
    submit.disabled = !ready();
    submit.textContent = "Classify";
  }

  function fill(text) {
    message.value = text;
    reset();
    message.focus();
  }

  byId("prize").onclick = () => fill(prize);
  byId("meeting").onclick = () => fill(meeting);
  confirm.onchange = () => {
    if (!confirm.checked) reset();
    else submit.disabled = !ready() || !!pending;
  };
  byId("clear-message").onclick = () => fill("");
  message.oninput = reset;

  byId("spam-form").onsubmit = async event => {
    event.preventDefault();
    if (pending || !ready()) return;
    const request = pending = new AbortController();
    const timeout = setTimeout(() => request.abort(), 90000);
    submit.disabled = true;
    submit.textContent = "Checking…";
    result.textContent = "Running GPT-2. The first request may take a moment.";
    try {
      const response = await fetch(window.SITE?.sampleApi + "/classify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: message.value }), signal: request.signal,
        cache: "no-store", credentials: "omit", redirect: "error"
      });
      if (!response.ok) throw new Error();
      const {label, spam_probability: p, truncated} = await response.json();
      if (pending !== request) return;
      if (!Number.isFinite(p) || p < 0 || p > 1 || !["ham", "spam"].includes(label)
          || typeof truncated !== "boolean") throw new Error();
      const verdict = document.createElement("strong");
      verdict.textContent = label === "spam" ? "Spam" : "Not spam";
      const score = p > 0.999 ? ">99.9%" : p < 0.001 ? "<0.1%" : (p * 100).toFixed(1) + "%";
      result.replaceChildren(verdict, "Spam score " + score);
      if (truncated) {
        const note = document.createElement("p");
        note.className = "fine";
        note.textContent = "The sample was longer than 128 tokens. The model scored only the beginning.";
        result.append(note);
      }
    } catch {
      if (pending === request) result.textContent = "The model couldn’t check this message. Please try again.";
    } finally {
      clearTimeout(timeout);
      if (pending === request) {
        pending = null;
        submit.disabled = !ready();
        submit.textContent = "Classify";
      }
    }
  };
  reset();
  byId("spam").hidden = false;
  byId("spam-link").hidden = false;
}
