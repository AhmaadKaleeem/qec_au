import assert from 'node:assert/strict';
import test from 'node:test';
import { pageScale } from '../bookmark/page-scale.js';

const view = (display, zoom, { side = 16, bars = 98 } = {}) => ({
  devicePixelRatio: display * zoom,
  outerWidth: 1536,
  outerHeight: 824,
  innerWidth: Math.round((1536 - side) / zoom),
  innerHeight: Math.round((824 - bars) / zoom)
});

test('the panel size cancels the page zoom', () => {
  for (const display of [1, 1.25, 1.5, 2]) {
    for (const zoom of [0.5, 0.67, 0.8, 1, 1.1, 1.25, 1.5, 2]) {
      for (const bars of [{}, { side: 240 }, { side: 0, bars: 0 }]) {
        assert.equal(pageScale(view(display, zoom, bars)).toFixed(3), (1 / zoom).toFixed(3), JSON.stringify({ display, zoom, bars }));
      }
    }
  }
});
