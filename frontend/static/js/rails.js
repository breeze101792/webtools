import { get, set } from "./storage.js";

const NONE = "none";
const PRIMARY_BUTTON = 0;
const ARROW_STEP_PREV = "ArrowLeft";
const ARROW_STEP_NEXT = "ArrowRight";

// Exclusive sidebars: one rail on screen at a time at every width, one width
// for all of them, one resizer. The app supplies the names, elements, keys, and
// the template supplies the width bounds through the resizer's aria values.
export function createRails(config) {
  const rails = config.rails;
  const names = rails.map((rail) => rail.name);
  const panels = new Map(
    rails.map((rail) => [rail.name, document.querySelector(rail.panel)])
  );
  const toggles = new Map(
    rails.map((rail) => [rail.name, document.querySelector(rail.toggle)])
  );
  const closes = new Map(
    rails.map((rail) => {
      const panel = panels.get(rail.name);
      return [
        rail.name,
        rail.close && panel ? panel.querySelector(rail.close) : null,
      ];
    })
  );
  const resizer = document.querySelector(config.resizer);
  const narrow = config.narrow || null;
  const media = narrow ? window.matchMedia(narrow.query) : null;
  const inertTarget = narrow && narrow.inert
    ? document.querySelector(narrow.inert)
    : null;

  let minWidth = 0;
  let maxWidth = 0;
  let dragging = false;

  function active() {
    const name = document.body.dataset.activeRail;
    return name === NONE || names.includes(name) ? name : config.default;
  }

  function isNarrow() {
    return Boolean(media && media.matches);
  }

  function resolvedStored() {
    const stored = get(config.storage.active);
    return stored === NONE || names.includes(stored) ? stored : config.default;
  }

  function focusFirstToggle() {
    for (const rail of rails) {
      const toggle = toggles.get(rail.name);
      if (toggle) {
        toggle.focus();
        return;
      }
    }
  }

  function focusInRailOrScrim() {
    const focused = document.activeElement;
    if (!focused || focused === document.body) {
      return false;
    }
    for (const panel of panels.values()) {
      if (panel && panel.contains(focused)) {
        return true;
      }
    }
    const scrim = narrow && narrow.scrim
      ? document.querySelector(narrow.scrim)
      : null;
    return Boolean(scrim && scrim.contains(focused));
  }

  function apply(name, persist) {
    const open = name === NONE || names.includes(name) ? name : config.default;
    document.body.dataset.activeRail = open;
    for (const rail of rails) {
      const toggle = toggles.get(rail.name);
      if (!toggle) {
        continue;
      }
      const expanded = open === rail.name;
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.title = expanded ? rail.hideTitle : rail.showTitle;
    }
    if (inertTarget) {
      inertTarget.inert = isNarrow() && open !== NONE;
    }
    if (persist && !isNarrow()) {
      set(config.storage.active, open);
    }
  }

  function applyWidth(value, persist) {
    const width = Math.min(maxWidth, Math.max(minWidth, Math.round(value)));
    document.documentElement.style.setProperty(config.cssVar, `${width}px`);
    resizer.setAttribute("aria-valuenow", String(width));
    if (persist) {
      set(config.storage.width, String(width));
    }
  }

  function openPanelFor(name) {
    const panel = panels.get(name);
    return panel || null;
  }

  function stopDrag(event) {
    if (!dragging) {
      return;
    }
    dragging = false;
    document.body.classList.remove("resizing");
    if (resizer.hasPointerCapture(event.pointerId)) {
      resizer.releasePointerCapture(event.pointerId);
    }
  }

  function wireResizer() {
    resizer.addEventListener("pointerdown", (event) => {
      if (event.button !== PRIMARY_BUTTON) {
        return;
      }
      dragging = true;
      resizer.setPointerCapture(event.pointerId);
      document.body.classList.add("resizing");
    });

    resizer.addEventListener("pointermove", (event) => {
      if (!dragging) {
        return;
      }
      const panel = openPanelFor(active());
      if (!panel) {
        return;
      }
      applyWidth(event.clientX - panel.getBoundingClientRect().left, true);
    });

    resizer.addEventListener("pointerup", stopDrag);
    resizer.addEventListener("pointercancel", stopDrag);

    resizer.addEventListener("keydown", (event) => {
      if (event.key !== ARROW_STEP_PREV && event.key !== ARROW_STEP_NEXT) {
        return;
      }
      event.preventDefault();
      const panel = openPanelFor(active());
      if (!panel) {
        return;
      }
      const delta = event.key === ARROW_STEP_PREV
        ? -config.width.step
        : config.width.step;
      applyWidth(panel.getBoundingClientRect().width + delta, true);
    });
  }

  function handleNarrowChange(event) {
    if (event.matches) {
      const hadRailFocus = focusInRailOrScrim();
      apply(NONE, false);
      if (hadRailFocus) {
        focusFirstToggle();
      }
      return;
    }
    apply(resolvedStored(), false);
  }

  function init() {
    const stored = get(config.storage.active);
    const valid = stored === NONE || names.includes(stored);
    const resolved = valid ? stored : config.default;
    if (isNarrow() && valid) {
      apply(NONE, false);
    } else {
      apply(resolved, false);
      set(config.storage.active, resolved);
    }

    for (const rail of rails) {
      const toggle = toggles.get(rail.name);
      if (toggle) {
        toggle.addEventListener("click", () => {
          apply(active() === rail.name ? NONE : rail.name, true);
        });
      }
      const close = closes.get(rail.name);
      if (close) {
        close.addEventListener("click", () => {
          apply(NONE, true);
          focusFirstToggle();
        });
      }
    }

    if (media) {
      media.addEventListener("change", handleNarrowChange);
    }

    if (resizer) {
      minWidth = Number(resizer.getAttribute("aria-valuemin"));
      maxWidth = Number(resizer.getAttribute("aria-valuemax"));
      const fallback = Number(resizer.getAttribute("aria-valuenow"));
      const storedWidth = Number(get(config.storage.width));
      applyWidth(
        Number.isFinite(storedWidth) && storedWidth >= minWidth ? storedWidth : fallback,
        true
      );
      wireResizer();
    }
  }

  function open(name) {
    apply(name, true);
  }

  return { init, open, active, isNarrow };
}
