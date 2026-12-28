// Nishan, the mascot: a yellow bookmark with two answer circles for eyes.
// The feet are at 0,0 and the drawing goes up from there.
const BLUE = '#1721f2';
const INK = '#2b0d03';
const YELLOW = '#ffc24b';
const EYE_RADIUS = 21;
const BASE_Y = -44;
const BODY_HEIGHT = 136;

const REST = {
  lean: 0, sq: 1, lx: -78, ly: -58, rx: 78, ry: -58, flx: -40, fly: 0, frx: 40, fry: 0,
  lookX: 0, lookY: 0, open: .94, brow: 0, tilt: 0, mw: 14, mt: 9, mb: 9, swing: 0, puff: 1
};

const wave = (time, speed, size) => Math.sin(time * speed) * size;

// Each mood gives target values. The springs in the rig make the movement between them.
const MOODS = {
  idle: time => ({ sq: 1 + wave(time, 2.2, .012), ly: -58 + wave(time, 2.2, 2), ry: -58 + wave(time, 2.2, 2) }),
  hello: time => ({ lean: -6, rx: 90 + wave(time, 9, 14), ry: -176, brow: 4, mw: 17, mt: 2, mb: 27, open: 1 }),
  point: time => ({ lean: -5, sq: 1 + wave(time, 2.2, .012), lx: -96, ly: -152, brow: 3, mw: 15, mt: 2, mb: 22, open: 1 }),
  cheer: time => ({ lx: -70, ly: -205 + wave(time, 13, 9), rx: 70, ry: -205 - wave(time, 13, 9), lookY: -1, brow: 5, mw: 18, mt: 2, mb: 30, open: 1 }),
  carry: time => ({ lean: wave(time, 6, 4), lx: -76, ly: -222, rx: 76, ry: -222, puff: .85, lookY: -.7, brow: 3, mw: 13, mt: 1, mb: 18, open: 1 }),
  crouch: () => ({ sq: .78, lx: -76, ly: -34, rx: 76, ry: -34, flx: -46, frx: 46, brow: -2, open: .8, lookY: .7 }),
  hang: time => ({ lean: wave(time, 5, 6), sq: 1.06, lx: -40, ly: -246, rx: 40, ry: -246, flx: -22 + wave(time, 5, 14), fly: 6, frx: 22 + wave(time, 5, 14), fry: 6, puff: .9, lookY: -.8, brow: 4, mw: 17, mt: 2, mb: 27, open: 1 }),
  held: time => ({ sq: 1.08, lx: -88, ly: -126, rx: 88, ry: -126, flx: -26 + wave(time, 11, 9), fly: 9, frx: 26 + wave(time, 11, 9), fry: 9, brow: 5, mw: 10, mt: -13, mb: 15, open: 1.05, lookY: -.4 }),
  work: time => ({ lean: -7, rx: 62, ry: -52 + wave(time, 6, 3), lookX: -1, lookY: .1, brow: -2, tilt: 8, mw: 9, mt: 5, mb: 5, open: .86 }),
  done: time => ({ lean: 7, lx: -62, ly: -44, rx: 88, ry: -146 + wave(time, 5, 3), brow: 4, mw: 19, mt: 3, mb: 31, open: 1, flx: -44, frx: 44 }),
  sleep: time => ({ lean: 10, sq: .95 + wave(time, 1.5, .022), open: 0, lx: -66, ly: -46, rx: 72, ry: -44, brow: -4, tilt: -8, mw: 6, mt: -5, mb: 7 })
};

// One swept wave. The point 0,0 is the middle of the top of the head.
const HAIR = `
  <path fill="#4a1a08" d="M-55 17C-60 -5 -57 -20 -44 -26C-47 -55 -7 -72 24 -60C49 -66 73 -48 64 -27C60 -16 48 -15 44 -22C46 -9 57 0 55 17C52 9 48 5 42 4C20 0 -10 6 -36 3C-46 3 -52 9 -55 17Z"/>
  <path fill="none" stroke="#8a3f18" stroke-width="4" stroke-linecap="round" d="M-37 -17C-32 -44 -3 -55 25 -47C40 -46 52 -42 54 -34M-23 -11C-14 -32 11 -40 34 -31M-3 -8C7 -20 21 -24 35 -17"/>`;

const PARTS = `
  <g data-part="shoeL"><path fill="${INK}" d="M13 0V-13H-7Q-25 -12 -25 0Z"/><path stroke="#ffe9dd" stroke-width="4" d="M-25 0H13"/></g>
  <g data-part="shoeR"><path fill="${INK}" d="M-13 0V-13H7Q25 -12 25 0Z"/><path stroke="#ffe9dd" stroke-width="4" d="M-13 0H25"/></g>
  <path data-part="body" fill="${YELLOW}"/>
  <path data-part="stitch" fill="none" stroke="#d98a1c" stroke-width="3" stroke-dasharray="8 7" stroke-linecap="round"/>
  <g data-part="face" stroke-linecap="round" stroke-linejoin="round">
    <ellipse fill="#ff9440" cx="-39" cy="27" rx="8" ry="6"/><ellipse fill="#ff9440" cx="39" cy="27" rx="8" ry="6"/>
    <g data-part="eyeL" transform="translate(-23 0)"></g><g data-part="eyeR" transform="translate(23 0)"></g>
    <path data-part="tick" fill="none" stroke="${BLUE}" stroke-width="9" d="M9 1L20 13L41 -15"/>
    <path data-part="brows" fill="none" stroke="${INK}" stroke-width="5"/>
    <path data-part="mouth" fill="${INK}" stroke="${INK}" stroke-width="5"/>
    <path data-part="tongue" fill="#fb5018"/>
  </g>
  <g data-part="hair">${HAIR}</g>
  <g data-part="button"><rect x="-88" y="-46" width="176" height="46" fill="${BLUE}"/><text y="-17" text-anchor="middle" fill="#ffe9dd" font-size="17">QEC Auto Filler</text></g>
  <path data-part="arms" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>
  <g data-part="pencil"><path fill="#fb5018" d="M-4.5 -14H4.5V-50H-4.5Z"/><path fill="#ffe9dd" d="M-4.5 -14H4.5L0 0Z"/><path fill="${INK}" d="M-1.6 -5H1.6L0 0Z"/><path fill="${BLUE}" d="M-4.5 -50H4.5V-57H-4.5Z"/></g>
  <g data-part="handL" stroke-linecap="round"></g><g data-part="handR" stroke-linecap="round"></g>
  <g data-part="zzz" fill="${INK}" font-family="Young Serif"><text x="66" y="-214" font-size="24">z</text><text x="88" y="-240" font-size="34">z</text></g>`;

// A cream glove with a dark edge is clear on every background of the page.
const drawGlove = (fingers, lines = '') => `<path fill="none" stroke="${INK}" stroke-width="12" d="${fingers}"/><circle r="11" fill="#ffe9dd" stroke="${INK}" stroke-width="3.5"/><path fill="none" stroke="#ffe9dd" stroke-width="6.5" d="${fingers}"/><path fill="none" stroke="${INK}" stroke-width="2.2" d="${lines}"/>`;
const HANDS = {
  fist: drawGlove('M-5 -4L-3 -7', 'M-2 1Q1 -2 5 0M-1 6Q2 3 5 5'),
  open: drawGlove('M-5 -5L-10 -20M1 -6L1 -23M7 -4L12 -18M-7 2L-19 -3'),
  up: drawGlove('M-4 -5L-3 -21', 'M1 -3H9M1 2H9'),
  point: drawGlove('M0 -5V-25', 'M4 0H9M4 5H8')
};
const MOOD_HANDS = { hello: ['fist', 'open'], point: ['point', 'fist'], cheer: ['open', 'open'], held: ['open', 'open'], done: ['fist', 'up'] };
const MOOD_PROPS = { carry: ['button'], work: ['pencil'], sleep: ['zzz'] };

let rigCount = 0;

/** Draws Nishan in an SVG element. Call step on each frame, or snap for a still picture. */
export function makeNishan(root, firstMood = 'idle') {
  const clipId = `nishan-eye-${rigCount++}`;
  root.innerHTML = `<clipPath id="${clipId}"><circle r="${EYE_RADIUS}"/></clipPath>${PARTS}`;
  const parts = Object.fromEntries([...root.querySelectorAll('[data-part]')].map(node => [node.dataset.part, node]));
  const eyes = [parts.eyeL, parts.eyeR].map((eye) => {
    eye.innerHTML = `<g><g clip-path="url(#${clipId})"><circle r="${EYE_RADIUS}" fill="#fff"/><g><circle r="12" fill="${BLUE}"/><circle cx="4" cy="-4.5" r="4" fill="#fff"/></g><rect x="-22" width="44" height="44" fill="${YELLOW}"/></g><circle r="${EYE_RADIUS}" fill="none" stroke="${BLUE}" stroke-width="5"/></g><path fill="none" stroke="${INK}" stroke-width="5" d="M-16 -1Q0 14 16 -1"/>`;
    const [ball, shut] = eye.children;
    return { eye, ball, shut, pupil: ball.firstElementChild.children[1], lid: ball.querySelector('rect') };
  });
  const now = { ...REST, ...MOODS[firstMood](0) };
  const speed = Object.fromEntries(Object.keys(REST).map(key => [key, 0]));
  const shownHands = [];
  let time = 0;
  let blinkAt = 2;
  let isBlinking = false;

  // look is where the eyes go. extra replaces values of the mood. props replaces the things in the hands, and hands their shapes.
  const rig = { mood: firstMood, look: [0, 0], extra: {}, props: null, hands: null };
  const set = (node, name, value) => node.setAttribute(name, value);
  const show = (node, isShown) => { node.style.display = isShown ? '' : 'none'; };

  function draw() {
    const s = now;
    const half = 52 / Math.sqrt(s.sq);
    const tall = BODY_HEIGHT * s.sq;
    const middle = (s.flx + s.frx) / 4;
    const at = part => [middle + s.lean * part * part * 1.6, BASE_Y - tall * part];
    const [topX, topY] = at(1);
    const edge = (side, inset) => {
      const reach = side * (half - inset);
      const low = [middle + reach, BASE_Y];
      const high = [topX + reach, topY + side * s.lean * .35];
      const [x, y] = at(.5);
      return { low, high, bend: [2 * (x + reach) - (low[0] + high[0]) / 2, 2 * y - (low[1] + high[1]) / 2] };
    };
    const [left, right, seamL, seamR] = [edge(-1, 0), edge(1, 0), edge(-1, 9), edge(1, 9)];
    set(parts.body, 'd', `M${left.high}L${right.high}Q${right.bend} ${right.low}L${s.frx + 12} ${s.fry - 9}L${s.frx - 9} ${s.fry - 9}L${middle} ${BASE_Y + 4}L${s.flx + 9} ${s.fly - 9}L${s.flx - 12} ${s.fly - 9}L${left.low}Q${left.bend} ${left.high}Z`);
    set(parts.stitch, 'd', `M${seamL.high[0]} ${seamL.high[1] + 28}Q${seamL.bend} ${seamL.low}M${seamR.high[0]} ${seamR.high[1] + 28}Q${seamR.bend} ${seamR.low}`);
    set(parts.hair, 'transform', `translate(${topX} ${topY}) rotate(${s.lean * .38}) skewX(${-s.swing * .5}) scale(${half / 52} ${s.puff})`);
    set(parts.shoeL, 'transform', `translate(${s.flx} ${s.fly}) rotate(${-s.fly * 3})`);
    set(parts.shoeR, 'transform', `translate(${s.frx} ${s.fry}) rotate(${s.fry * 3})`);

    const [faceX, faceY] = at(.6);
    set(parts.face, 'transform', `translate(${faceX + s.lookX * 5} ${faceY + s.lookY * 3}) rotate(${s.lean * .45})`);
    const isTick = rig.mood === 'done';
    eyes.forEach(({ eye, ball, shut, pupil, lid }, i) => {
      const open = isBlinking ? 0 : s.open;
      show(eye, i === 0 || !isTick);
      show(ball, open >= .14);
      show(shut, open < .14);
      set(pupil, 'transform', `translate(${s.lookX * 7.5} ${s.lookY * 7})`);
      set(lid, 'y', -EYE_RADIUS - 44 + (1 - open) * EYE_RADIUS * 2);
    });
    show(parts.tick, isTick);
    const brow = (side) => {
      const y = -31 - s.brow;
      const slope = s.tilt * .35;
      return `M${side * 34} ${y - slope}Q${side * 24} ${y - 5} ${side * 13} ${y + slope}`;
    };
    set(parts.brows, 'd', brow(-1) + brow(1));
    set(parts.mouth, 'd', `M${-s.mw} 33Q0 ${33 + s.mt} ${s.mw} 33Q0 ${33 + s.mb} ${-s.mw} 33Z`);
    show(parts.tongue, s.mb - s.mt > 14);
    const deep = 33 + s.mb / 2;
    set(parts.tongue, 'd', `M${-s.mw * .5} ${deep - 2}Q0 ${deep - 9} ${s.mw * .5} ${deep - 2}Q0 ${deep + 4} ${-s.mw * .5} ${deep - 2}Z`);

    const [shoulderX, shoulderY] = at(.3);
    const poses = rig.hands ?? MOOD_HANDS[rig.mood] ?? ['fist', 'fist'];
    set(parts.arms, 'd', [[-1, s.lx, s.ly], [1, s.rx, s.ry]].map(([side, x, y], i) => {
      const from = [shoulderX + side * (half - 3), shoulderY];
      const bow = Math.min(34, 14 + Math.abs(y - shoulderY) * .2);
      const elbow = [(from[0] + x) / 2 + side * bow, (from[1] + y) / 2 + 6];
      const hand = i ? parts.handR : parts.handL;
      if (shownHands[i] !== poses[i]) {
        shownHands[i] = poses[i];
        hand.innerHTML = HANDS[poses[i]];
      }
      // A pointing hand points to the side when it is low, and up when it is above the head.
      const angle = poses[i] === 'point' ? side * (y < -190 ? 8 : 80) : poses[i] === 'up' ? 0 : side * 14;
      set(hand, 'transform', `translate(${x} ${y}) rotate(${angle}) scale(${side} 1)`);
      return `M${from}Q${elbow} ${x} ${y}`;
    }).join(''));
    set(parts.button, 'transform', `translate(${(s.lx + s.rx) / 2} ${(s.ly + s.ry) / 2 + 9}) rotate(${s.lean * .8})`);
    // The hand holds the pencil 24 units above the point.
    set(parts.pencil, 'transform', `translate(${s.lx - 15} ${s.ly + 19}) rotate(38)`);
    set(parts.zzz, 'transform', `translate(${wave(time, 1.5, 4)} ${wave(time, 1.5, 6)})`);
    const props = rig.props ?? MOOD_PROPS[rig.mood] ?? [];
    for (const name of ['button', 'pencil', 'zzz']) {
      show(parts[name], props.includes(name));
    }
  }

  const goals = () => ({ ...REST, lookX: rig.look[0], lookY: rig.look[1], ...MOODS[rig.mood](time), ...rig.extra });

  rig.step = (seconds) => {
    time += seconds;
    const goal = goals();
    // The hair stays behind when the head moves.
    goal.swing = -speed.lean * .16;
    for (const key of Object.keys(REST)) {
      const [pull, brake] = key === 'swing' || key === 'puff' ? [120, 8] : [210, 17];
      speed[key] += ((goal[key] - now[key]) * pull - speed[key] * brake) * seconds;
      now[key] += speed[key] * seconds;
    }
    isBlinking = time > blinkAt;
    if (time > blinkAt + .12) {
      blinkAt = time + 2 + Math.random() * 3.5;
    }
    draw();
  };
  rig.snap = () => {
    Object.assign(now, goals());
    draw();
  };
  rig.kick = (key, amount) => { speed[key] += amount; };
  draw();
  return rig;
}

/** A brief greeting when the settings open, then a still pose. */
export function greetWithNishan(svg) {
  const mascot = makeNishan(svg, 'hello');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frameId;
  function greet() {
    cancelAnimationFrame(frameId);
    mascot.mood = 'hello';
    mascot.snap();
    if (reduced.matches) return;
    const start = performance.now();
    let last = start;
    function wave(now) {
      if (!svg.isConnected) return;
      const elapsed = now - start;
      if (elapsed > 900) mascot.mood = 'idle';
      mascot.step(Math.max(0, Math.min(.034, (now - last) / 1000)));
      last = now;
      if (elapsed < 1600) frameId = requestAnimationFrame(wave);
      else mascot.snap();
    }
    frameId = requestAnimationFrame(wave);
  }
  greet();
  svg.addEventListener('pointerenter', greet);
}
