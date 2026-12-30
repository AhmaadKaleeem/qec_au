const MIN_SIZE = [320, 340];
// The exception editor needs more space than the settings.
const EDITOR_SIZE = [560, 720];
const KEY_STEP_PX = 24;
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * Lets the student change the panel size: drag the grip, press the arrow keys on it, or pinch.
 * The panel also grows while the exception editor is open.
 *
 * room() gives the largest size that fits now. show() draws a size. toPoint() gives the place of the pointer.
 */
export function makeResizable({ grip, size, room, show, save, toPoint, growsLeft = false }) {
  const side = growsLeft ? -1 : 1;
  let sizeBeforeEditor = null;
  let drag = null;

  const fit = wanted => wanted.map((value, axis) => {
    const most = room()[axis];
    return Math.max(Math.min(MIN_SIZE[axis], most), Math.min(value, most));
  });

  function resize(wanted) {
    // A size that the student sets stays after the editor closes.
    sizeBeforeEditor = null;
    size = fit(wanted);
    show(size, false);
  }

  function pinch(factor) {
    resize(fit(size).map(value => value * factor));
    save(size);
  }

  function followEditor(isOpen) {
    if (isOpen) {
      sizeBeforeEditor ??= size;
      size = size.map((value, axis) => Math.max(value, EDITOR_SIZE[axis]));
    } else if (sizeBeforeEditor) {
      size = sizeBeforeEditor;
      sizeBeforeEditor = null;
    }
    show(fit(size), true);
  }

  grip.addEventListener('pointerdown', event => {
    if (event.button === 0) {
      grip.setPointerCapture(event.pointerId);
      drag = { from: toPoint(event), size: fit(size) };
    }
  });
  grip.addEventListener('pointermove', event => {
    if (drag) {
      const [x, y] = toPoint(event);
      resize([drag.size[0] + (x - drag.from[0]) * side, drag.size[1] + y - drag.from[1]]);
    }
  });
  grip.addEventListener('lostpointercapture', () => {
    drag = null;
    save(size);
  });
  grip.addEventListener('keydown', event => {
    const arrow = ARROWS[event.key];
    if (arrow) {
      event.preventDefault();
      const [width, height] = fit(size);
      resize([width + arrow[0] * side * KEY_STEP_PX, height + arrow[1] * KEY_STEP_PX]);
      save(size);
    }
  });

  return {
    refresh: () => show(fit(size), false),
    /** Listens for a pinch and for the editor in a page that has the settings. */
    watch(page) {
      let lastGap = 0;
      // A browser sends a touchpad pinch as a wheel event with Ctrl.
      page.addEventListener('wheel', event => {
        if (event.ctrlKey) {
          event.preventDefault();
          pinch(Math.exp(-Math.max(-10, Math.min(event.deltaY, 10)) / 100));
        }
      }, { passive: false });
      for (const type of ['touchstart', 'touchmove']) {
        page.addEventListener(type, event => {
          if (event.touches.length !== 2) {
            return;
          }
          event.preventDefault();
          const [one, two] = event.touches;
          const gap = Math.hypot(one.screenX - two.screenX, one.screenY - two.screenY);
          if (type === 'touchmove') {
            pinch(gap / lastGap);
          }
          lastGap = gap;
        }, { passive: false });
      }
      const editor = page.getElementById('exceptionEditor');
      followEditor(editor.open);
      editor.addEventListener('toggle', () => followEditor(editor.open));
    }
  };
}
