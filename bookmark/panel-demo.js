// Runs the real panel on the page with a pretend portal. It saves nothing and sends nothing.
const SAMPLE_LISTS = {
  p1: [{ text: 'Sample course 1', value: '1' }, { text: 'Sample course 2', value: '2' }],
  p10: [{ text: 'Sample teacher 1', value: '1' }, { text: 'Sample teacher 2', value: '2' }],
  p10a: [{ text: 'Sample online class', value: '3' }]
};
// A saved rating skips the first-time guide.
const store = { globalDefault: 'A' };
const area = {
  get: (keys, done) => done(Object.fromEntries(keys.filter(key => key in store).map(key => [key, store[key]]))),
  set(values, done) {
    Object.assign(store, values);
    done?.();
  }
};
window.chrome = {
  runtime: { sendMessage: async () => {}, portal: async ({ form }) => SAMPLE_LISTS[form] },
  storage: { local: area, sync: area }
};

// The browser version also scrolls the page around the panel.
Element.prototype.scrollIntoView = function () {
  const main = document.querySelector('main');
  main.scrollTop += this.getBoundingClientRect().top - main.getBoundingClientRect().top;
};

function showDemoNote(text) {
  const status = document.getElementById('statusText');
  status.textContent = text;
  status.hidden = false;
}

showDemoNote('Press any button. Nothing is sent.');

// The start button has no portal here, so it says what it does there.
document.addEventListener('click', event => {
  if (!event.target.closest('#startAutonomousBtn')) {
    return;
  }
  event.stopImmediatePropagation();
  showDemoNote('On the portal, this button fills your forms.');
}, true);
