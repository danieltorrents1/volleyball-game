// Turns the shared code of the game (shared/*.js) into Luau, the language of Roblox.
//
//   cd tools/roblox && npm install && node translate.mjs [folder for the result]
//
// It knows exactly the JavaScript that shared/ is written in, and stops with a message at anything else. What differs
// between the two languages is settled like this:
//   - arrays keep starting at 0 (t[0] is the first one), so every index in the code means the same in both; JS.len(t)
//   - 0 and '' count as "no" in JavaScript but not in Luau: written out wherever a name is ever used as a number or text
//   - getters become methods get_name(); where a plain field has the same name, JS.get decides at run time
//   - null and undefined are both nil, so a list with a gap in it ends there: go through such a list by index
//   - objects are walked through in alphabetical order, Maps and Sets in the order in which things were put in
// check.mjs fights the same fights in both languages and compares every bone.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The two helpers come with npm. Whoever has not fetched them yet is told so in plain words.
const [acorn, walk] = await Promise.all([import('acorn'), import('acorn-walk')]).catch(() => {
  console.error('Two helpers are still missing. Type this once, in the folder with README.md in it:\n\n  npm install --prefix tools/roblox\n');
  process.exit(1);
});

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '../..');
const SHARED = path.join(ROOT, 'shared');

/** What a Roblox game needs. Left out: room.js (the room of the page: Roblox does that), bytes.js (see bytes.luau). */
export const MODULES = ['constants', 'math3', 'rig', 'weapons', 'injury', 'anatomy', 'gear', 'wear', 'cast', 'grind', 'life', 'intent', 'pose', 'gait', 'physics', 'fall', 'box', 'town', 'maps', 'fighter', 'sim', 'protocol', 'bots', 'regulars', 'ring', 'cage', 'scoreboard', 'trade', 'wander', 'puppet', 'crowd', 'onlookers', 'fox', 'jobs', 'crews', 'word', 'streets', 'blocks', 'words', 'hud', 'counters', 'indoors', 'phone', 'meet', 'boards', 'awards', 'match', 'news', 'progress', 'skeleton', 'grip', 'touch', 'landing', 'wounds', 'strike', 'contact', 'figure', 'drill'];
const BY_HAND = ['bytes'];
/** What else a place needs (place.mjs): the parts of the page that know nothing about browsers. Paths from the top of the project. */
export const CLIENT = ['client/net/timeline.js', 'client/audio/timing.js', 'client/audio/reactions.js', 'client/audio/district.js', 'client/audio/loops.js', 'client/audio/ears.js', 'client/audio/commentary.js', 'client/camera.js', 'client/lock.js', 'client/pilot.js', 'client/input/aim.js', 'client/input/mark.js', 'client/input/strokes.js', 'client/prompts.js', 'client/verdict.js', 'client/street/walk.js', 'client/street/outing.js', 'client/street/extras.js', 'client/render/arenas/town-statue-pose.js', 'client/street/bando.js', 'client/render/people/sleeves.js', 'client/render/blood/brush.js', 'tools/people/flesh.mjs'];

const RESERVED = new Set('and break do else elseif end false for function if in local nil not or repeat return then true until while continue type export math table string bit32 buffer next select error pcall assert require script setmetatable getmetatable rawget print tostring tonumber JS self'.split(' '));
const KEYWORDS = new Set('and break do else elseif end false for function if in local nil not or repeat return then true until while'.split(' '));
/** Methods of arrays and strings: functions of the runtime, called with the array as the first argument. */
const BUILT_IN = new Set('push pop shift map filter forEach slice splice find findLast findIndex findLastIndex some every sort includes indexOf reduce join fill flatMap at concat keys subarray reverse startsWith endsWith toLowerCase toUpperCase trim replace split'.split(' '));
const MATH = { floor: 'math.floor', ceil: 'math.ceil', abs: 'math.abs', sqrt: 'math.sqrt', sin: 'math.sin', cos: 'math.cos', tan: 'math.tan', atan2: 'math.atan2', acos: 'math.acos', asin: 'math.asin', atan: 'math.atan', exp: 'math.exp', log: 'math.log', max: 'math.max', min: 'math.min', sign: 'math.sign', round: 'JS.round', hypot: 'JS.hypot', trunc: 'JS.trunc', pow: 'math.pow' };
const BITS = { '&': 'bit32.band', '|': 'bit32.bor', '^': 'bit32.bxor', '<<': 'bit32.lshift' };
const LEVEL = { or: 1, and: 2, '==': 3, '..': 4, '+': 5, '*': 6, unary: 7, '^': 8, atom: 9 };
const NUMBERS = new Set(['-', '*', '/', '%', '**', '&', '|', '^', '<<', '>>', '>>>']);
const COMPARES = new Set(['<', '>', '<=', '>=', '===', '!==', '==', '!=']);

/** A Uint8ClampedArray clamps and rounds what is written into it, a table does not: whoever uses such a list in Luau does that himself. */
const TYPED = /^(Float32|Float64|Uint8|Uint8Clamped|Uint16|Int16|Int32)Array$/;
/** 'tools/people/flesh.mjs' is the module `flesh`. */
const named = (file) => path.basename(file).replace(/\.m?js$/, '');

class Unsupported extends Error {}

/**
 * The entries of tables like `const REACTIONS = { step: (s, e) => ... }` that are only ever looked up, as in `REACTIONS[e.k]?.(s, e)`:
 * nobody calls them by name, so they cannot be mistaken for a method of the same name.
 */
function lookedUp(ast) {
  const tables = new Map();
  for (const d of ast.body.flatMap((n) => (n.type === 'VariableDeclaration' ? n.declarations : []))) {
    if (d.id.type === 'Identifier' && d.init?.type === 'ObjectExpression') tables.set(d.id.name, d.init.properties);
  }
  walk.ancestor(ast, {
    Identifier(n, _, up) {
      const by = up[up.length - 2];
      if (!(by.type === 'MemberExpression' && by.computed && by.object === n)) tables.delete(n.name);
    },
  });
  return new Set([...tables.values()].flat());
}

/** Reads all modules and collects what can only be known from all of them together. */
export function readAll(names = MODULES) {
  const files = names.map((which) => {
    const name = named(which);
    const where = which === name ? path.join(SHARED, `${name}.js`) : path.resolve(ROOT, which);
    const text = readFileSync(where, 'utf8');
    const comments = [];
    const ast = acorn.parse(text, { ecmaVersion: 2023, sourceType: 'module', locations: true, onComment: comments });
    return { name, text, ast, comments, from: path.relative(ROOT, where).split(path.sep).join('/') };
  });
  const known = { methods: new Set(), getters: new Set(), plain: new Set(), functions: new Set(), numeric: new Set(), typed: new Set() };
  const nameOf = (n) => (n.type === 'Identifier' || n.type === 'PrivateIdentifier' ? n.name : n.type === 'Literal' ? String(n.value) : null);
  const target = (n) => (n.type === 'Identifier' ? n.name : n.type === 'MemberExpression' && !n.computed ? n.property.name : null);
  const numeric = (n) => {
    const name = n && target(n.type === 'ChainExpression' ? n.expression : n.type === 'CallExpression' ? n.callee : n);
    if (name) known.numeric.add(name);
  };
  const isNumber = (n) => n && ((n.type === 'Literal' && (typeof n.value === 'number' || typeof n.value === 'string')) || n.type === 'TemplateLiteral' || (n.type === 'BinaryExpression' && !COMPARES.has(n.operator)) || (n.type === 'UnaryExpression' && '-+~'.includes(n.operator)) || (n.type === 'ConditionalExpression' && (isNumber(n.consequent) || isNumber(n.alternate))) || (n.type === 'LogicalExpression' && (isNumber(n.left) || isNumber(n.right))) || (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.name === 'Math'));
  const given = (to, value) => {
    if (to && isNumber(value)) numeric(to);
    if (to && value?.type === 'NewExpression' && TYPED.test(value.callee.name) && target(to)) known.typed.add(target(to));
  };
  const method = (n) => {
    if (n.kind === 'get') known.getters.add(n.key.name);
    else if (n.key.type !== 'PrivateIdentifier' && !n.static) known.methods.add(n.key.name);
  };
  // What is written by hand in Luau is not translated, but its methods have to be called as such.
  for (const name of BY_HAND) {
    walk.simple(acorn.parse(readFileSync(path.join(SHARED, `${name}.js`), 'utf8'), { ecmaVersion: 2023, sourceType: 'module' }), { MethodDefinition: method });
  }
  for (const { ast } of files) {
    const looked = lookedUp(ast);
    walk.full(ast, (n) => {
      if (n.type === 'MethodDefinition') method(n);
      if (n.type === 'Property' && !n.computed) {
        const name = nameOf(n.key);
        known.plain.add(name);
        if (/Function/.test(n.value.type) && !looked.has(n)) known.functions.add(name);
        if (isNumber(n.value) || (n.value.type === 'AssignmentPattern' && isNumber(n.value.right))) known.numeric.add(name);
      } else if (n.type === 'AssignmentExpression') {
        const name = target(n.left);
        if (n.left.type === 'MemberExpression' && name) known.plain.add(name);
        if (/^[-+*/%&|^<>]/.test(n.operator) && !/^(\|\||&&)/.test(n.operator)) numeric(n.left);
        else given(n.left, n.right);
      } else if (n.type === 'VariableDeclarator') given(n.id, n.init);
      else if (n.type === 'AssignmentPattern') given(n.left, n.right);
      else if (n.type === 'UpdateExpression') numeric(n.argument);
      else if (n.type === 'UnaryExpression' && '-+~'.includes(n.operator)) numeric(n.argument);
      else if (n.type === 'BinaryExpression') {
        const other = (a, b) => (/^[=!]/.test(n.operator) ? isNumber(b) && numeric(a) : numeric(a));
        other(n.left, n.right);
        other(n.right, n.left);
      }
    });
    // Functions that give back a number.
    walk.fullAncestor(ast, (n, _, up) => {
      if (n.type !== 'ReturnStatement' || !isNumber(n.argument)) return;
      const f = up.findLast((a) => /Function/.test(a.type));
      const holder = up[up.indexOf(f) - 1];
      const name = f?.id?.name || holder?.key?.name || holder?.id?.name;
      if (name) known.numeric.add(name);
    });
  }
  const twice = [...known.methods].filter((name) => known.functions.has(name));
  if (twice.length) throw new Unsupported(`methods of a class and also functions in a plain object, so nobody can tell which is meant: ${twice.join(', ')}`);
  return { files, known };
}

/** The Luau text of one module. */
export function translate(file, known) {
  return new Writer(file, known).module();
}

class Writer {
  constructor({ name, text, ast, comments, from = `shared/${name}.js` }, known) {
    Object.assign(this, { name, text, ast, comments, known, from });
    this.out = [];
    this.depth = 0;
    this.count = 0;
    this.loops = [];
    this.said = 0; // comments before this position have been written
  }

  fail(n, why) {
    throw new Unsupported(`${this.from}:${n.loc.start.line}: ${why}: ${this.text.slice(n.start, n.end).split('\n')[0].slice(0, 90)}`);
  }

  line(s) {
    this.out.push(s ? '\t'.repeat(this.depth) + s : '');
  }

  indent(f) {
    this.depth++;
    f();
    this.depth--;
  }

  temp() {
    return `t${++this.count}`;
  }

  /** Writes the comments that stand in front of a node. */
  remarks(n) {
    for (const c of this.comments) {
      if (c.start < this.said || c.end > n.start) continue;
      this.said = c.end;
      for (const l of c.value.replace(/^\*?\s?/, '').split('\n')) this.line(`-- ${l.replace(/^\s*\*?\s?/, '').trimEnd()}`.trimEnd());
    }
  }

  // ---------------------------------------------------------------- names

  id(name) {
    return RESERVED.has(name) ? `${name}_` : name.replace(/\$/g, '_S');
  }

  /** `.name`, or `["name"]` where Luau has other plans for the word. */
  dot(name) {
    return KEYWORDS.has(name) || !/^[A-Za-z_]\w*$/.test(name) ? `[${this.string(name)}]` : `.${name}`;
  }

  /** A method may not be called like a word of Luau: s:end() cannot be written. */
  method(name) {
    return KEYWORDS.has(name) ? `${name}_` : name;
  }

  key(n) {
    return n.type === 'PrivateIdentifier' ? `_${n.name}` : n.name;
  }

  string(s) {
    return `"${s.replace(/[\\"]/g, '\\$&').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t').replace(/\0/g, '\\0')}"`;
  }

  // ---------------------------------------------------------------- modules

  module() {
    const top = [];
    const exported = [];
    const imports = [];
    for (const n of this.ast.body) {
      if (n.type === 'ImportDeclaration') imports.push(n);
      else if (n.type === 'ExportNamedDeclaration' && n.declaration) {
        n.declaration.exported = true;
        n.declaration.start = n.start;
        top.push(n.declaration);
        for (const name of namesOf(n.declaration)) exported.push(name);
      } else if (n.type === 'ExportNamedDeclaration' && n.source) {
        imports.push({ ...n, again: true });
        for (const s of n.specifiers) exported.push(s.exported.name);
      } else if (n.type === 'ExportNamedDeclaration') for (const s of n.specifiers) exported.push(s.exported.name);
      else top.push(n);
    }
    const first = this.ast.body[0];
    this.line('--!nocheck');
    this.line('--!native');
    this.line('--!optimize 2');
    this.line(`-- Made from ${this.from} by tools/roblox/translate.mjs. Change it there, not here.`);
    if (first) this.remarks(first);
    this.line('local JS = require(script.Parent.runtime)');
    for (const n of imports) {
      const from = named(n.source.value);
      const all = `M_${from}`;
      this.line(`local ${all} = require(script.Parent${this.dot(from)})`);
      const pairs = n.specifiers.map((s) => (n.again ? [s.local.name, s.exported.name] : [s.imported.name, s.local.name]));
      if (pairs.length) this.line(`local ${pairs.map((p) => this.id(p[1])).join(', ')} = ${pairs.map((p) => all + this.dot(p[0])).join(', ')}`);
    }
    this.line('');

    // Functions are there before anything runs, and may speak of what is only declared further down.
    const functions = top.filter((n) => n.type === 'FunctionDeclaration');
    const rest = top.filter((n) => n.type !== 'FunctionDeclaration');
    const simple = [];
    const later = [];
    for (const n of rest) (n.type === 'VariableDeclaration' && n.kind === 'const' && !later.length && this.calm(n, top) ? simple : later).push(n);
    const ahead = [...functions, ...later].flatMap(namesOf);
    for (const n of simple) this.statement(n);
    for (let i = 0; i < ahead.length; i += 12) this.line(`local ${ahead.slice(i, i + 12).map((x) => this.id(x)).join(', ')}`);
    this.topLevel = new Set(ahead);
    const said = this.said;
    for (const n of functions) {
      this.said = n.start - 600 > said ? this.before(n) : said;
      this.line('');
      this.statement(n);
    }
    this.said = said;
    const spoken = new Set(functions.map((n) => n.start));
    for (const n of later) {
      this.said = Math.max(this.said, this.before(n, spoken));
      if (n.type === 'ClassDeclaration') this.line('');
      this.statement(n);
    }
    this.line('');
    this.line('return {');
    this.indent(() => exported.forEach((name) => this.line(`${name} = ${this.id(name)},`)));
    this.line('}');
    return `${this.out.join('\n').replace(/\n{3,}/g, '\n\n')}\n`;
  }

  /** Where the statement in front of this one ended: comments after that belong to this one. */
  before(n) {
    let end = 0;
    for (const m of this.ast.body) if (m.end <= n.start && m.start !== n.start) end = Math.max(end, m.end);
    return end;
  }

  /** Can this be worked out before any function of the module exists? */
  calm(n, top) {
    const own = new Set(top.flatMap((t) => (t.type === 'FunctionDeclaration' || t.type === 'ClassDeclaration' ? namesOf(t) : [])));
    let ok = true;
    const mine = new Set(namesOf(n));
    const after = new Set(top.filter((t) => t.start > n.start).flatMap(namesOf));
    walk.full(n, (m) => {
      if (m.type === 'Identifier' && (own.has(m.name) || (after.has(m.name) && !mine.has(m.name)))) ok = false;
    });
    return ok;
  }

  // ---------------------------------------------------------------- statements

  block(n) {
    this.indent(() => {
      for (const s of n.type === 'BlockStatement' ? n.body : [n]) this.statement(s);
    });
  }

  /** Has the last line written made anything after it impossible? */
  get finished() {
    return /^\t*(return\b|break$|continue$)/.test(this.out[this.out.length - 1] || '');
  }

  statement(n) {
    this.remarks(n);
    const f = this[n.type];
    if (!f) this.fail(n, `${n.type} is not used in shared/`);
    f.call(this, n);
  }

  EmptyStatement() {}

  BlockStatement(n) {
    this.line('do');
    this.block(n);
    this.line('end');
  }

  ExpressionStatement({ expression: n }) {
    this.effect(n);
  }

  /** An expression that only matters for what it does. */
  effect(n) {
    if (n.type === 'AssignmentExpression') return void this.assign(n, false);
    if (n.type === 'UpdateExpression') return this.line(`${this.place(n.argument)} ${n.operator[0]}= 1`);
    if (n.type === 'SequenceExpression') return n.expressions.forEach((e) => this.effect(e));
    if (n.type === 'LogicalExpression' && n.operator !== '??') {
      this.line(`if ${n.operator === '&&' ? this.yes(n.left) : this.no(n.left)} then`);
      this.indent(() => this.effect(n.right));
      return this.line('end');
    }
    if (n.type === 'ConditionalExpression') {
      this.line(`if ${this.yes(n.test)} then`);
      this.indent(() => this.effect(n.consequent));
      this.line('else');
      this.indent(() => this.effect(n.alternate));
      return this.line('end');
    }
    const inner = n.type === 'ChainExpression' ? n.expression : n;
    if (inner.type !== 'CallExpression' && inner.type !== 'NewExpression') this.fail(n, 'this does nothing');
    if (n.type === 'ChainExpression') {
      const short = this.optional(inner);
      if (short) {
        this.line(`if ${short.test} then`);
        this.indent(() => this.line(short.code));
        return this.line('end');
      }
    }
    const code = this.value(n);
    this.line(/^[\w.:[\]"]+\(/.test(code) ? code : `local _ = ${code}`);
  }

  VariableDeclaration(n) {
    for (const d of n.declarations) {
      const global = this.depth === 0 && this.topLevel?.has(d.id.name);
      if (d.id.type === 'Identifier') {
        const name = this.id(d.id.name);
        if (d.init) {
          const code = this.value(d.init);
          this.line(`${global ? '' : 'local '}${name} = ${code}`);
        } else if (!global) this.line(`local ${name}`);
      } else this.unpack(d.id, this.value(d.init), true);
    }
  }

  /** Takes an array or object apart. fresh: into new locals. */
  unpack(pattern, from, fresh) {
    const local = fresh && !(this.depth === 0 && this.topLevel) ? 'local ' : '';
    let source = from;
    const parts = pattern.type === 'ArrayPattern' ? pattern.elements.map((e, i) => e && [e, `[${i}]`]).filter(Boolean) : pattern.properties.map((p) => (p.type === 'RestElement' ? this.fail(p, 'the rest of an object') : [p.value, p.key.name]));
    if (!/^[\w.]+$/.test(from) || parts.length > 1 && /\./.test(from)) {
      source = this.temp();
      this.line(`local ${source} = ${from}`);
    }
    const get = (key) => (key[0] === '[' ? source + key : this.read(source, key));
    const simple = parts.filter(([e]) => e.type === 'Identifier');
    if (simple.length) this.line(`${local}${simple.map(([e]) => (fresh ? this.id(e.name) : this.place(e))).join(', ')} = ${simple.map(([, k]) => get(k)).join(', ')}`);
    for (const [e, k] of parts) {
      if (e.type === 'Identifier') continue;
      if (e.type === 'AssignmentPattern') {
        const name = e.left.type === 'Identifier' ? this.id(e.left.name) : this.temp();
        this.line(`${e.left.type === 'Identifier' ? local : 'local '}${name} = ${get(k)}`);
        this.line(`if ${name} == nil then`);
        this.indent(() => {
          const code = this.value(e.right);
          this.line(`${name} = ${code}`);
        });
        this.line('end');
        if (e.left.type !== 'Identifier') this.unpack(e.left, name, fresh);
      } else if (e.type === 'MemberExpression') this.line(`${this.place(e)} = ${get(k)}`);
      else this.unpack(e, get(k), fresh);
    }
  }

  FunctionDeclaration(n) {
    const name = this.id(n.id.name);
    const ahead = this.depth === 0 && this.topLevel?.has(n.id.name);
    this.line(ahead ? `function ${name}(${this.params(n)})` : `local function ${name}(${this.params(n)})`);
    this.body(n);
    this.line('end');
  }

  params(n) {
    return n.params.map((p) => {
      if (p.type === 'RestElement') return '...';
      const q = p.type === 'AssignmentPattern' ? p.left : p;
      if (q.type === 'Identifier') return this.id(q.name);
      q.temp = this.temp();
      return q.temp;
    }).join(', ');
  }

  /** The inside of a function: defaults and destructured parameters first. */
  body(n, first = null) {
    const loops = this.loops;
    this.loops = [];
    this.indent(() => {
      first?.();
      for (const p of n.params) {
        if (p.type === 'RestElement') {
          this.line(`local ${this.id(p.argument.name)} = JS.list(...)`);
          continue;
        }
        const q = p.type === 'AssignmentPattern' ? p.left : p;
        const name = q.type === 'Identifier' ? this.id(q.name) : q.temp;
        if (p.type === 'AssignmentPattern' && p.right.value !== null) {
          this.line(`if ${name} == nil then`);
          this.indent(() => {
            const code = this.value(p.right);
            this.line(`${name} = ${code}`);
          });
          this.line('end');
        }
        if (q.type !== 'Identifier') this.unpack(q, name, true);
      }
      if (n.body.type === 'BlockStatement') for (const s of n.body.body) this.statement(s);
      else if (n.body.type === 'AssignmentExpression' || n.body.type === 'UpdateExpression') this.effect(n.body);
      else {
        const code = this.value(n.body);
        this.line(`return ${code}`);
      }
    });
    this.loops = loops;
  }

  ReturnStatement(n) {
    if (!n.argument) return this.line('return');
    // `return void`: a call for its own sake
    const code = this.value(n.argument);
    this.line(`return ${code}`);
  }

  ThrowStatement(n) {
    this.line(`error(${n.argument.type === 'NewExpression' ? this.value(n.argument.arguments[0]) : this.value(n.argument)})`);
  }

  IfStatement(n, word = 'if') {
    const code = this.yes(n.test);
    this.line(`${word} ${code} then`);
    this.block(n.consequent);
    const other = n.alternate;
    if (other?.type === 'IfStatement' && !this.hoists(other.test)) {
      this.remarks(other);
      return this.IfStatement(other, 'elseif');
    }
    if (other) {
      this.line('else');
      this.block(other);
    }
    this.line('end');
  }

  /** Would this expression need statements of its own in front? as: whether it is wanted as a `value` or only as a condition, which can do with less. */
  hoists(n, as = 'yes') {
    const kept = [this.out, this.count, this.said];
    this.out = [];
    this[as](n);
    const some = this.out.length > 0;
    [this.out, this.count, this.said] = kept;
    return some;
  }

  ForStatement(n) {
    if (this.counted(n)) return;
    this.line('do');
    this.indent(() => {
      if (n.init) n.init.type === 'VariableDeclaration' ? this.VariableDeclaration(n.init) : this.effect(n.init);
      this.while(n.test, n.body, n.update);
    });
    this.line('end');
  }

  /** `for (let i = a; i < b; i++)` where nobody meddles with i or b: a numeric loop. */
  counted({ init, test, update, body }) {
    if (init?.type !== 'VariableDeclaration' || !test || !update || test.type !== 'BinaryExpression' || test.left.type !== 'Identifier') return false;
    const d = init.declarations.find((x) => x.id.name === test.left.name);
    if (!d || !['<', '<=', '>', '>='].includes(test.operator)) return false;
    const name = d.id.name;
    let step = null;
    if (update.type === 'UpdateExpression' && update.argument.name === name) step = update.operator === '++' ? 1 : -1;
    if (update.type === 'AssignmentExpression' && update.left.name === name && /^[-+]=$/.test(update.operator) && update.right.type === 'Literal') step = update.operator === '+=' ? update.right.value : -update.right.value;
    if (step === null || step > 0 !== (test.operator[0] === '<')) return false;
    // Below, `<` becomes `<=` one less. That only holds in whole numbers; anything else stays the loop it is.
    const half = (m) => (m.type === 'Literal' ? !Number.isInteger(m.value) : m.type === 'BinaryExpression' && (m.operator === '/' || half(m.left) || half(m.right)));
    if (!Number.isInteger(step) || half(d.init) || half(test.right)) return false;
    if (/length|\(/.test(this.text.slice(test.right.start, test.right.end)) && !this.steady(test.right, body)) return false;
    let calm = true;
    const limits = new Set();
    walk.full(test.right, (m) => m.type === 'Identifier' && limits.add(m.name));
    walk.full(body, (m) => {
      const to = m.type === 'AssignmentExpression' ? m.left : m.type === 'UpdateExpression' ? m.argument : null;
      if (!to) return;
      walk.full(to, (k) => {
        if (k.type === 'Identifier' && (k.name === name || (limits.has(k.name) && to.type !== 'MemberExpression'))) calm = calm && to.type === 'MemberExpression' && k.name === name;
      });
      if (to.type === 'MemberExpression' && !to.computed && limits.has(to.property.name)) calm = false;
    });
    if (!calm) return false;
    for (const other of init.declarations) if (other !== d) this.VariableDeclaration({ declarations: [other] });
    const from = this.value(d.init);
    let to = this.value(test.right);
    if (test.operator === '<') to = test.right.type === 'Literal' ? String(test.right.value - 1) : `${this.wrap(to, test.right, LEVEL['+'])} - 1`;
    if (test.operator === '>') to = test.right.type === 'Literal' ? String(test.right.value + 1) : `${this.wrap(to, test.right, LEVEL['+'])} + 1`;
    this.line(`for ${this.id(name)} = ${from}, ${to}${step === 1 ? '' : `, ${step}`} do`);
    this.loops.push(null);
    this.block(body);
    this.loops.pop();
    this.line('end');
    return true;
  }

  /** Is the length that ends a loop the same all through it? */
  steady(limit, body) {
    if (limit.type !== 'MemberExpression' || limit.property.name !== 'length') return false;
    const whose = this.text.slice(limit.object.start, limit.object.end);
    return !new RegExp(`${whose.replace(/[.*+?^$()[\]{}|\\]/g, '\\$&')}(\\.(push|pop|shift|splice|length =)| =[^=])`).test(this.text.slice(body.start, body.end)) && !/this\.#?\w+\(|\w+\(/.test(whose);
  }

  WhileStatement(n) {
    this.while(n.test, n.body, null);
  }

  while(test, body, update) {
    if (!test || this.hoists(test)) {
      this.line('while true do');
      if (test) this.indent(() => this.line(`if ${this.no(test)} then break end`));
    } else this.line(`while ${this.yes(test)} do`);
    this.loops.push(update);
    this.block(body);
    this.loops.pop();
    if (update && !this.finished) this.indent(() => this.effect(update));
    this.line('end');
  }

  DoWhileStatement(n) {
    this.line('repeat');
    this.loops.push(null);
    this.block(n.body);
    this.loops.pop();
    this.line(`until ${this.no(n.test)}`);
  }

  ForOfStatement(n) {
    const { id } = n.left.declarations[0];
    const code = this.value(n.right);
    const name = id.type === 'Identifier' ? this.id(id.name) : this.temp();
    this.line(`for _, ${name} in JS.each(${code}) do`);
    this.loops.push(null);
    this.indent(() => {
      if (id.type !== 'Identifier') this.unpack(id, name, true);
      for (const s of n.body.type === 'BlockStatement' ? n.body.body : [n.body]) this.statement(s);
    });
    this.loops.pop();
    this.line('end');
  }

  ForInStatement(n) {
    const code = this.value(n.right);
    this.line(`for _, ${this.id(n.left.declarations[0].id.name)} in JS.each(JS.keysOf(${code})) do`);
    this.loops.push(null);
    this.block(n.body);
    this.loops.pop();
    this.line('end');
  }

  BreakStatement() {
    this.line('break');
  }

  ContinueStatement() {
    const update = this.loops[this.loops.length - 1];
    if (update) this.effect(update);
    this.line('continue');
  }

  ClassDeclaration(n) {
    if (n.superClass) this.fail(n, 'classes stand alone in shared/');
    const name = this.id(n.id.name);
    this.line(`${this.topLevel?.has(n.id.name) && this.depth === 0 ? '' : 'local '}${name} = {}`);
    this.line(`${name}.__index = ${name}`);
    const fields = n.body.body.filter((m) => m.type === 'PropertyDefinition');
    const make = n.body.body.find((m) => m.kind === 'constructor');
    this.line('');
    this.line(`function ${name}.new(...)`);
    this.indent(() => {
      this.line(`local self = setmetatable({}, ${name})`);
      if (make || fields.length) this.line('self:_init(...)');
      this.line('return self');
    });
    this.line('end');
    const start = () => fields.forEach((f) => this.line(`self${this.dot(this.key(f.key))} = ${f.value ? this.value(f.value) : 'nil'}`));
    if (!make && fields.length) {
      this.line('');
      this.line(`function ${name}:_init()`);
      this.indent(start);
      this.line('end');
    }
    for (const m of n.body.body) {
      if (m.type === 'PropertyDefinition') continue;
      if (m.type !== 'MethodDefinition' || (m.static && m.kind !== 'method')) this.fail(m, 'only methods and fields');
      this.line('');
      this.remarks(m);
      const own = m.kind === 'constructor' ? '_init' : m.kind === 'get' ? `get_${this.key(m.key)}` : m.kind === 'set' ? `set_${this.key(m.key)}` : this.method(this.key(m.key));
      this.line(`function ${name}${m.static ? '.' : ':'}${own}(${this.params(m.value)})`);
      this.body(m.value, m === make ? start : null);
      this.line('end');
    }
  }

  // ---------------------------------------------------------------- assignments

  /** The left side of an assignment. */
  place(n) {
    if (n.type === 'Identifier') return this.id(n.name);
    if (n.type !== 'MemberExpression') this.fail(n, 'cannot be assigned to');
    const o = this.wrap(this.value(n.object), n.object, LEVEL.atom);
    if (n.computed) return `${o}[${this.value(n.property)}]`;
    return o + this.dot(this.key(n.property));
  }

  /** wanted: is the assigned value used afterwards? Then it is returned as code. */
  assign(n, wanted) {
    const { left, right, operator: op } = n;
    if (left.type === 'ArrayPattern' && right.type === 'ArrayExpression' && !wanted && left.elements.length === right.elements.length) {
      const values = right.elements.map((e) => this.value(e));
      this.line(`${left.elements.map((e) => this.place(e)).join(', ')} = ${values.join(', ')}`);
      return null;
    }
    if (left.type === 'ArrayPattern' || left.type === 'ObjectPattern') {
      if (wanted) this.fail(n, 'taken apart and used at once');
      this.unpack(left, this.value(right), false);
      return null;
    }
    if (left.type === 'MemberExpression' && !left.computed && left.property.name === 'length') {
      const o = this.value(left.object);
      const code = right.type === 'AssignmentExpression' ? this.assign(right, true) : this.value(right);
      this.line(`JS.cut(${o}, ${code})`);
      return wanted ? code : null;
    }
    // One place, worked out once.
    let to = this.place(left);
    if (wanted && /[([]/.test(to) && left.type === 'MemberExpression') {
      const o = this.temp();
      this.line(`local ${o} = ${this.value(left.object)}`);
      if (left.computed) {
        const k = this.temp();
        this.line(`local ${k} = ${this.value(left.property)}`);
        to = `${o}[${k}]`;
      } else to = o + this.dot(this.key(left.property));
    }
    if (op === '=') {
      const code = right.type === 'AssignmentExpression' ? this.assign(right, true) : this.value(right);
      this.line(`${to} = ${code}`);
      return wanted ? (/^[\w.]+$|^-?[\d.]+$|^"[^"]*"$/.test(code) ? code : to) : null;
    }
    if (op === '||=' || op === '??=' || op === '&&=') {
      const test = op === '??=' ? `${to} == nil` : op === '||=' ? this.no(left, to) : this.yes(left, to);
      this.line(`if ${test} then`);
      this.indent(() => {
        const code = this.value(right);
        this.line(`${to} = ${code}`);
      });
      this.line('end');
      return wanted ? to : null;
    }
    const plain = op.slice(0, -1);
    const code = this.value(right);
    if ((plain === '+' && !this.isText(left) && !this.isText(right)) || plain === '-' || plain === '*' || plain === '/') this.line(`${to} ${plain}= ${code}`);
    else if (plain === '+') this.line(`${to} ..= ${code}`);
    else this.line(`${to} = ${this.binary(plain, to, code, left, right)}`);
    return wanted ? to : null;
  }

  // ---------------------------------------------------------------- yes or no

  /** What is known about the value of an expression: 'bool', 'number', 'text', 'thing' (table, function or nil) or null. */
  sort(n) {
    switch (n.type) {
      case 'Literal': return typeof n.value === 'boolean' ? 'bool' : typeof n.value === 'number' ? 'number' : n.value === null ? 'thing' : 'text';
      case 'TemplateLiteral': return 'text';
      case 'ArrayExpression': case 'ObjectExpression': case 'NewExpression': case 'ArrowFunctionExpression': case 'FunctionExpression': case 'ThisExpression': return 'thing';
      case 'BinaryExpression': return COMPARES.has(n.operator) || n.operator === 'in' ? 'bool' : NUMBERS.has(n.operator) ? 'number' : this.isText(n) ? 'text' : 'number';
      case 'UnaryExpression': return n.operator === '!' ? 'bool' : n.operator === 'typeof' ? 'text' : 'number';
      case 'UpdateExpression': return 'number';
      case 'LogicalExpression': {
        const [a, b] = [this.sort(n.left), this.sort(n.right)];
        return a === b || (a === 'bool' && b === 'thing') || (a === 'thing' && b === 'bool') ? b : null;
      }
      case 'ConditionalExpression': {
        const [a, b] = [this.sort(n.consequent), this.sort(n.alternate)];
        return a === b ? a : null;
      }
      case 'AssignmentExpression': return n.operator === '=' ? this.sort(n.right) : null;
      case 'ChainExpression': return this.sort(n.expression);
      case 'Identifier': return n.name === 'undefined' ? 'thing' : n.name === 'Infinity' ? 'number' : this.known.numeric.has(n.name) ? null : 'thing';
      case 'MemberExpression':
        if (n.computed) return null;
        if (n.property.name === 'length') return 'number';
        return this.known.numeric.has(n.property.name) ? null : 'thing';
      case 'CallExpression': {
        const c = n.callee;
        if (c.type === 'MemberExpression' && !c.computed) {
          if (c.object.name === 'Math') return 'number';
          if (['some', 'every', 'includes', 'has', 'startsWith', 'isInteger', 'isArray', 'hasOwn'].includes(c.property.name)) return 'bool';
          if (['map', 'filter', 'slice', 'splice'].includes(c.property.name)) return 'thing';
          if (['find', 'pop', 'shift', 'get', 'at', 'findLast'].includes(c.property.name)) return null;
          return this.known.numeric.has(c.property.name) ? null : 'thing';
        }
        return c.type === 'Identifier' && !this.known.numeric.has(c.name) ? 'thing' : null;
      }
      default: return null;
    }
  }

  isText(n) {
    if (n.type === 'Literal') return typeof n.value === 'string';
    if (n.type === 'TemplateLiteral') return true;
    if (n.type === 'BinaryExpression' && n.operator === '+') return this.isText(n.left) || this.isText(n.right);
    return n.type === 'ConditionalExpression' && (this.isText(n.consequent) || this.isText(n.alternate));
  }

  /** As a condition. */
  yes(n, code = null) {
    if (n.type === 'UnaryExpression' && n.operator === '!') return this.no(n.argument);
    if (n.type === 'LogicalExpression' && n.operator !== '??') {
      if (!this.hoists(n.right)) {
        const word = n.operator === '&&' ? 'and' : 'or';
        const side = (m) => {
          const c = this.yes(m);
          const inner = m.type === 'LogicalExpression' && m.operator !== '??' && m.operator !== n.operator;
          return inner || /^if /.test(c) ? `(${c})` : c;
        };
        return `${side(n.left)} ${word} ${side(n.right)}`;
      }
    }
    const what = this.sort(n);
    const v = code ?? this.value(n);
    if (what === 'bool' || what === 'thing') return this.wrap(v, n, LEVEL['==']);
    if (what === 'number') return `${this.wrap(v, n, LEVEL['..'])} ~= 0`;
    if (what === 'text') return `${this.wrap(v, n, LEVEL['..'])} ~= ""`;
    return `JS.yes(${v})`;
  }

  no(n, code = null) {
    if (n.type === 'UnaryExpression' && n.operator === '!') return this.yes(n.argument);
    const what = n.type === 'LogicalExpression' ? null : this.sort(n);
    if (n.type === 'BinaryExpression' && (n.operator === '===' || n.operator === '!==')) return this.value({ ...n, operator: n.operator === '===' ? '!==' : '===' });
    if (what === 'number') return `${this.wrap(code ?? this.value(n), n, LEVEL['..'])} == 0`;
    const v = this.yes(n, code);
    return /^[\w.]+$|^[\w.:]+\([^()]*\)$/.test(v) ? `not ${v}` : `not (${v})`;
  }

  // ---------------------------------------------------------------- values

  /** Brackets round `code` if the node binds less tightly than `level`. */
  wrap(code, n, level) {
    return this.level(n, code) < level ? `(${code})` : code;
  }

  level(n, code) {
    if (/^if /.test(code)) return 0;
    if (/^"/.test(code) && n.type === 'Literal') return LEVEL.atom - 1;
    if (/^[\w.:]+$/.test(code)) return LEVEL.atom;
    if (/^[\w.:[\]]+\(.*\)$/.test(code) && balanced(code)) return LEVEL.atom;
    switch (n.type) {
      case 'Literal': return code[0] === '-' ? LEVEL.unary : LEVEL.atom;
      case 'UnaryExpression': return n.operator === '!' && !/^not (\(.*\)|[\w.:]+(\([^()]*\))?)$/.test(code) ? 0 : LEVEL.unary;
      case 'BinaryExpression':
        if (COMPARES.has(n.operator)) return LEVEL['=='];
        if (n.operator === '+') return this.isText(n) ? LEVEL['..'] : LEVEL['+'];
        if (n.operator === '-') return LEVEL['+'];
        if (n.operator === '*' || n.operator === '/' || n.operator === '>>') return LEVEL['*'];
        if (n.operator === '**') return LEVEL['^'];
        return LEVEL.atom;
      case 'LogicalExpression': return n.operator === '||' ? LEVEL.or : n.operator === '&&' ? LEVEL.and : 0;
      case 'ConditionalExpression': return 0;
      case 'ArrayExpression': case 'ObjectExpression': case 'ArrowFunctionExpression': case 'FunctionExpression': return LEVEL.atom - 1;
      default: return LEVEL.atom;
    }
  }

  value(n) {
    const f = this[`_${n.type}`];
    if (!f) this.fail(n, `${n.type} is not used in shared/`);
    return f.call(this, n);
  }

  _Literal(n) {
    if (n.regex) this.fail(n, 'a regular expression');
    if (n.value === null) return 'nil';
    if (typeof n.value === 'string') return this.string(n.value);
    if (typeof n.value === 'number') return n.raw.startsWith('.') ? `0${n.raw}` : n.raw;
    return String(n.value);
  }

  _Identifier(n) {
    if (n.name === 'undefined') return 'nil';
    if (n.name === 'Infinity') return 'math.huge';
    if (n.name === 'NaN') return '(0 / 0)';
    return this.id(n.name);
  }

  _ThisExpression() {
    return 'self';
  }

  _TemplateLiteral(n) {
    let s = '';
    n.quasis.forEach((q, i) => {
      s += q.value.cooked.replace(/[\\`{]/g, '\\$&').replace(/\n/g, '\\n');
      if (i < n.expressions.length) s += `{${this.value(n.expressions[i])}}`;
    });
    return `\`${s}\``;
  }

  _ArrayExpression(n) {
    if (n.elements.some((e) => e.type === 'SpreadElement')) return this.gather(n.elements);
    if (!n.elements.length) return '{}';
    const list = n.elements.map((e) => this.value(e));
    return `{ [0] = ${list.join(', ')} }`;
  }

  /** A list with other lists in it, as one table. */
  gather(elements) {
    const parts = [];
    let loose = [];
    const close = () => {
      if (loose.length) parts.push(`{ [0] = ${loose.join(', ')} }`);
      loose = [];
    };
    for (const e of elements) {
      if (e.type === 'SpreadElement') {
        close();
        parts.push(this.value(e.argument));
      } else loose.push(this.value(e));
    }
    close();
    return `JS.join_(${parts.join(', ')})`;
  }

  _ObjectExpression(n) {
    const spread = n.properties.some((p) => p.type === 'SpreadElement');
    const parts = [];
    let own = [];
    const close = () => {
      if (own.length) parts.push(this.table(own));
      own = [];
    };
    for (const p of n.properties) {
      if (p.type === 'SpreadElement') {
        close();
        parts.push(this.value(p.argument));
        continue;
      }
      if (p.kind !== 'init') this.fail(p, 'getters belong into classes');
      const name = p.computed ? `[${this.value(p.key)}]` : p.key.type === 'Literal' ? (typeof p.key.value === 'number' ? `[${p.key.value}]` : this.field(p.key.value)) : this.field(p.key.name);
      own.push(`${name} = ${this.value(p.value)}`);
    }
    if (!spread) return own.length ? this.table(own) : '{}';
    close();
    return `JS.assign({}, ${parts.join(', ')})`;
  }

  field(name) {
    const d = this.dot(name);
    return d[0] === '.' ? d.slice(1) : d;
  }

  table(list) {
    const flat = `{ ${list.join(', ')} }`;
    if (flat.length < 110 && !flat.includes('\n')) return flat;
    const tabs = '\t'.repeat(this.depth + 1);
    return `{\n${list.map((l) => `${tabs}${l.replace(/\n/g, '\n\t')},`).join('\n')}\n${'\t'.repeat(this.depth)}}`;
  }

  _FunctionExpression(n) {
    return this._ArrowFunctionExpression(n);
  }

  _ArrowFunctionExpression(n) {
    const out = this.out;
    const depth = this.depth;
    this.out = [];
    const head = `function(${this.params(n)})`;
    this.depth = 0;
    const said = this.said;
    this.body(n);
    this.depth = depth;
    const inside = this.out;
    this.out = out;
    this.said = Math.max(said, this.said);
    if (inside.length === 0) return `${head} end`;
    if (inside.length === 1 && inside[0].length < 90) return `${head} ${inside[0].trim()} end`;
    const tabs = '\t'.repeat(depth);
    return `${head}\n${inside.map((l) => (l ? tabs + l : l)).join('\n')}\n${tabs}end`;
  }

  _UnaryExpression(n) {
    const { operator: op, argument: a } = n;
    if (op === '!') return this.no(a);
    const code = this.value(a);
    if (op === '-') return `-${this.wrap(code, a, LEVEL.unary + 1)}`;
    if (op === '+') return `tonumber(${code})`;
    if (op === '~') return `bit32.bnot(${code})`;
    if (op === 'typeof') return `JS.typeof(${code})`;
    return this.fail(n, `operator ${op}`);
  }

  _UpdateExpression(n) {
    const to = this.place(n.argument);
    if (n.prefix) {
      this.line(`${to} ${n.operator[0]}= 1`);
      return to;
    }
    const old = this.temp();
    this.line(`local ${old} = ${to}`);
    this.line(`${to} ${n.operator[0]}= 1`);
    return old;
  }

  _AssignmentExpression(n) {
    return this.assign(n, true);
  }

  _SequenceExpression(n) {
    n.expressions.slice(0, -1).forEach((e) => this.effect(e));
    return this.value(n.expressions[n.expressions.length - 1]);
  }

  _BinaryExpression(n) {
    const { left, right, operator: op } = n;
    if (left.type === 'UnaryExpression' && left.operator === 'typeof' && right.type === 'Literal') {
      const sort = { object: 'table', undefined: 'nil' }[right.value] || right.value;
      return `type(${this.value(left.argument)}) ${op === '===' ? '==' : '~='} "${sort}"`;
    }
    const a = this.value(left);
    // Whatever the right side does first must not change the left one.
    const kept = this.out.length;
    const b = this.value(right);
    if (this.out.length > kept && /[[.(]/.test(a) && !/^[\d.]+$/.test(a)) {
      const t = this.temp();
      this.out.splice(kept, 0, `${'\t'.repeat(this.depth)}local ${t} = ${a}`);
      return this.binary(op, t, b, { type: 'Identifier', name: t }, right);
    }
    return this.binary(op, a, b, left, right);
  }

  binary(op, a, b, left, right) {
    if (BITS[op]) return `${BITS[op]}(${a}, ${b})`;
    if (op === '>>') return right.type === 'Literal' ? `${this.wrap(a, left, LEVEL['*'])} // ${2 ** right.value}` : `JS.sar(${a}, ${b})`;
    if (op === '%') return `math.fmod(${a}, ${b})`;
    if (op === '**') return `${this.wrap(a, left, LEVEL.atom)} ^ ${this.wrap(b, right, LEVEL.atom)}`;
    if (op === '===' || op === '!==') return `${this.wrap(a, left, LEVEL['..'])} ${op === '===' ? '==' : '~='} ${this.wrap(b, right, LEVEL['..'])}`;
    if (COMPARES.has(op)) return `${this.wrap(a, left, LEVEL['..'])} ${op} ${this.wrap(b, right, LEVEL['..'])}`;
    if (op === '+' && (this.isText(left) || this.isText(right))) return `${this.isText(left) ? this.wrap(a, left, LEVEL['..']) : `tostring(${a})`} .. ${this.isText(right) ? this.wrap(b, right, LEVEL['+']) : `tostring(${b})`}`;
    if (op === '+') return `${this.wrap(a, left, LEVEL['+'])} + ${this.wrap(b, right, LEVEL['*'])}`;
    if (op === '-') return `${this.wrap(a, left, LEVEL['+'])} - ${this.wrap(b, right, LEVEL['*'])}`;
    if (op === '*' || op === '/') return `${this.wrap(a, left, LEVEL['*'])} ${op} ${this.wrap(b, right, LEVEL.unary)}`;
    throw new Unsupported(`operator ${op} in shared/${this.name}.js`);
  }

  _LogicalExpression(n) {
    const { left, right, operator: op } = n;
    const what = this.sort(left);
    let a = this.value(left);
    if (this.hoists(right, 'value')) {
      const t = this.temp();
      this.line(`local ${t} = ${a}`);
      this.line(`if ${op === '??' ? `${t} == nil` : op === '&&' ? this.yes(left, t) : this.no(left, t)} then`);
      this.indent(() => {
        const b = this.value(right);
        this.line(`${t} = ${b}`);
      });
      this.line('end');
      return t;
    }
    const b = this.value(right);
    if (op !== '??' && (what === 'bool' || what === 'thing')) {
      // `x and nil or y` never happens here: both words keep the first value exactly as JavaScript does.
      const l = op === '||' ? LEVEL.or : LEVEL.and;
      return `${this.wrap(a, left, l)} ${op === '||' ? 'or' : 'and'} ${this.wrap(b, right, l + 1)}`;
    }
    if (!/^[\w.]+$/.test(a)) {
      const t = this.temp();
      this.line(`local ${t} = ${a}`);
      a = t;
    }
    if (op === '??') return `if ${a} ~= nil then ${a} else ${b}`;
    if (op === '||') return `if ${this.yes(left, a)} then ${a} else ${b}`;
    return `if ${this.yes(left, a)} then ${b} else ${a}`;
  }

  _ConditionalExpression(n) {
    const test = this.yes(n.test);
    if (this.hoists(n.consequent, 'value') || this.hoists(n.alternate, 'value')) {
      const t = this.temp();
      this.line(`local ${t}`);
      this.line(`if ${test} then`);
      this.indent(() => {
        const a = this.value(n.consequent);
        this.line(`${t} = ${a}`);
      });
      this.line('else');
      this.indent(() => {
        const b = this.value(n.alternate);
        this.line(`${t} = ${b}`);
      });
      this.line('end');
      return t;
    }
    return `if ${test} then ${this.value(n.consequent)} else ${this.value(n.alternate)}`;
  }

  /** o.name, where name may be a getter. */
  read(o, name) {
    if (name === 'length') return `JS.len(${o})`;
    const { getters, plain } = this.known;
    if (!getters.has(name)) return o + this.dot(name);
    return plain.has(name) ? `JS.get(${o}, "${name}")` : `${o}:get_${name}()`;
  }

  _MemberExpression(n) {
    if (n.object.type === 'Identifier') {
      if (n.object.name === 'Math' && !n.computed) {
        const c = { PI: 'math.pi', SQRT1_2: '0.7071067811865476', SQRT2: '1.4142135623730951' }[n.property.name] || MATH[n.property.name];
        return c || this.fail(n, 'not in the runtime');
      }
      if (n.object.name === 'Number' && n.property.name === 'EPSILON') return '2.220446049250313e-16';
    }
    const o = this.wrap(this.value(n.object), n.object, LEVEL.atom);
    if (n.computed) return `${o}[${this.value(n.property)}]`;
    return this.read(o, this.key(n.property));
  }

  _ChainExpression(n) {
    const short = this.optional(n.expression);
    if (!short) this.fail(n, 'a chain of this kind');
    return `if ${short.test} then ${short.code} else nil`;
  }

  /** a?.b, a?.b.c, a?.(x), a?.b(x): the test, and what to do if it holds. */
  optional(n) {
    let link = n;
    while (!link.optional) {
      link = link.type === 'CallExpression' ? link.callee : link.type === 'MemberExpression' ? link.object : null;
      if (!link) return null;
    }
    const key = link.type === 'CallExpression' ? 'callee' : 'object';
    let base = this.value(link[key]);
    if (!/^[\w.]+$/.test(base)) {
      const t = this.temp();
      this.line(`local ${t} = ${base}`);
      base = t;
    }
    const kept = [link[key], link.optional];
    link[key] = { type: 'Raw', code: base };
    link.optional = false;
    const inner = this.optional(n);
    const code = inner ? `if ${inner.test} then ${inner.code} else nil` : this.value(n);
    [link[key], link.optional] = kept;
    return { test: base, code };
  }

  _Raw(n) {
    return n.code;
  }

  args(list) {
    // Only the last one may stand for several.
    if (list.slice(0, -1).some((a) => a.type === 'SpreadElement')) return `JS.spread(${this.gather(list)})`;
    return list.map((a) => (a.type === 'SpreadElement' ? `JS.spread(${this.value(a.argument)})` : this.value(a))).join(', ');
  }

  _NewExpression(n) {
    const { name } = n.callee;
    const args = n.arguments;
    if (TYPED.test(name)) return `JS.zeros(${this.value(args[0])})`;
    if (name === 'Map' || name === 'Set') return `JS.${name}.new(${this.args(args)})`;
    return `${this.id(name)}.new(${this.args(args)})`;
  }

  _CallExpression(n) {
    const c = n.callee;
    if (c.type !== 'MemberExpression') {
      if (c.type === 'Identifier' && c.name === 'String') return `tostring(${this.args(n.arguments)})`;
      if (c.type === 'Identifier' && c.name === 'Number') return `tonumber(${this.args(n.arguments)})`;
      const f = this.value(c);
      return `${this.wrap(f, c, LEVEL.atom)}(${this.args(n.arguments)})`;
    }
    const name = c.computed ? null : this.key(c.property);
    if (c.object.type === 'Identifier' && !c.computed) {
      const whose = c.object.name;
      if (whose === 'Math') {
        if (!MATH[name]) this.fail(n, 'not in the runtime');
        if ((name === 'max' || name === 'min') && n.arguments.some((a) => a.type === 'SpreadElement')) return `JS.${name}(${n.arguments.length === 1 ? this.value(n.arguments[0].argument) : this.gather(n.arguments)})`;
        if (name === 'hypot' && n.arguments.length === 1 && n.arguments[0].type !== 'SpreadElement') return `math.abs(${this.args(n.arguments)})`; // the length of one number
        return `${MATH[name]}(${this.args(n.arguments)})`;
      }
      if (whose === 'Object') return `JS.${{ keys: 'keysOf', values: 'valuesOf', entries: 'entriesOf', fromEntries: 'fromEntries', assign: 'assign', hasOwn: 'hasOwn', freeze: 'same' }[name] || this.fail(n, 'not in the runtime')}(${this.args(n.arguments)})`;
      if (whose === 'Array' && name === 'isArray') return `type(${this.value(n.arguments[0])}) == "table"`;
      if (whose === 'Array' && name === 'from') {
        const [a, f] = n.arguments;
        if (a.type === 'ObjectExpression') return `JS.build(${this.value(a.properties[0].value)}, ${this.value(f)})`;
        return `JS.from(${this.args(n.arguments)})`;
      }
      if (whose === 'Number' && name === 'isInteger') return `JS.isInteger(${this.args(n.arguments)})`;
    }
    if (name === 'replace' && n.arguments[0].regex) {
      const { pattern } = n.arguments[0].regex;
      if (!/^\^?\w+\$?$/.test(pattern)) this.fail(n, 'this regular expression');
      return `(string.gsub(${this.value(c.object)}, "${pattern}", ${this.value(n.arguments[1])}))`;
    }
    const o = this.wrap(this.value(c.object), c.object, LEVEL.atom);
    if (c.computed) return `${o}[${this.value(c.property)}](${this.args(n.arguments)})`;
    if (c.property.type === 'PrivateIdentifier') return `${o}:${name}(${this.args(n.arguments)})`;
    const own = this.known.methods.has(name);
    const rest = this.args(n.arguments);
    if (BUILT_IN.has(name)) return own ? `JS.call(${o}, "${name}"${rest ? `, ${rest}` : ''})` : `JS.${name}(${o}${rest ? `, ${rest}` : ''})`;
    // Lists of plain numbers are plain tables here, so nobody but us can copy one into another.
    if (name === 'set' && this.known.typed.has(c.object.type === 'MemberExpression' ? c.object.property.name : c.object.name)) return `JS.put(${o}, ${rest})`;
    if (own || ['get', 'set', 'has', 'add', 'delete', 'clear', 'values', 'entries'].includes(name)) return `${o}:${this.method(name)}(${rest})`;
    return `${o}${this.dot(name)}(${rest})`;
  }
}

function balanced(code) {
  let depth = 0;
  for (let i = code.indexOf('('); i < code.length; i++) {
    if (code[i] === '(') depth++;
    if (code[i] === ')' && --depth === 0) return i === code.length - 1;
  }
  return false;
}

function namesOf(n) {
  if (n.type === 'VariableDeclaration') return n.declarations.flatMap((d) => inPattern(d.id));
  return n.id ? [n.id.name] : [];
}

function inPattern(p) {
  if (p.type === 'Identifier') return [p.name];
  if (p.type === 'ArrayPattern') return p.elements.filter(Boolean).flatMap(inPattern);
  if (p.type === 'ObjectPattern') return p.properties.flatMap((q) => inPattern(q.value));
  if (p.type === 'AssignmentPattern') return inPattern(p.left);
  return [];
}

/**
 * All modules as { name: text }, those written by hand included. more: paths of others that build on them. They do not
 * change a letter in the first ones, so what check.mjs has proved stays proved.
 */
export function everything(names = MODULES, more = []) {
  const { files, known } = readAll(names);
  const made = Object.fromEntries(files.map((f) => [f.name, translate(f, known)]));
  if (more.length) {
    const all = readAll([...names, ...more]);
    for (const f of all.files.slice(names.length)) {
      if (made[f.name]) throw new Unsupported(`two modules called ${f.name}`);
      made[f.name] = translate(f, all.known);
    }
  }
  for (const name of ['runtime', ...BY_HAND]) made[name] = readFileSync(path.join(HERE, `${name}.luau`), 'utf8');
  return made;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = path.resolve(process.argv[2] || path.join(HERE, 'out/Shared'));
  mkdirSync(folder, { recursive: true });
  const made = everything();
  for (const [name, text] of Object.entries(made)) writeFileSync(path.join(folder, `${name}.luau`), text);
  console.log(`${Object.keys(made).length} modules, ${Object.values(made).join('').split('\n').length} lines of Luau in ${folder}`);
}
