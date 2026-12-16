/* Draws the map that makes the lens bend what is behind its rim.
 * Approach adapted from the Liquid Glass component on 21st.dev (Aceternity UI).
 * Chromium refracts; other browsers keep the plain lens from the stylesheet.
 */
(function () {
  "use strict";

  const SIZE = { width: 68, height: 76, radius: 26, bevel: 17 }; // matches .lens
  const DENSITY = 2;

  function distanceToEdge(px, py) {
    const qx = Math.abs(px) - SIZE.width / 2 + SIZE.radius;
    const qy = Math.abs(py) - SIZE.height / 2 + SIZE.radius;
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - SIZE.radius;
  }

  /* Red = horizontal bend, green = vertical bend, 128 = none. */
  function drawMap() {
    const canvas = document.createElement("canvas");
    canvas.width = SIZE.width * DENSITY;
    canvas.height = SIZE.height * DENSITY;
    const context = canvas.getContext("2d");
    const image = context.createImageData(canvas.width, canvas.height);
    for (let i = 0; i < canvas.width * canvas.height; i++) {
      const px = ((i % canvas.width) + 0.5) / DENSITY - SIZE.width / 2;
      const py = (Math.floor(i / canvas.width) + 0.5) / DENSITY - SIZE.height / 2;
      const depth = Math.min(1, Math.max(0, -distanceToEdge(px, py) / SIZE.bevel));
      const bend = (1 - depth) ** 2.2;
      const nx = distanceToEdge(px + 0.5, py) - distanceToEdge(px - 0.5, py);
      const ny = distanceToEdge(px, py + 0.5) - distanceToEdge(px, py - 0.5);
      image.data.set([128 - nx * bend * 127, 128 - ny * bend * 127, 128, 255], i * 4);
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
  }

  const canRefract = CSS.supports("backdrop-filter", "url(#x)") && /Chrom(e|ium)/.test(navigator.userAgent);
  if (!canRefract) return;
  document.getElementById("lens-map").setAttribute("href", drawMap());
  document.documentElement.classList.add("refracts");
})();
