// Small helpers for building and updating the page. Text always goes in as text, never as markup.

/** el('button.btn.main', { onclick, title }, 'Start') */
export function el(spec, props, ...kids) {
  const [tag, ...classes] = spec.split('.');
  const node = document.createElement(tag || 'div');
  if (classes.length) node.className = classes.join(' ');
  if (tag === 'button') node.type = 'button';
  for (const [k, v] of Object.entries(props || {})) {
    if (v === null || v === undefined) continue;
    if (k.startsWith('on') || k in node) node[k] = v;
    else node.setAttribute(k, v);
  }
  node.append(...kids.flat().filter((k) => k !== null && k !== undefined && k !== false));
  return node;
}

/** Turns trusted drawing code (never anything a player typed) into an element. */
export function drawing(markup, cls = '') {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  const node = t.content.firstElementChild;
  if (cls) node.classList.add(...cls.split(' '));
  node.setAttribute('aria-hidden', 'true');
  return node;
}

// Writing the same value again still costs the browser a style check, so these only write what is new.
export function setText(node, text) {
  const s = String(text);
  if (node.lastText === s) return;
  node.lastText = s;
  node.textContent = s;
}
export function setClass(node, name, on) {
  if (node.classList.contains(name) !== !!on) node.classList.toggle(name, !!on);
}
export function show(node, on) {
  if (node.hidden === !!on) node.hidden = !on;
}
export function setVar(node, name, value) {
  const s = String(value);
  node.lastVars ??= {};
  if (node.lastVars[name] === s) return;
  node.lastVars[name] = s;
  node.style.setProperty(name, s);
}

/** Runs a short CSS animation again from its start. */
export function replay(node, cls) {
  node.classList.remove(cls);
  void node.offsetWidth;
  node.classList.add(cls);
}

/** Keeps `box` filled with one element per item, moving and reusing the ones that are already there. */
export class List {
  constructor(box, make, update) {
    Object.assign(this, { box, make, update, rows: new Map() });
  }

  set(items) {
    const seen = new Set();
    items.forEach((item, i) => {
      seen.add(item.id);
      let row = this.rows.get(item.id);
      if (!row) this.rows.set(item.id, (row = this.make(item)));
      if (this.box.children[i] !== row.node) this.box.insertBefore(row.node, this.box.children[i] || null);
      this.update(row, item, i);
    });
    for (const [id, row] of this.rows) {
      if (seen.has(id)) continue;
      row.node.remove();
      this.rows.delete(id);
    }
  }
}

/** A row of buttons of which one is chosen. choices: [[value, label], ...] */
export function choice({ label, choices, value, onpick, cls = '' }) {
  const buttons = choices.map(([v, text]) =>
    el('button', { onclick: () => { set(v); onpick(v); }, role: 'radio' }, el('span', null, text)),
  );
  const node = el(`div.choice${cls ? `.${cls}` : ''}`, { role: 'radiogroup', 'aria-label': label }, buttons);
  let now;
  function set(v) {
    if (v === now) return;
    now = v;
    buttons.forEach((b, i) => {
      const on = choices[i][0] === v;
      b.setAttribute('aria-checked', String(on));
      setClass(b, 'on', on);
    });
  }
  set(value);
  return { node, set };
}
