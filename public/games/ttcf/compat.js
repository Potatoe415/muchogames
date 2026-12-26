// What older TV browsers lack: Samsung and LG sets up to 2023 keep the engine they were sold
// with (Chromium 85 to 94). Does nothing in an up-to-date browser. Imported first by ttcf.js.
function add(target, name, value) {
  if (!(name in target)) Object.defineProperty(target, name, { value, configurable: true, writable: true });
}

add(Array.prototype, 'at', function (i) {
  return this[i < 0 ? this.length + i : i];
});
add(Array.prototype, 'findLastIndex', function (test) {
  let i = this.length - 1;
  while (i >= 0 && !test(this[i], i, this)) i--;
  return i;
});
add(Array.prototype, 'findLast', function (test) {
  return this[this.findLastIndex(test)];
});
// shortcut: JSON data only, all the game copies; a Map or a Date would need more.
add(globalThis, 'structuredClone', (value) => JSON.parse(JSON.stringify(value)));

// Units of the stylesheets these engines drop, with the whole line: dvh, and the size of the box
// around the board or the wheel (cqw, cqh), measured here instead.
async function rewriteStyles(dvh, box) {
  for (const link of document.querySelectorAll('link[rel="stylesheet"]')) {
    let css = await (await fetch(link.href)).text();
    if (dvh) css = css.replace(/(\d)dvh/g, '$1vh');
    if (box) css = css.replace(/\b100cq([wh])/g, 'var(--box-$1)');
    const style = document.createElement('style');
    style.textContent = css;
    link.replaceWith(style);
  }
  if (!box) return;
  const measure = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      target.style.setProperty('--box-w', `${contentRect.width}px`);
      target.style.setProperty('--box-h', `${contentRect.height}px`);
    }
  });
  document.querySelectorAll('.board-area, .wheel-stage').forEach((el) => measure.observe(el));
}

if (globalThis.document) {
  const dvh = !CSS.supports('height', '1dvh');
  const box = !CSS.supports('width', '1cqw');
  if (dvh || box) rewriteStyles(dvh, box).catch(() => {});
}
