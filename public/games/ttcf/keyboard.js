// Keyboard shortcuts of a match: each key presses the button in sight that it
// stands for, so what a button may do stays decided in ttcf.js.
const BUTTONS = {
  Space: ['ttcf-draw-card-btn', 'ttcf-spin-btn', 'ttcf-show-answer-btn'],
  Enter: ['ttcf-success-btn', 'ttcf-move-confirm'],
  NumpadEnter: ['ttcf-success-btn', 'ttcf-move-confirm'],
  Control: ['ttcf-fail-btn']
};

const find = (id) => document.querySelector(`[data-id="${id}"]`);
const inSight = (el) => Boolean(el && !el.disabled && !el.closest('[inert]') && el.getClientRects().length);

function buttonFor(code) {
  // The key's place, not its character: on an AZERTY keyboard the top row gives & é "…
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code)?.[1];
  const ids = digit ? [`ttcf-eval-${Number(digit) || 10}`] : (BUTTONS[code] ?? []);
  const button = ids.map(find).find(inSight);
  // While the answers are checked, « Je ne sais pas » stands there and is a miss: never by a stray Space.
  const checked = inSight(find('ttcf-answer-form')) || inSight(find('ttcf-answer-choice'));
  if (button?.dataset.id === 'ttcf-show-answer-btn' && checked) return null;
  // A Superbe or Malus card with one theme: Space draws that card.
  return button ?? (code === 'Space' ? [document.querySelector('.bonus-choice:only-child')].find(inSight) : null);
}

// Typing, or a dialog (options, leave the match, feedback) over the match.
function isElsewhere(target) {
  if (target.closest?.('input, textarea, select')) return true;
  return [...document.querySelectorAll('[aria-modal="true"]')].some((el) => inSight(el) && !el.closest('[data-id="ttcf-card-modal"]'));
}

// Android, also when the browser poses as a PC: navigator.platform still names the chip.
const onAndroid = () => /Android/i.test(navigator.userAgent) || /^Linux (?:arm|aarch)/i.test(navigator.platform);

// TV Bro and most browsers installed on an Android TV pose as a tablet or a PC, so tv-remote.js
// leaves the remote off. There, an arrow key outside a text field is a remote: it turns it on.
function wakeRemote(event) {
  const tv = window.MuchogamesTv;
  if (!tv || tv.isOn() || !/^Arrow/.test(event.key) || !onAndroid() || event.target.matches?.('input, textarea')) return;
  event.preventDefault();
  document.documentElement.classList.add('tv');
  tv.focusScreen();
}

// isBusy: the card is turning over, its buttons are those of the side going away.
export function bindKeyboard(isBusy) {
  // Control acts when released, and only if pressed alone: Ctrl + C, Ctrl + click or AltGr are no miss.
  let controlAlone = false;
  // :focus-visible cannot tell: a key press turns it on for a button last clicked with the mouse.
  let tabbed = false;
  const press = (code, event) => {
    if (isBusy() || isElsewhere(event.target)) return;
    const button = buttonFor(code);
    if (!button) return;
    event.preventDefault();
    // A button clicked earlier would take the same key.
    document.activeElement?.blur();
    button.click();
  };
  for (const type of ['pointerdown', 'wheel', 'blur']) window.addEventListener(type, () => (controlAlone = false), { passive: true });
  window.addEventListener('pointerdown', () => (tabbed = false), { passive: true });
  window.addEventListener('keydown', wakeRemote, true);
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') tabbed = true;
    if (event.key === 'Control') {
      if (!event.repeat) controlAlone = true;
      return;
    }
    controlAlone = false;
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
    // A control reached with Tab or a TV remote keeps its own Enter and Space.
    const isPress = ['Space', 'Enter', 'NumpadEnter'].includes(event.code);
    if (isPress && (window.MuchogamesTv?.isOn() || (tabbed && event.target.matches?.('button, a, summary')))) return;
    // The digits of a remote may come without a place.
    press(event.code || `Digit${event.key}`, event);
  });
  document.addEventListener('keyup', (event) => {
    if (event.key !== 'Control' || !controlAlone) return;
    controlAlone = false;
    press('Control', event);
  });
}
