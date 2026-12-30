"use strict";

if (window.SITE?.spamApi && !document.documentElement.classList.contains("embed")) {
  const byId = id => document.getElementById(id);
  const message = byId("message");
  const submit = byId("classify");
  const result = byId("verdict");
  let pending;

  function reset() {
    pending?.abort();
    pending = null;
    result.replaceChildren();
    submit.disabled = !message.value.trim();
    submit.textContent = "Classify";
  }

  function fill(text) {
    message.value = text;
    reset();
    message.focus();
  }

  byId("prize").onclick = () => fill("Congratulations! You won a $1,000 gift card. Claim your prize now before the offer expires!");
  byId("meeting").onclick = () => fill("Hi Sam, can we move our meeting to Thursday at 2? I'll bring the updated draft. Thanks!");
  byId("clear-message").onclick = () => fill("");
  message.oninput = reset;

  byId("spam-form").onsubmit = async event => {
    event.preventDefault();
    if (pending || !message.value.trim()) return;
    const request = pending = new AbortController();
    const timeout = setTimeout(() => request.abort(), 90000);
    submit.disabled = true;
    submit.textContent = "Checking…";
    result.textContent = "Running GPT-2. The first request may take a moment.";
    try {
      const response = await fetch(window.SITE?.spamApi + "/classify", {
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
        note.textContent = "Your message was longer than 128 tokens. The model scored only the beginning.";
        result.append(note);
      }
    } catch {
      if (pending === request) result.textContent = "The model couldn’t check this message. Please try again.";
    } finally {
      clearTimeout(timeout);
      if (pending === request) {
        pending = null;
        submit.disabled = false;
        submit.textContent = "Classify";
      }
    }
  };
  reset();
  byId("spam").hidden = false;
  byId("spam-link").hidden = false;
}
