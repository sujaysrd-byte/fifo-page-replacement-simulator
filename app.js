/* Playback. Holds the state and decides what View draws and when. */
(function () {
  "use strict";

  const { LIMITS, parseReferences, simulate, countFaults } = window.Fifo;
  const { $, ...view } = window.View;

  const EXAMPLES = [
    { name: "Textbook", text: "7 0 1 2 0 3 0 4 2 3 0 3 2 1 2 0 1 7 0 1", frames: 3 },
    { name: "Belady’s anomaly", text: "1 2 3 4 1 2 5 1 2 3 4 5", frames: 3 },
    { name: "Mostly hits", text: "1 2 3 1 2 3 2 1 4 2 3 4 2 3", frames: 3 },
    { name: "Every request faults", text: "1 2 3 4 1 2 3 4 1 2 3 4", frames: 3 },
  ];
  // Milliseconds at 1x: find the page, let the old one leave, load the new one, rest.
  const TIMING = { look: 520, evict: 460, load: 720, rest: 420 };

  let state = { references: [], frameCount: 3, steps: [], index: 0, isPlaying: false, speed: 1 };
  let timers = [];

  const update = (changes) => { state = { ...state, ...changes }; };
  const scaled = (ms) => ms / state.speed;
  const lastIndex = () => state.references.length;

  function later(ms, action) {
    timers = [...timers, setTimeout(action, scaled(ms))];
  }

  function cancelTimers() {
    timers.forEach(clearTimeout);
    timers = [];
  }

  function describe(step) {
    if (step.index === 0) return ["idle", "Ready", "Press Play, or step through one request at a time."];
    if (step.isHit) {
      return ["hit", "Hit", `Page ${step.page} is already in frame ${step.slot}. The queue order stays the same.`];
    }
    if (step.victim) {
      return ["fault", "Page fault", `Page ${step.page} isn’t in memory. Page ${step.victim.page} arrived first, so it leaves and page ${step.page} takes frame ${step.slot}.`];
    }
    return ["fault", "Page fault", `Page ${step.page} isn’t in memory. Frame ${step.slot} is empty, so it loads there.`];
  }

  function drawControls() {
    const { index, isPlaying } = state;
    $("scrub").value = index;
    $("scrub").style.setProperty("--done", index / lastIndex());
    $("scrub").setAttribute("aria-valuetext", `Request ${index} of ${lastIndex()}`);
    $("position").textContent = `${index} of ${lastIndex()}`;
    $("back").disabled = index === 0;
    $("restart").disabled = index === 0;
    $("next").disabled = index === lastIndex();
    $("play").classList.toggle("playing", isPlaying);
    $("play").setAttribute("aria-label", isPlaying ? "Pause" : "Play");
  }

  /* Draw the memory, score and history of one step in full. */
  function drawStep(step, move) {
    view.drawTiles(step, move, scaled(TIMING.load));
    view.drawScore(step);
    view.drawTrace(step.index);
  }

  function finishStep() {
    if (!state.isPlaying) return;
    if (state.index === lastIndex()) {
      update({ isPlaying: false });
      drawControls();
      return;
    }
    later(TIMING.rest, advance);
  }

  function showResult(step) {
    drawStep(step, "forward");
    view.say(...describe(step));
    if (step.isHit) {
      view.pulse(step.queue.find((tile) => tile.page === step.page).id, scaled(TIMING.load));
    }
    later(TIMING.load, finishStep);
  }

  function showEviction(step) {
    const previous = state.steps[step.index - 1];
    view.say(...describe(step));
    view.drawTiles({
      frames: previous.frames.map((tile) => (tile === step.victim ? null : tile)),
      queue: previous.queue.slice(1),
    }, "forward", scaled(TIMING.load));
    later(TIMING.evict, () => showResult(step));
  }

  /* One request forward, played as look, evict, load. */
  function advance() {
    if (state.index >= lastIndex()) return;
    cancelTimers();
    drawStep(state.steps[state.index], "jump"); // completes a step that was interrupted
    update({ index: state.index + 1 });
    const step = state.steps[state.index];
    drawControls();
    view.drawPointer(state.index);
    view.say("look", "Checking", `Is page ${step.page} in memory?`);
    later(TIMING.look, () => (step.victim ? showEviction(step) : showResult(step)));
  }

  function jumpTo(index) {
    const target = Math.min(lastIndex(), Math.max(0, index));
    const move = target === state.index - 1 ? "back" : "jump";
    cancelTimers();
    update({ index: target, isPlaying: false });
    const step = state.steps[target];
    view.drawPointer(target);
    drawStep(step, move);
    view.say(...describe(step));
    drawControls();
  }

  function stepForward() {
    update({ isPlaying: false });
    advance();
    drawControls();
  }

  function togglePlay() {
    if (state.isPlaying) {
      update({ isPlaying: false }); // the current request finishes, then playback stops
      drawControls();
      return;
    }
    if (state.index === lastIndex()) jumpTo(0);
    update({ isPlaying: true });
    advance();
  }

  function showError(message) {
    $("error").textContent = message;
    $("refs").setAttribute("aria-invalid", Boolean(message));
  }

  function load(references, frameCount) {
    update({ references, frameCount, steps: simulate(references, frameCount), index: 0 });
    const totals = Array.from({ length: LIMITS.maxFrames }, (_, i) => countFaults(references, i + 1));
    view.buildWells(frameCount);
    view.buildStrip(references, jumpTo);
    view.buildTrace(state.steps);
    view.buildBars(totals, frameCount, references.length, setFrames);
    $("refs").value = references.join(" ");
    $("scrub").max = references.length;
    $("frame-count").textContent = frameCount;
    $("fewer").disabled = frameCount === LIMITS.minFrames;
    $("more").disabled = frameCount === LIMITS.maxFrames;
    showError("");
    jumpTo(0);
  }

  function setFrames(frameCount) {
    const hadBarFocus = $("bars").contains(document.activeElement);
    load(state.references, frameCount);
    if (hadBarFocus) $("bars").children[frameCount - 1].focus();
  }

  function loadExample(example) {
    load(parseReferences(example.text).pages, example.frames);
  }

  function submitReferences(event) {
    event.preventDefault();
    const { pages, error } = parseReferences($("refs").value);
    if (error) {
      showError(error);
      return;
    }
    const match = EXAMPLES.findIndex(({ text }) => text === pages.join(" "));
    $("example").value = match === -1 ? "own" : match;
    load(pages, state.frameCount);
  }

  function setSpeed(speed) {
    update({ speed });
    document.documentElement.style.setProperty("--ms", `${TIMING.load / speed}ms`);
  }

  function onKey(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.target.closest("input, select")) return;
    const isOnButton = Boolean(event.target.closest("button"));
    const actions = {
      ArrowRight: stepForward,
      ArrowLeft: () => jumpTo(state.index - 1),
      r: () => jumpTo(0),
      " ": isOnButton ? null : togglePlay, // Space presses a focused button instead
    };
    const action = actions[event.key.length === 1 ? event.key.toLowerCase() : event.key];
    if (!action) return;
    event.preventDefault();
    action();
  }

  const ownOption = new Option("Your own", "own");
  ownOption.hidden = true;
  $("example").append(...EXAMPLES.map(({ name }, i) => new Option(name, i)), ownOption);
  $("example").addEventListener("change", (event) => loadExample(EXAMPLES[event.target.value]));
  $("form").addEventListener("submit", submitReferences);
  $("fewer").addEventListener("click", () => setFrames(state.frameCount - 1));
  $("more").addEventListener("click", () => setFrames(state.frameCount + 1));
  $("restart").addEventListener("click", () => jumpTo(0));
  $("back").addEventListener("click", () => jumpTo(state.index - 1));
  $("next").addEventListener("click", stepForward);
  $("play").addEventListener("click", togglePlay);
  $("scrub").addEventListener("input", (event) => jumpTo(Number(event.target.value)));
  $("speed").addEventListener("change", (event) => setSpeed(Number(event.target.value)));
  document.addEventListener("keydown", onKey);

  setSpeed(1);
  $("speed").value = "1";
  $("example").value = "0";
  loadExample(EXAMPLES[0]);
})();
