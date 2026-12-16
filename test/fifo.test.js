const test = require("node:test");
const assert = require("node:assert/strict");
const { LIMITS, parseReferences, simulate, countFaults } = require("../fifo.js");

const TEXTBOOK = [7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2, 1, 2, 0, 1, 7, 0, 1];
const BELADY = [1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5];
const last = (steps) => steps[steps.length - 1];
const pages = (tiles) => tiles.map((t) => (t ? t.page : null));

test("textbook string with 3 frames gives 15 faults and 5 hits", () => {
  const end = last(simulate(TEXTBOOK, 3));
  assert.equal(end.faults, 15);
  assert.equal(end.hits, 5);
  assert.deepEqual(pages(end.frames), [7, 0, 1]);
});

test("Belady's anomaly: 9 faults with 3 frames, 10 with 4", () => {
  assert.equal(countFaults(BELADY, 3), 9);
  assert.equal(countFaults(BELADY, 4), 10);
});

test("a hit does not move a page in the queue", () => {
  const steps = simulate([1, 2, 3, 1, 4], 3);
  assert.equal(steps[4].isHit, true);
  assert.deepEqual(pages(steps[4].queue), [1, 2, 3]);
  assert.equal(last(steps).victim.page, 1);
  assert.deepEqual(pages(last(steps).queue), [2, 3, 4]);
});

test("empty frames fill first, in order, with no victim", () => {
  const steps = simulate([5, 6, 7], 4);
  assert.ok(steps.every((s) => s.victim === null));
  assert.deepEqual(pages(last(steps).frames), [5, 6, 7, null]);
});

test("a new page takes the victim's frame, so victims cycle through frames", () => {
  const steps = simulate([1, 2, 3, 4, 5, 6, 7], 3).filter((s) => s.victim);
  assert.deepEqual(steps.map((s) => s.slot), [0, 1, 2, 0]);
  assert.deepEqual(pages(steps[0].frames), [4, 2, 3]);
});

test("step 0 is the empty start and earlier steps are never changed", () => {
  const steps = simulate([1, 2], 2);
  assert.equal(steps.length, 3);
  assert.deepEqual(pages(steps[0].frames), [null, null]);
  assert.deepEqual(pages(steps[1].frames), [1, null]);
  assert.equal(steps[0].faults, 0);
});

test("a page that returns gets a new tile id", () => {
  const steps = simulate([1, 2, 1], 1);
  assert.notEqual(steps[1].frames[0].id, steps[3].frames[0].id);
});

test("parsing accepts spaces and commas", () => {
  assert.deepEqual(parseReferences(" 7, 0 1,,2 ").pages, [7, 0, 1, 2]);
});

test("parsing explains bad input", () => {
  assert.match(parseReferences("").error, /Enter/);
  assert.match(parseReferences("1 x 3").error, /"x"/);
  assert.match(parseReferences("1 -2").error, /"-2"/);
  assert.match(parseReferences("1 2.5").error, /"2\.5"/);
  assert.match(parseReferences("100").error, /"100"/);
  const tooMany = Array(LIMITS.maxReferences + 1).fill(1).join(" ");
  assert.match(parseReferences(tooMany).error, /at most/);
});

test("simulate rejects an invalid frame count", () => {
  assert.throws(() => simulate([1], 0), RangeError);
  assert.throws(() => simulate([1], LIMITS.maxFrames + 1), RangeError);
  assert.throws(() => simulate([1], 1.5), RangeError);
});
