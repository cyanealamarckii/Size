import { t } from "./i18n.mjs";
import { facialMeasurements } from "./geometry.mjs";

const SVG_NS = "http://www.w3.org/2000/svg";

const HANDLES = {
  brow: ["eye", "Center between the eyebrows"],
  subnasale: ["w", "Base of nose, just above the upper lip"],
  hairline: ["eye", "Center of the hairline"],
  chin: ["f", "Bottom center of the chin"],
  nostrilL: ["w", "Outer edge of the nostril wing, image left"],
  nostrilR: ["w", "Outer edge of the nostril wing, image right"],
  faceL: ["f", "Widest cheekbone, image left"],
  faceR: ["f", "Widest cheekbone, image right"],
};

const GROUPS = {
  "brow-to-nose": ["browToNoseBasePx"],
  face: ["faceLengthPx"],
  "nose-width": ["noseWidthPx"],
  "face-width": ["faceWidthPx"],
};

const LINE_COLORS = {
  browToNoseBasePx: "w",
  faceLengthPx: "eye",
  noseWidthPx: "w",
  faceWidthPx: "f",
};

const KEY_MOVES = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const copyPoints = (points) => Object.fromEntries(
  Object.entries(points).map(([key, point]) => [key, { ...point }]),
);

function setAttributes(element, attributes) {
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
}

export function createLandmarkEditor(svg, onChange) {
  const make = (tag, attributes) => {
    const element = svg.ownerDocument.createElementNS(SVG_NS, tag);
    setAttributes(element, attributes);
    return element;
  };
  const layer = make("g", { display: "none" });
  const guides = make("g", { "aria-hidden": "true" });
  const handles = make("g", {});
  layer.append(guides, handles);
  svg.append(layer);

  let initialPoints;
  let points;
  let width;
  let height;
  let unitsPerPixel = 1;
  let drag;
  let activePoints;
  let activeLines;

  const lines = Object.entries(LINE_COLORS).map(([key, color]) => {
    const [, start, end] = facialMeasurements[key];
    const line = make("line", {
      class: `lm-line lm-${color}`, "data-measurement": key, "vector-effect": "non-scaling-stroke",
    });
    guides.append(line);
    return { key, line, start, end };
  });

  const controls = Object.entries(HANDLES).map(([key, [color, name]]) => {
    const handle = make("g", {
      class: `lm-handle lm-${color}`,
      "data-landmark": key,
      tabindex: "0",
      role: "button",
      "aria-label": t(name),
    });
    const hit = make("circle", { class: "lm-hit", "vector-effect": "non-scaling-stroke" });
    const dot = make("circle", { class: "lm-dot", "vector-effect": "non-scaling-stroke" });
    handle.append(hit, dot);
    handles.append(handle);
    handle.addEventListener("pointerdown", (event) => {
      if (!points || drag || event.button !== 0) return;
      const at = pointerPosition(event);
      if (!at) return;
      // If touch targets overlap, choose the nearest center.
      let nearest = key;
      for (const control of controls) {
        const point = points[control.key];
        if (activePoints.has(control.key) && point && distance(at, point) < distance(at, points[nearest])) {
          nearest = control.key;
        }
      }
      const selected = points[nearest];
      drag = {
        id: event.pointerId,
        key: nearest,
        x: selected.x - at.x,
        y: selected.y - at.y,
      };
      handle.setPointerCapture(event.pointerId);
      controls.find((control) => control.key === nearest).handle.focus({ preventScroll: true });
      event.preventDefault();
    });
    handle.addEventListener("pointermove", (event) => {
      if (!drag || drag.id !== event.pointerId) return;
      const at = pointerPosition(event);
      if (at) move(drag.key, at.x + drag.x, at.y + drag.y);
    });
    for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
      handle.addEventListener(eventName, (event) => {
        if (drag?.id !== event.pointerId) return;
        drag = undefined;
      });
    }
    handle.addEventListener("keydown", (event) => {
      if (!points) return;
      const point = points[key];
      const direction = KEY_MOVES[event.key];
      if (!point || !direction) return;
      event.preventDefault();
      const step = (event.shiftKey ? 10 : event.altKey ? 0.25 : 2) * unitsPerPixel;
      move(key, point.x + direction[0] * step, point.y + direction[1] * step);
    });
    return { key, handle, hit, dot };
  });

  function pointerPosition(event) {
    const matrix = svg.getScreenCTM();
    if (!matrix) return null;
    const pointer = svg.createSVGPoint();
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    const point = pointer.matrixTransform(matrix.inverse());
    return Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null;
  }

  function boundedPoint(x, y) {
    return { x: Math.max(0, Math.min(width, x)), y: Math.max(0, Math.min(height, y)) };
  }

  function move(key, x, y) {
    const point = boundedPoint(x, y);
    if (point.x === points[key]?.x && point.y === points[key]?.y) return;
    points[key] = point;
    draw();
    onChange(copyPoints(points), key);
  }

  function draw() {
    if (!points) return;
    for (const { key, line, start, end } of lines) {
      const a = points[start];
      const b = points[end];
      const display = a && b && activeLines.has(key) ? "inline" : "none";
      line.setAttribute("display", display);
      if (display === "none") continue;
      setAttributes(line, { x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    for (const { key, handle } of controls) {
      const point = points[key];
      const display = point && activePoints.has(key) ? "inline" : "none";
      handle.setAttribute("display", display);
      if (display !== "none") handle.setAttribute("transform", `translate(${point.x} ${point.y})`);
    }
  }

  function resize() {
    if (!points) return;
    const matrix = svg.getScreenCTM();
    const scale = matrix && Math.hypot(matrix.a, matrix.b);
    unitsPerPixel = scale ? 1 / scale : width / 400;
    for (const { hit, dot } of controls) {
      hit.setAttribute("r", 16 * unitsPerPixel);
      dot.setAttribute("r", 3.5 * unitsPerPixel);
    }
    draw();
  }

  new ResizeObserver(resize).observe(svg);

  function setGroup(next) {
    activeLines = new Set(GROUPS[next]);
    activePoints = new Set(GROUPS[next].flatMap((key) => facialMeasurements[key].slice(1, 3)));
    drag = undefined;
    draw();
  }

  setGroup("brow-to-nose");
  return {
    setGroup,
    set(newPoints, imageWidth, imageHeight) {
      width = imageWidth;
      height = imageHeight;
      initialPoints = copyPoints(newPoints);
      points = copyPoints(initialPoints);
      drag = undefined;
      svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
      layer.removeAttribute("display");
      resize();
    },
    reset() {
      if (!initialPoints) return;
      points = copyPoints(initialPoints);
      drag = undefined;
      draw();
      onChange(copyPoints(points));
    },
    clear() {
      initialPoints = undefined;
      points = undefined;
      drag = undefined;
      layer.setAttribute("display", "none");
    },
  };
}
