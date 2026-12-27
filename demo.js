// The prompt form, the text the model writes, and the connection to the live model.
"use strict";

{
  const { RUN, SITE, Curve } = window;
  const $ = id => document.getElementById(id);
  const [form, prompt, length, go, status, passage, made, origin] = ["demo", "prompt", "length", "go", "status", "passage", "made", "origin"].map($);
  const api = SITE.api.replace(/\/+$/, "");
  const recorded = RUN.recorded;
  const pause = ms => new Promise(done => setTimeout(done, ms));
  const say = text => { status.textContent = text; };
  const tokensRead = step => {
    const tokens = step * RUN.tokensPerStep;
    return new Intl.NumberFormat("en-US", { notation: "compact", compactDisplay: "long", maximumSignificantDigits: tokens < 1e9 ? 3 : 2 }).format(tokens);
  };

  /* ---------- What is on screen ---------- */

  let texts = new Map(); // What each checkpoint wrote, by step.
  let shown = null;      // The checkpoint on screen.
  let follow = false;    // Move on to each new checkpoint, until the visitor picks one.

  // Keep the tallest height so far, so the page doesn't jump between checkpoints.
  const holdHeight = () => { passage.style.minHeight = `${passage.offsetHeight}px`; };

  function begin(steps, given, source) {
    texts = new Map(steps.map(step => [step, ""]));
    shown = null;
    $("given").textContent = given;
    made.textContent = "";
    $("stage").textContent = "Before training";
    origin.textContent = source;
    Curve.setPoints(steps);
  }
  function show(step) {
    shown = step;
    $("stage").textContent = `After ${tokensRead(step)} tokens`;
    made.textContent = texts.get(step);
    holdHeight();
    Curve.enable(step);
    return Curve.moveTo(step);
  }
  function write(step, text) {
    texts.set(step, texts.get(step) + text);
    if (step !== shown) return;
    made.append(text);
    holdHeight();
  }
  Curve.onPick = step => { follow = false; show(step); };
  addEventListener("resize", () => { passage.style.minHeight = ""; });

  /* ---------- Where completions come from ---------- */

  // Both sources give the same events: plan, then start, token..., end for each step.

  async function* fromTraining(maxTokens) {
    yield { type: "plan", steps: recorded.samples.map(sample => sample.step) };
    for (const { step, tokens } of recorded.samples) {
      yield { type: "start", step };
      for (const text of tokens.slice(0, maxTokens)) yield { type: "token", step, text };
      yield { type: "end", step, text: "" };
    }
  }

  async function* fromModel(body, signal) {
    const response = await fetch(`${api}/generate`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal,
    });
    if (!response.ok) throw Object.assign(new Error("refused"), { status: response.status });
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    let rest = "";
    for (let chunk; !(chunk = await reader.read()).done;) {
      const messages = (rest + chunk.value).split("\n\n");
      rest = messages.pop();
      for (const message of messages) if (message.startsWith("data: ")) yield JSON.parse(message.slice(6));
    }
  }

  // Events can arrive faster than anyone reads, so they wait here to be shown.
  function queue(source) {
    const items = [];
    let wake = () => {}, over = false, problem = null;
    (async () => {
      try { for await (const item of source) { items.push(item); wake(); } } catch (error) { problem = error; }
      over = true;
      wake();
    })();
    return async () => {
      while (!items.length) {
        if (problem) throw problem;
        if (over) return null;
        await new Promise(resolve => { wake = resolve; });
      }
      return items.shift();
    };
  }

  /* ---------- Running a prompt ---------- */

  let current = null; // The run in progress, if any.

  async function run(given, maxTokens) {
    const live = Boolean(api);
    const mine = current = new AbortController();
    const waking = setTimeout(() => say("Waking the model up. This can take half a minute."), 1500);
    const tooLong = () => mine.abort(new Error("timeout"));
    let patience = setTimeout(tooLong, 120000);
    const typing = Math.min(34, 2600 / maxTokens);          // Milliseconds per token.
    const reading = Math.min(2200, 700 + 28 * maxTokens);   // Time to read before moving on.
    go.textContent = "Stop";
    say(live ? "Sending your prompt." : "");

    try {
      const next = queue(live
        ? fromModel({ prompt: given, max_new_tokens: maxTokens, seed: Math.floor(Math.random() * 2 ** 31) }, mine.signal)
        : fromTraining(maxTokens));
      let finished = !live, written = 0;
      for (let event; (event = await next());) {
        if (mine !== current) return;
        clearTimeout(waking);
        clearTimeout(patience);
        patience = setTimeout(tooLong, 60000);
        const { type, step, text } = event;
        if (type === "queued") say("Another prompt is running. Yours is in the queue.");
        if (type === "plan") {
          begin(event.steps, given, live ? "Written just now." : "Recorded during training.");
          Curve.toStart();
          follow = true;
        }
        if (type === "start") {
          say("");
          if (follow && written && !Curve.calm) await pause(reading);
          if (mine !== current) return;
          if (follow) await show(step);
          else Curve.enable(step);
          passage.classList.toggle("writing", shown === step);
          written++;
        }
        if (type === "token") {
          write(step, text);
          if (follow && !Curve.calm) await pause(typing);
        }
        if (type === "end") {
          write(step, text);
          passage.classList.remove("writing");
        }
        if (type === "done") finished = true;
      }
      if (!finished) throw new Error("cut off");
      say(live ? "Pick a point on the curve to go back, or generate again for a different version."
        : "Pick a point on the curve to go back. Your own prompts work once the live model is connected.");
    } catch (error) {
      if (mine !== current) return;
      say(error.status === 503 ? "Too many prompts are waiting. Try again in a minute."
        : error.status === 422 ? "That prompt is too long. Keep it under 400 characters."
        : "The model didn't answer. Check your connection, then press Generate to try again.");
    } finally {
      clearTimeout(waking);
      clearTimeout(patience);
      if (mine === current) rest();
    }
  }

  function rest() {
    current = null;
    go.textContent = "Generate";
    passage.classList.remove("writing");
  }
  function stop() {
    current.abort();
    rest();
    say("Stopped.");
  }

  form.addEventListener("submit", event => {
    event.preventDefault();
    if (current) return stop();
    const given = prompt.value.trimEnd();
    if (!given.trim()) {
      prompt.focus();
      return say("Write the start of a sentence first.");
    }
    if (!api && given !== recorded.prompt) {
      return say(`The live model isn't connected yet. Only “${recorded.prompt}” can play for now.`);
    }
    // On a small screen the curve can be out of view, so bring it up.
    if (innerHeight < $("curve").getBoundingClientRect().bottom + 120) {
      $("curve").scrollIntoView({ behavior: Curve.calm ? "auto" : "smooth", block: "start" });
    }
    run(given, Number(length.value));
  });

  prompt.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (current) stop();
      form.requestSubmit();
    }
  });
  for (const type of ["focus", "input"]) prompt.addEventListener(type, () => { if (!current) say(""); });
  // Browsers without field-sizing need help to grow the box with the prompt.
  if (!CSS.supports("field-sizing", "content")) {
    const fit = () => { prompt.style.height = "auto"; prompt.style.height = `${prompt.scrollHeight + 1}px`; };
    prompt.addEventListener("input", fit);
    fit();
  }
  length.addEventListener("input", () => { $("length-value").textContent = length.value; });

  // The server sleeps when nobody is around. Start waking it as soon as someone shows interest.
  if (api) form.addEventListener("focusin", () => { fetch(`${api}/`).catch(() => {}); }, { once: true });

  /* ---------- What the page shows first ---------- */

  begin(recorded.samples.map(sample => sample.step), recorded.prompt, "Recorded during training.");
  for (const { step, tokens } of recorded.samples) {
    write(step, tokens.join(""));
    Curve.enable(step);
  }
  show(RUN.lastStep);
  $("length-value").textContent = length.value;
}
