// The toolbar popup of the extension takes its size from the body.
import { makeResizable } from './panel-size.js';

const SIZE_KEY = 'qecPanelSize';
// Chrome does not show a larger popup.
const MAX_SIZE = [800, 600];

const grip = document.createElement('button');
grip.type = 'button';
grip.className = 'grip';
grip.title = 'Drag to resize';
grip.setAttribute('aria-label', 'Resize the panel with the arrow keys');
document.body.append(grip);

// The popup hangs from its button at the top right, so it grows to the left. Only screen places stay still then.
const panelSize = makeResizable({
  grip,
  growsLeft: true,
  size: JSON.parse(localStorage.getItem(SIZE_KEY)) || [408, 600],
  room: () => MAX_SIZE,
  toPoint: event => [event.screenX, event.screenY],
  show([width, height]) {
    document.body.style.setProperty('--panel-width', `${width}px`);
    document.body.style.setProperty('--panel-height', `${height}px`);
  },
  save: size => localStorage.setItem(SIZE_KEY, JSON.stringify(size))
});
panelSize.watch(document);
