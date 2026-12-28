// Puts Nishan on the page: beside the button, in the first-time guide and at the practice form.
import { makeNishan } from './nishan.js';

const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const guide = document.getElementById('guide');
const bookmark = document.getElementById('bookmark');
const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** Calls update on each frame while the node is on the screen, and start each time it comes into view. */
function animate(node, update, start = () => {}) {
  let isSeen = false;
  let before = 0;
  const frame = (now) => {
    if (!isSeen) {
      return;
    }
    update(clamp((now - before) / 1000, 0, .034));
    before = now;
    requestAnimationFrame(frame);
  };
  new IntersectionObserver((entries) => {
    const wasSeen = isSeen;
    isSeen = entries.at(-1).isIntersecting;
    if (isSeen && !wasSeen) {
      before = performance.now();
      start();
      requestAnimationFrame(frame);
    }
  }).observe(node);
}

function setUpBesideButton() {
  const svg = document.getElementById('nishan');
  const nishan = makeNishan(svg, 'hello');
  const place = { x: 0, y: 0, vx: 0, vy: 0 };
  let hold = null;
  let quietTime = 0;
  let shortMood = null; // A mood that ends after some seconds.
  let pokeTime = 0;
  let ring = null;

  const TOUCH_X = -102; // The place of the hand when the finger touches the button.

  // The button shakes when Nishan pokes it. It stays still under the mouse, so it is easy to hold.
  const ringButton = () => {
    if (bookmark.matches(':hover, :active') || guide.dataset.step === 'drag' && !guide.hidden) {
      return;
    }
    const shake = [-3, 3, -2.6, 2.4, -1.8, 1.4, -.8].map((turn, i) => ({
      transform: `translateX(${-turn}px) rotate(${turn}deg)`,
      boxShadow: `0 0 0 ${2 * i + 2}px rgb(255 194 75 / ${1 - i / 6})`,
      offset: .05 + i * .05
    }));
    const hop = (offset, height) => ({ transform: `translateY(${-height}px)`, boxShadow: `0 ${height * 1.4}px 0 -${height * .3}px rgb(43 13 3 / .35)`, offset, easing: 'ease-in-out' });
    ring = bookmark.animate([
      { transform: 'none', boxShadow: '0 0 0 0 #ffc24b' },
      ...shake, hop(.42, 0), hop(.56, 18), hop(.7, 2), hop(.84, 14), hop(1, 0)
    ], 1700);
  };

  const act = (mood, seconds) => {
    shortMood = { mood, seconds };
    quietTime = 0;
    if (isCalm) {
      nishan.mood = mood;
      nishan.snap();
    }
  };
  bookmark.addEventListener('pointerenter', () => {
    ring?.cancel();
    act('point', 2.5);
  });
  bookmark.addEventListener('dragstart', () => act('cheer', 60));
  bookmark.addEventListener('dragend', () => act('done', 4));
  if (isCalm) {
    return;
  }

  svg.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    svg.setPointerCapture(event.pointerId);
    hold = { startX: event.clientX - place.x, startY: event.clientY - place.y, isMoved: false };
  });
  svg.addEventListener('pointermove', (event) => {
    if (!hold) {
      return;
    }
    const x = event.clientX - hold.startX;
    const y = Math.min(0, event.clientY - hold.startY);
    hold.isMoved ||= Math.hypot(x, y) > 6;
    if (hold.isMoved) {
      nishan.extra = { lean: clamp((place.x - x) * 1.6, -24, 24) };
      Object.assign(place, { x, y });
    }
  });
  const letGo = () => {
    if (hold && !hold.isMoved) {
      place.vy = -520;
      nishan.kick('sq', 3);
    }
    hold = null;
    quietTime = 0;
  };
  svg.addEventListener('pointerup', letGo);
  svg.addEventListener('pointercancel', letGo);

  addEventListener('pointermove', ({ clientX, clientY }) => {
    const box = svg.getBoundingClientRect();
    const x = clientX - box.x - box.width / 2;
    const y = clientY - box.y - box.height * .4;
    const distance = Math.max(130, Math.hypot(x, y));
    nishan.look = [x / distance, y / distance];
    quietTime = Math.min(quietTime, 3);
  });

  animate(svg, (seconds) => {
    quietTime += seconds;
    const isInAir = place.y < 0 || place.vy < 0;
    if (hold?.isMoved) {
      place.vx = place.vy = 0;
    } else if (isInAir) {
      place.vy += 2400 * seconds;
      place.y += place.vy * seconds;
      nishan.extra = {};
      if (place.y >= 0) {
        nishan.kick('sq', -4);
        nishan.kick('puff', -4);
        place.vy = place.vy > 600 ? place.vy * -.35 : 0;
        place.y = 0;
      }
    }
    if (!hold) {
      place.x *= 1 - Math.min(1, seconds * 5);
    }
    if (shortMood && (shortMood.seconds -= seconds) <= 0) {
      shortMood = null;
    }
    const restMood = quietTime < 1.6 ? 'hello' : quietTime > 40 ? 'sleep' : 'point';
    nishan.mood = hold?.isMoved || isInAir ? 'held' : shortMood?.mood ?? restMood;
    if (nishan.mood === 'point') {
      // Each round: pull back, poke the button, then point up to the bookmarks bar.
      const wasBefore = pokeTime < .45;
      pokeTime = (pokeTime + seconds) % 3.6;
      if (wasBefore && pokeTime >= .45) {
        ringButton();
      }
      const isUp = pokeTime > 1.15 && pokeTime < 2.5;
      const isAway = pokeTime >= 2.5;
      nishan.hands = ['point', isUp ? 'point' : 'fist'];
      nishan.extra = {
        lx: TOUCH_X + (pokeTime < .3 ? 34 : pokeTime < .7 ? -6 : 14),
        lookX: isAway ? nishan.look[0] : isUp ? .1 : -1,
        lookY: isAway ? nishan.look[1] : isUp ? -1 : -.1,
        ...isUp && { rx: 74, ry: -222 + Math.sin(pokeTime * 14) * 7, lean: 0, brow: 5, mw: 17, mb: 27 }
      };
    } else {
      pokeTime = 0;
      nishan.hands = null;
      if (nishan.mood !== 'held') {
        nishan.extra = {};
      }
    }
    svg.style.transform = `translate(${place.x}px, ${place.y}px)`;
    nishan.step(seconds);
  });
}

/* Step 2 of the guide: Nishan lifts the button, jumps to the strip and leaves it there. */
function setUpGuide() {
  const SIZE = .6;
  const LOOP_SECONDS = 7.2;
  const svg = document.getElementById('guideNishan');
  const stand = svg.firstElementChild;
  const chip = guide.querySelector('.guide-chip');
  const nishan = makeNishan(stand, 'crouch');
  const armsUp = { lx: -76, ly: -178, rx: 76, ry: -178 };
  let time = 0;

  const draw = (seconds) => {
    time = (time + seconds) % LOOP_SECONDS;
    const floor = svg.clientHeight - 14;
    const top = 246 * SIZE - 12;
    let y = floor;
    nishan.extra = {};
    nishan.props = null;
    if (time < .8) {
      nishan.mood = 'crouch';
      nishan.props = ['button'];
    } else if (time < 2.4) {
      nishan.mood = 'carry';
    } else if (time < 2.75) {
      nishan.mood = 'crouch';
      nishan.props = ['button'];
      nishan.extra = armsUp;
    } else if (time < 3.1) {
      const part = (time - 2.75) / .35;
      nishan.mood = 'carry';
      y = floor + (top - floor) * (1 - (1 - part) ** 3);
    } else if (time < 4.6) {
      nishan.mood = 'hang';
      y = top;
    } else if (time < 4.95) {
      nishan.mood = 'held';
      y = top + (floor - top) * ((time - 4.6) / .35) ** 2;
    } else {
      nishan.mood = 'done';
    }
    const isSaved = time >= 3.1;
    chip.style.visibility = guide.dataset.step === 'drag' && !isSaved ? 'hidden' : '';
    stand.setAttribute('transform', `translate(${svg.clientWidth / 2} ${y}) scale(${SIZE})`);
    if (isCalm) {
      nishan.snap();
    } else {
      nishan.step(seconds);
    }
  };
  new MutationObserver(() => {
    if (guide.dataset.step !== 'drag') {
      chip.style.visibility = '';
      return;
    }
    time = isCalm ? 6 : 0;
    draw(0);
  }).observe(guide, { attributeFilter: ['data-step'] });
  if (!isCalm) {
    animate(svg, draw);
  }
}

/* The practice form: the visitor picks one answer, and Nishan fills three forms with it. */
function setUpPractice() {
  const FORMS = ['Course', 'Teacher', 'Online'];
  const COLUMNS = { A: -205, B: -172, C: -139, D: -106 };
  const ROWS = [-188, -160, -132, -104, -76];
  const ROW_SECONDS = .4;
  const COMMENT_START = ROWS.length * ROW_SECONDS;
  const TOSS_START = COMMENT_START + 1;
  const FORM_SECONDS = TOSS_START + .45;
  const COMMENT = 'M-326 -36C-318 -48 -312 -28 -304 -38S-292 -46 -286 -36S-272 -30 -266 -40S-252 -46 -246 -36S-230 -28 -224 -38S-210 -46 -204 -36S-188 -30 -182 -40S-168 -44 -160 -36';

  const practice = document.getElementById('practice');
  const svg = practice.querySelector('svg');
  const blankSheet = `<path fill="#ffe9dd" d="M-345 -232H-75V-6H-345Z"/>
    <g font-size="17" text-anchor="middle" fill="#601f09">${Object.entries(COLUMNS).map(([letter, x]) => `<text x="${x}" y="-207">${letter}</text>`).join('')}</g>
    <path stroke="#cf9987" stroke-width="6" stroke-linecap="round" d="${ROWS.map((y, i) => `M-328 ${y}H${[-236, -252, -232, -260, -242][i]}`).join('')}"/>
    <g fill="#fff" stroke="#1721f2" stroke-width="3">${ROWS.map(y => Object.values(COLUMNS).map(x => `<circle cx="${x}" cy="${y}" r="9"/>`).join('')).join('')}</g>
    <path fill="#fff" stroke="#cf9987" stroke-width="3" d="M-331 -57H-91V-19H-331Z"/>`;
  svg.innerHTML = `<g class="practice-tabs"></g>
    <g>${blankSheet}</g>
    <g>${blankSheet}<g fill="#1721f2">${ROWS.map(y => `<circle cy="${y}" r="9"/>`).join('')}</g><path fill="none" stroke="#1721f2" stroke-width="3.5" stroke-linecap="round" pathLength="1" stroke-dasharray="1 1" d="${COMMENT}"/></g>
    <g></g>`;
  const [tabs, , sheet, stand] = svg.children;
  const dots = [...sheet.querySelector('g:last-of-type').children];
  const comment = sheet.lastElementChild;
  const nishan = makeNishan(stand, 'idle');
  let answer = 'A';
  let time = 0;

  const drawTabs = (doneCount) => {
    tabs.innerHTML = FORMS.map((name, i) => {
      const x = -345 + i * 91;
      const isDone = i < doneCount;
      const isOpen = i === Math.min(doneCount, FORMS.length - 1) && !isDone;
      return `<path fill="${isDone ? '#1721f2' : isOpen ? '#ffe9dd' : '#e6bdac'}" d="M${x} -232V-262H${x + 88}V-232Z"/>
        <text x="${x + 8}" y="-241" font-size="14" fill="${isDone ? '#ffe9dd' : '#601f09'}">${name}</text>
        ${isDone ? `<path fill="none" stroke="#ffc24b" stroke-width="3.5" d="M${x + 70} -247l4 5l8 -10"/>` : ''}`;
    }).join('');
  };
  let shownCount = -1;

  const draw = (seconds) => {
    time += seconds;
    const total = FORMS.length * FORM_SECONDS;
    const index = Math.min(FORMS.length - 1, Math.floor(time / FORM_SECONDS));
    const isLast = index === FORMS.length - 1;
    const part = time - index * FORM_SECONDS;
    const isFinished = isLast && part >= TOSS_START;
    const x = COLUMNS[answer];
    const doneCount = index + (part >= TOSS_START ? 1 : 0);
    if (doneCount !== shownCount) {
      shownCount = doneCount;
      drawTabs(doneCount);
    }

    dots.forEach((dot, i) => {
      dot.setAttribute('cx', x);
      dot.setAttribute('r', 9 * clamp((part - i * ROW_SECONDS - ROW_SECONDS * .55) / .1, 0, 1));
    });
    const written = clamp((part - COMMENT_START - .15) / .75, 0, 1);
    comment.setAttribute('stroke-dashoffset', 1 - written);
    comment.style.display = written ? '' : 'none';
    const toss = isLast ? 0 : clamp((part - TOSS_START) / .4, 0, 1);
    sheet.setAttribute('transform', `translate(${-60 * toss} ${-170 * toss ** 2}) rotate(${-16 * toss} -210 -120)`);
    sheet.setAttribute('opacity', 1 - toss ** 3);

    nishan.extra = {};
    if (isFinished) {
      const restTime = time - total;
      nishan.mood = restTime < 3 ? 'done' : restTime < 12 ? 'idle' : 'sleep';
    } else {
      nishan.mood = 'work';
      let tip = [x, ROWS[Math.min(ROWS.length - 1, Math.floor(part / ROW_SECONDS))]];
      if (part >= TOSS_START) {
        tip = [-250, -240];
      } else if (part >= COMMENT_START) {
        tip = [-326 + 166 * written, -37 + Math.sin(time * 40) * 4];
      }
      nishan.extra = { lx: tip[0] + 15, ly: tip[1] - 19, lookY: clamp((tip[1] + 130) / 90, -1, 1) };
    }
    if (seconds) {
      nishan.step(seconds);
    } else {
      nishan.snap();
    }
  };

  const restart = () => {
    time = isCalm ? FORMS.length * FORM_SECONDS : 0;
    draw(0);
  };
  practice.addEventListener('change', (event) => {
    answer = event.target.value;
    restart();
  });
  practice.hidden = false;
  restart();
  if (!isCalm) {
    let isStarted = false;
    animate(svg, draw, () => {
      if (!isStarted) {
        isStarted = true;
        restart();
      }
    });
  }
}

setUpBesideButton();
setUpGuide();
setUpPractice();
