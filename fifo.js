/* FIFO page replacement: a pure function that turns (references, frameCount)
 * into an ordered list of snapshots. The UI only plays these back.
 *
 * Step 0 is the empty start; step n is the state after the nth reference.
 * A "tile" is one load of a page: { id, page, slot }. A page that is evicted
 * and loaded again gets a new tile.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Fifo = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const LIMITS = Object.freeze({ minFrames: 1, maxFrames: 7, maxReferences: 40, maxPage: 99 });

  function parseReferences(text) {
    const parts = String(text).split(/[\s,]+/).filter(Boolean);
    if (parts.length === 0) return { error: "Enter page numbers separated by spaces, like 7 0 1 2." };
    const bad = parts.find((p) => !/^\d+$/.test(p) || Number(p) > LIMITS.maxPage);
    if (bad !== undefined) {
      return { error: `"${bad}" isn't a page number. Use whole numbers from 0 to ${LIMITS.maxPage}.` };
    }
    if (parts.length > LIMITS.maxReferences) {
      return { error: `Use at most ${LIMITS.maxReferences} page numbers. You entered ${parts.length}.` };
    }
    return { pages: parts.map(Number) };
  }

  function nextStep(previous, page, index) {
    const base = { index, page, hits: previous.hits, faults: previous.faults };
    const resident = previous.queue.find((tile) => tile.page === page);
    if (resident) {
      return {
        ...base, isHit: true, hits: previous.hits + 1, victim: null,
        slot: resident.slot, frames: previous.frames, queue: previous.queue,
      };
    }
    const emptySlot = previous.frames.indexOf(null);
    const victim = emptySlot === -1 ? previous.queue[0] : null;
    const slot = victim ? victim.slot : emptySlot;
    const tile = { id: index, page, slot };
    return {
      ...base, isHit: false, faults: previous.faults + 1, victim, slot,
      frames: previous.frames.map((current, i) => (i === slot ? tile : current)),
      queue: [...(victim ? previous.queue.slice(1) : previous.queue), tile],
    };
  }

  function simulate(references, frameCount) {
    if (!Number.isInteger(frameCount) || frameCount < LIMITS.minFrames || frameCount > LIMITS.maxFrames) {
      throw new RangeError(`Frame count must be from ${LIMITS.minFrames} to ${LIMITS.maxFrames}.`);
    }
    const start = {
      index: 0, page: null, isHit: null, victim: null, slot: null,
      frames: Array(frameCount).fill(null), queue: [], hits: 0, faults: 0,
    };
    return references.reduce(
      (steps, page, i) => [...steps, nextStep(steps[i], page, i + 1)],
      [start],
    );
  }

  function countFaults(references, frameCount) {
    return simulate(references, frameCount)[references.length].faults;
  }

  return { LIMITS, parseReferences, simulate, countFaults };
});
