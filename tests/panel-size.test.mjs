import assert from 'node:assert/strict';
import test from 'node:test';
import { makeResizable } from '../popup/panel-size.js';

function setUp({ size = [408, 560], room = [800, 700], growsLeft } = {}) {
  const grip = Object.assign(new EventTarget(), { setPointerCapture() {} });
  const editor = Object.assign(new EventTarget(), { open: false });
  const page = Object.assign(new EventTarget(), { getElementById: () => editor });
  const seen = { room };
  const panel = makeResizable({
    grip, size, growsLeft,
    room: () => seen.room,
    show: shown => { seen.shown = shown.map(Math.round); },
    save: saved => { seen.saved = saved.map(Math.round); },
    toPoint: event => [event.x, event.y]
  });
  panel.watch(page);
  const send = (target, type, values) => target.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), values));
  return {
    seen, panel, page, send,
    drag(x, y) {
      send(grip, 'pointerdown', { button: 0, x: 0, y: 0 });
      send(grip, 'pointermove', { x, y });
      send(grip, 'lostpointercapture');
    },
    press: key => send(grip, 'keydown', { key }),
    setEditor(isOpen) {
      editor.open = isOpen;
      send(editor, 'toggle');
    }
  };
}

test('a drag changes the size and stays in the limits', () => {
  const { seen, drag } = setUp();
  drag(100, -60);
  assert.deepEqual(seen.saved, [508, 500]);
  drag(9999, 9999);
  assert.deepEqual(seen.saved, [800, 700]);
  drag(-9999, -9999);
  assert.deepEqual(seen.saved, [320, 340]);
});

test('a panel that grows to the left follows the pointer', () => {
  const { seen, drag, press } = setUp({ growsLeft: true });
  drag(-50, 0);
  assert.deepEqual(seen.saved, [458, 560]);
  press('ArrowLeft');
  assert.deepEqual(seen.saved, [482, 560]);
});

test('a pinch scales both sides, and a normal scroll does not', () => {
  const { seen, page, send } = setUp();
  send(page, 'wheel', { deltaY: -10 });
  assert.equal(seen.saved, undefined);
  send(page, 'wheel', { ctrlKey: true, deltaY: -10 });
  assert.deepEqual(seen.saved, [451, 619]);
  const touches = gap => ({ touches: [{ screenX: 0, screenY: 0 }, { screenX: gap, screenY: 0 }] });
  send(page, 'touchstart', touches(200));
  send(page, 'touchmove', touches(160));
  assert.deepEqual(seen.saved, [361, 495]);
});

test('the editor gives more space and then gives it back', () => {
  const { seen, setEditor, drag } = setUp();
  setEditor(true);
  assert.deepEqual(seen.shown, [560, 700]);
  setEditor(false);
  assert.deepEqual(seen.shown, [408, 560]);
  setEditor(true);
  drag(-60, -100);
  setEditor(false);
  assert.deepEqual(seen.shown, [500, 600]);
});

test('a small window does not lose the size for a large window', () => {
  const { seen, panel } = setUp({ size: [600, 650] });
  seen.room = [300, 250];
  panel.refresh();
  assert.deepEqual(seen.shown, [300, 250]);
  seen.room = [800, 700];
  panel.refresh();
  assert.deepEqual(seen.shown, [600, 650]);
});
