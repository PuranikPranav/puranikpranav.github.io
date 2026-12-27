// Draws the validation loss from run.js, with a point to pick for every checkpoint.
// demo.js uses: Curve.setPoints(steps), Curve.enable(step), Curve.moveTo(step), Curve.toStart(), Curve.onPick.
"use strict";

window.Curve = (() => {
  const { RUN } = window;
  const box = document.getElementById("curve");
  const svg = box.querySelector("svg");
  const choices = box.querySelector("fieldset");
  const calm = matchMedia("(prefers-reduced-motion: reduce)");

  // [step, loss] for every evaluation of the run.
  const evals = RUN.loss.map((loss, i) => [i < RUN.loss.length - 1 ? i * RUN.every : RUN.lastStep, loss]);
  const [first, last] = [evals[0][1], evals.at(-1)[1]];

  // The loss axis is linear. The token axis is a square root, so that the fast
  // early stretch has room. Both run from 0 at the start to 1 at the final step.
  const across = step => Math.sqrt(step / RUN.lastStep);
  const px = evals.map(([step]) => across(step));
  const py = evals.map(([, loss]) => (first - loss) / (first - last));

  // A smooth curve through the points that never overshoots them (monotone cubic).
  const slopes = px.slice(1).map((x, i) => (py[i + 1] - py[i]) / (x - px[i]));
  const tangents = px.map((_, i) => {
    const [a, b] = [slopes[i - 1] ?? slopes[i], slopes[i] ?? slopes[i - 1]];
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  function down(t) {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    const i = px.findIndex(x => x > t) - 1;
    const h = px[i + 1] - px[i], u = (t - px[i]) / h;
    return py[i] * (1 + 2 * u) * (1 - u) ** 2 + tangents[i] * h * u * (1 - u) ** 2
      + py[i + 1] * u * u * (3 - 2 * u) + tangents[i + 1] * h * u * u * (u - 1);
  }

  svg.innerHTML = `<path class="line"/><path class="read"/><text class="start" x="18" y="19">Loss ${first.toFixed(2)} before training</text><circle class="dot" r="8"/><text class="now"></text>`;
  const [line, read, start, dot, now] = svg.children;

  const LEFT = 8, RIGHT = 24, TOP = 14, FLOOR = 46; // Room around the plot, in pixels.
  let at = 1, width = 0, height = 0, trip = 0;
  const X = t => LEFT + t * width;
  const Y = t => TOP + down(t) * height;
  const path = to => Array.from({ length: 161 }, (_, i) => `${i ? "L" : "M"}${X(to * i / 160).toFixed(1)} ${Y(to * i / 160).toFixed(1)}`).join("");

  function draw() {
    width = box.clientWidth - LEFT - RIGHT;
    height = box.clientHeight - TOP - FLOOR;
    svg.setAttribute("viewBox", `0 0 ${box.clientWidth} ${box.clientHeight}`);
    line.setAttribute("d", path(1));
    for (const label of choices.querySelectorAll("label")) {
      const t = across(Number(label.firstElementChild.value));
      label.style.left = `${X(t)}px`;
      label.style.top = `${Y(t)}px`;
    }
    place(at);
  }

  function place(t) {
    at = t;
    read.setAttribute("d", path(t));
    dot.setAttribute("cx", X(t));
    dot.setAttribute("cy", Y(t));
    const right = t > .85; // Keep the label inside the plot at the far end.
    now.textContent = t < .06 ? "" : `Loss ${(first - down(t) * (first - last)).toFixed(2)}`;
    now.setAttribute("text-anchor", right ? "end" : "start");
    now.setAttribute("x", X(t) + (right ? 8 : 14));
    now.setAttribute("y", Y(t) - 14);
  }

  const billions = step => `${Number((step * RUN.tokensPerStep / 1e9).toFixed(1))}B`;

  /** Show these checkpoints. Each stays unavailable until enable(step). */
  function setPoints(steps) {
    choices.querySelectorAll("label").forEach(label => label.remove());
    for (const step of steps) {
      const label = document.createElement("label");
      const input = document.createElement("input");
      Object.assign(input, { type: "radio", name: "checkpoint", value: step, disabled: true });
      input.setAttribute("aria-label", `${billions(step)} tokens`);
      label.append(input, billions(step));
      choices.append(label);
    }
    draw();
  }
  const input = step => choices.querySelector(`input[value="${Number(step)}"]`);
  const enable = step => { input(step).disabled = false; };

  /** Slide the dot to a checkpoint. */
  function moveTo(step) {
    input(step).checked = true;
    const id = ++trip, from = at, to = across(step), time = 350 + 500 * Math.abs(to - from);
    if (calm.matches) { place(to); return Promise.resolve(); }
    return new Promise(done => {
      const began = performance.now();
      requestAnimationFrame(function frame(clock) {
        if (id !== trip) return done();
        const u = Math.min(1, Math.max(0, (clock - began) / time));
        place(from + (to - from) * (1 - (1 - u) ** 3));
        u < 1 ? requestAnimationFrame(frame) : done();
      });
    });
  }
  function toStart() { trip++; place(0); }

  const api = { setPoints, enable, moveTo, toStart, onPick: () => {}, get calm() { return calm.matches; } };
  choices.addEventListener("change", event => api.onPick(Number(event.target.value)));
  const resized = new ResizeObserver(draw);
  resized.observe(box);
  return api;
})();
