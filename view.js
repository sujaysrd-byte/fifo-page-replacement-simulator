/* Draws a snapshot. Everything on screen is derived from the arguments, so any
 * step can be drawn at any time, in any order, and interrupted safely.
 */
(function (root) {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const AGE_COLOURS = [[31, 95, 232], [134, 72, 208], [214, 64, 44]]; // newest, middle, oldest
  const GLIDE = "cubic-bezier(.22,1,.36,1)";
  const LEAVE = "cubic-bezier(.5,0,.75,.3)";
  const MAX_FLIGHT = 420;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

  const frameTiles = new Map();
  const queueTiles = new Map();
  let cellsByStep = [];

  const make = (tag, className, text) => {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  };
  const at = (position) => `translate(${position * 100}%, 0px)`;

  function ageColour(placesFromNewest, frameCount) {
    const age = frameCount === 1 ? 1 : placesFromNewest / (frameCount - 1);
    const from = age < 0.5 ? 0 : 1;
    const mix = age * 2 - from;
    const rgb = AGE_COLOURS[from].map((c, i) => Math.round(c + (AGE_COLOURS[from + 1][i] - c) * mix));
    return `rgb(${rgb.join(" ")})`;
  }

  function createTile(layer, page) {
    const el = make("div", "tile");
    el.append(make("div", "bead", page));
    layer.append(el);
    return el;
  }

  function play(el, keyframes, duration, easing) {
    return el.animate(keyframes, { duration: reducedMotion.matches ? 1 : duration, easing });
  }

  function remove(el, position, exit, ms) {
    el.classList.add("leaving");
    el.style.opacity = 0; // stays hidden once the animation ends
    const animation = play(el, [{ transform: at(position), opacity: 1 }, { transform: exit, opacity: 0 }], ms * 0.5, LEAVE);
    animation.onfinish = animation.oncancel = () => el.remove();
  }

  /* Add, move and remove tiles so the layer matches `wanted`. */
  function syncTiles(layer, known, wanted, motion) {
    const wantedIds = new Set(wanted.map((tile) => tile.id));
    known.forEach((entry, id) => {
      if (wantedIds.has(id)) return;
      known.delete(id);
      remove(entry.el, entry.position, motion.exit(entry.position), motion.ms);
    });
    wanted.forEach((tile) => {
      const isNew = !known.has(tile.id);
      const el = isNew ? createTile(layer, tile.page) : known.get(tile.id).el;
      known.set(tile.id, { el, position: tile.position });
      el.style.transform = at(tile.position);
      el.firstChild.style.backgroundColor = tile.colour;
      el.classList.toggle("next-out", tile.isNextOut);
      if (!isNew) return;
      play(el, [
        { transform: motion.enter(tile.position), opacity: 0 },
        { opacity: 1, offset: 0.3 },
        { transform: at(tile.position), opacity: 1 },
      ], motion.ms * 0.9, GLIDE);
    });
  }

  function flightFromLens(slot) {
    const lens = $("lens").getBoundingClientRect();
    const well = $("wells").children[slot].getBoundingClientRect();
    const dx = lens.left + lens.width / 2 - (well.left + well.width / 2);
    const dy = Math.max(-MAX_FLIGHT, lens.top + lens.height / 2 - (well.top + well.height / 2));
    return `translate(calc(${slot * 100}% + ${dx}px), ${dy}px) scale(.4)`;
  }

  /* move: "forward" flies pages in from the lens, "back" reverses the queue,
   * "jump" settles everything in place. */
  function drawTiles({ frames, queue }, move, ms) {
    const frameCount = frames.length;
    const isFull = queue.length === frameCount;
    const isForward = move === "forward";
    const isBack = move === "back";
    const look = (tile, i) => ({
      id: tile.id,
      page: tile.page,
      colour: ageColour(queue.length - 1 - i, frameCount),
      isNextOut: isFull && i === 0,
    });
    syncTiles($("frame-tiles"), frameTiles, queue.map((tile, i) => ({ ...look(tile, i), position: tile.slot })), {
      ms,
      enter: (slot) => (isForward ? flightFromLens(slot) : `${at(slot)} scale(.7)`),
      exit: (slot) => (isForward ? `translate(${slot * 100}%, 70px) scale(.8)` : `${at(slot)} scale(.7)`),
    });
    syncTiles($("queue-tiles"), queueTiles, queue.map((tile, i) => ({ ...look(tile, i), position: i })), {
      ms,
      enter: () => (isBack ? at(-1) : at(frameCount)),
      exit: () => (isBack ? at(frameCount) : at(-1)),
    });
  }

  function pulse(tileId, ms) {
    if (reducedMotion.matches) return;
    [frameTiles, queueTiles].forEach((known) => {
      const entry = known.get(tileId);
      if (!entry) return;
      const bead = entry.el.firstChild;
      const ring = make("i", "ring");
      bead.append(ring);
      const grow = play(ring, [{ transform: "scale(1)", opacity: 1 }, { transform: "scale(1.2)", opacity: 0 }], ms, GLIDE);
      grow.onfinish = grow.oncancel = () => ring.remove();
      play(bead, [{ transform: "scale(1)" }, { transform: "scale(1.05)", offset: 0.3 }, { transform: "scale(1)" }], ms * 0.8, "ease-out");
    });
  }

  function scrollToCentre(box, el) {
    const left = el ? el.offsetLeft + el.offsetWidth / 2 - box.clientWidth / 2 : 0;
    box.scrollTo({ left, behavior: reducedMotion.matches ? "auto" : "smooth" });
  }

  function drawPointer(index) {
    const refs = [...$("strip-track").querySelectorAll(".ref")];
    refs.forEach((ref, i) => {
      ref.classList.toggle("past", i < index - 1);
      ref.classList.toggle("now", i === index - 1);
      if (i === index - 1) ref.setAttribute("aria-current", "step");
      else ref.removeAttribute("aria-current");
    });
    const current = refs[index - 1];
    $("lens").classList.toggle("shown", Boolean(current));
    $("lens").style.transform = `translateX(calc(var(--ref) * ${Math.max(0, index - 1)}))`;
    scrollToCentre($("strip-scroll"), current);
  }

  function drawScore({ hits, faults, index }) {
    $("faults").textContent = faults;
    $("hits").textContent = hits;
    $("rate").textContent = index ? `${Math.round((faults / index) * 100)}%` : "0%";
  }

  function drawTrace(index) {
    cellsByStep.forEach((cells, step) => {
      cells.forEach((cell) => cell.classList.toggle("shown", step < index));
    });
    scrollToCentre($("trace-scroll"), index ? cellsByStep[index - 1][0] : null);
  }

  function say(kind, verdict, caption) {
    $("verdict").dataset.kind = kind;
    $("verdict").textContent = verdict;
    $("caption").textContent = caption;
  }

  function buildStrip(references, onPick) {
    const track = $("strip-track");
    track.querySelectorAll(".ref").forEach((ref) => ref.remove());
    track.style.setProperty("--count", references.length);
    references.forEach((page, i) => {
      const ref = make("button", "ref");
      ref.type = "button";
      ref.append(make("span", "", page));
      ref.setAttribute("aria-label", `Go to request ${i + 1}, page ${page}`);
      ref.addEventListener("click", () => onPick(i + 1));
      track.insertBefore(ref, $("lens"));
    });
  }

  function traceRow(heading, cells, className) {
    const tr = make("tr", className);
    const th = make("th", "", heading);
    th.scope = "row";
    tr.append(th, ...cells);
    return tr;
  }

  function traceCell(text, className) {
    const td = make("td");
    td.append(make("span", className, text));
    return td;
  }

  function frameCell(step, slot) {
    const tile = step.frames[slot];
    if (!tile) return traceCell("", "blank");
    if (step.slot !== slot) return traceCell(tile.page);
    return traceCell(tile.page, step.isHit ? "hit" : "loaded");
  }

  function buildTrace(steps) {
    const requests = steps.slice(1);
    const rows = [
      traceRow("Request", requests.map((s) => traceCell(s.page, "request")), "requests"),
      ...steps[0].frames.map((_, slot) => traceRow(`Frame ${slot}`, requests.map((s) => frameCell(s, slot)))),
      traceRow("Result", requests.map((s) => traceCell(s.isHit ? "Hit" : "Fault", s.isHit ? "is-hit" : "is-fault")), "results"),
    ];
    $("trace").replaceChildren(...rows);
    cellsByStep = requests.map((_, i) => rows.slice(1).map((tr) => tr.children[i + 1]));
  }

  function buildBars(totals, selected, referenceCount, onPick) {
    $("bars").replaceChildren(...totals.map((total, i) => {
      const isSelected = i + 1 === selected;
      const bar = make("button", isSelected ? "bar selected" : "bar");
      bar.type = "button";
      bar.setAttribute("aria-label", `${i + 1} ${i ? "frames" : "frame"}: ${total} faults`);
      bar.setAttribute("aria-pressed", isSelected);
      const fill = make("span", "fill");
      fill.style.setProperty("--share", total / referenceCount);
      fill.append(make("b", "", total));
      bar.append(fill, make("span", "frames", i + 1));
      bar.addEventListener("click", () => onPick(i + 1));
      return bar;
    }));
    const rise = totals.findIndex((total, i) => i > 0 && total > totals[i - 1]);
    $("anomaly").textContent = rise === -1 ? "" :
      `Belady’s anomaly: ${rise + 1} frames cause more faults (${totals[rise]}) than ${rise} (${totals[rise - 1]}).`;
  }

  function buildWells(frameCount) {
    document.documentElement.style.setProperty("--frames", frameCount);
    $("wells").replaceChildren(...Array.from({ length: frameCount }, (_, i) => {
      const well = make("div", "well");
      const label = make("span");
      label.append(make("b", "", "Frame "), String(i)); // narrow wells hide the word
      well.append(label);
      return well;
    }));
    frameTiles.clear();
    queueTiles.clear();
    $("frame-tiles").replaceChildren();
    $("queue-tiles").replaceChildren();
  }

  /* Row labels need a solid background only while numbers slide under them. */
  new ResizeObserver(() => {
    const box = $("trace-scroll");
    box.classList.toggle("scrolls", box.scrollWidth > box.clientWidth);
  }).observe($("trace"));

  root.View = {
    $, buildStrip, buildTrace, buildBars, buildWells,
    drawTiles, drawPointer, drawScore, drawTrace, pulse, say,
  };
})(window);
