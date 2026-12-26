// Generates docs/STORY.md: every location's story text in route order, for reading and proofreading,
// plus a lint of the story data (flags, .IF conditions, scenes, markup).
// usage (from games/questforbean): node docs/gen-story-md.js      (exit code 1 if the lint finds errors)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const ctx = {};
new Function('ctx', fs.readFileSync(path.join(root, 'data.js'), 'utf8') +
  ';Object.assign(ctx,{locations,locationplacing,eventPools,characters,relics,cards,items,speakers});')(ctx);
const { locationsOfStage } = require('../sim/acts.js');
const script = fs.readFileSync(path.join(root, 'script.js'), 'utf8');

// meetsCondition's keys, read from script.js so the lint follows the game
const condBody = script.slice(script.indexOf('function meetsCondition'), script.indexOf('function nextStopIndex'));
const COND_KEYS = new Set([...condBody.matchAll(/^\s+(\w+): \(v\) =>/gm)].map((m) => m[1]));

const errors = [], warnings = [];
const flagsSet = new Map(), flagsRead = new Map(); // flag -> [where]
const note = (map, flag, where) => { (map.get(flag) ?? map.set(flag, []).get(flag)).push(where); };

// ---- conditions ----
function checkWhen(when, where) {
  if (!when) return;
  for (const [k, v] of Object.entries(when)) {
    if (!COND_KEYS.has(k)) { errors.push(`${where}: unknown condition key "${k}"`); continue; }
    const list = Array.isArray(v) ? v : [v];
    if (k == 'flag' || k == 'notFlag') list.forEach((f) => note(flagsRead, f, where));
    if (k == 'character') list.forEach((c) => ctx.characters[c] || errors.push(`${where}: no character "${c}"`));
    if (k == 'relic') list.forEach((r) => ctx.relics[r] || errors.push(`${where}: no relic "${r}"`));
    if (k == 'card') list.forEach((c) => ctx.cards[c] || errors.push(`${where}: no card "${c}"`));
    if (k == 'item' && !ctx.items[list[0]]) errors.push(`${where}: no item "${list[0]}"`);
  }
}
/** "character:greg&!flag:x" -> {character: "greg"}, {flag: "x"} checks (same parsing as textConditionHolds). */
function checkTextCondition(cond, where) {
  for (let term of cond.split('&')) {
    term = term.trim().replace(/^!/, '');
    const [key, ...rest] = term.split(':');
    const raw = rest.join(':');
    checkWhen({ [key]: raw == '' ? true : raw.includes(',') ? raw.split(',') : raw }, where);
  }
}
// ---- text: .IF{} and markup ----
/** Finds the brace-matched body of markup starting at `start` (index of "{"); -1 if unclosed. */
function closeBrace(s, open) {
  let depth = 0;
  for (let i = open; i < s.length; i++) {
    if (s[i] == '{') depth++;
    else if (s[i] == '}' && --depth == 0) return i;
  }
  return -1;
}
function checkText(text, where) {
  if (typeof text != 'string') return;
  let depth = 0;
  for (const ch of text) { if (ch == '{') depth++; if (ch == '}') depth--; if (depth < 0) break; }
  if (depth != 0) errors.push(`${where}: unbalanced { } in text`);
  let i = -1;
  while ((i = text.indexOf('.IF{', i + 1)) != -1) {
    const end = closeBrace(text, i + 3);
    if (end == -1) { errors.push(`${where}: unclosed .IF{`); break; }
    const inner = text.slice(i + 4, end);
    const bar = inner.indexOf('|');
    if (bar == -1) errors.push(`${where}: .IF{} without "|"`);
    else checkTextCondition(inner.slice(0, bar), where);
    // ".IF{c|| text}" keeps "| text": a new page needs three bars ".IF{c||| text}"
    if (bar != -1 && inner[bar + 1] == '|' && inner[bar + 2] != '|') errors.push(`${where}: .IF{${inner.slice(0, bar)}|| ...} leaves a stray "|" (a new page is "|||")`);
  }
}
/** Story markup -> Markdown-ish plain text: .bold{} -> **, .italic{} -> *, .IF{c|t} -> [if c: t], other .x{} -> its text. */
function plain(text) {
  let s = String(text ?? '');
  for (let guard = 0; guard < 500; guard++) {
    const m = /\.([\w-]+)(?:~~[^{]*)?\{/.exec(s);
    if (!m) break;
    const open = m.index + m[0].length - 1, end = closeBrace(s, open);
    if (end == -1) break;
    let inner = s.slice(open + 1, end);
    if (m[1] == 'IF') { const bar = inner.indexOf('|'); inner = `[if ${inner.slice(0, bar)}: ${inner.slice(bar + 1)}]`; }
    else if (m[1] == 'bold') inner = `**${inner}**`;
    else if (m[1] == 'italic') inner = `_${inner}_`;
    s = s.slice(0, m.index) + inner + s.slice(end + 1);
  }
  return s.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/\n\s*\n/g, '\n').trim();
}
const pages = (text) => plain(text).split('||').map((p) => p.trim()).filter(Boolean);
const quote = (text) => pages(text).map((p) => '> ' + p.replace(/\n/g, '\n> ')).join('\n>\n');

// speakers used in story text that have no look in data.js speakers (info only)
const SPEAKER = /(?:^|\|\||<br>)\s*((?:[A-Z0-9][\w'.-]*|\?{2,})(?: (?:[A-Z0-9][\w'.-]*|\?{2,})){0,2}):/g;
const speakersUsed = new Map();
function noteSpeakers(text, where) {
  for (const m of String(text ?? '').matchAll(SPEAKER)) {
    const key = m[1].toLowerCase().replaceAll(' ', '');
    if (m[1] != 'You' && !ctx.speakers[key]) note(speakersUsed, m[1], where);
  }
}

// ---- one location ----
const TEXT_FIELDS = ['desc', 'altdesc', 'loretext', 'alttext', 'proceedtext', 'actiontext'];
/** Effects a choice (or its `fail`) can have that name other things: flags, locations, cards. */
function checkEffects(choice, where) {
  if (!choice) return;
  ['result', 'failResult'].forEach((f) => { checkText(choice[f], where); noteSpeakers(choice[f], where); });
  (Array.isArray(choice.setflag) ? choice.setflag : choice.setflag ? [choice.setflag] : []).forEach((f) => note(flagsSet, f, where));
  (choice.chanceBonus ?? []).forEach((b, i) => checkWhen(b.when, `${where}.chanceBonus[${i}]`));
  if (choice.gotoloc && !ctx.locations[choice.gotoloc]) errors.push(`${where}: gotoloc "${choice.gotoloc}" names no location`);
  if (typeof choice.framing == 'object' && !ctx.locations[choice.framing.at]) errors.push(`${where}: framing.at "${choice.framing.at}" names no location`);
  for (const key of ['gaincard', 'losecard']) if (choice[key] && !['choose', 'toplevel'].includes(choice[key]) && !ctx.cards[String(choice[key]).split('?')[0]]) errors.push(`${where}: ${key} "${choice[key]}" is no card`);
  if (choice.gainrelic && !ctx.relics[choice.gainrelic]) errors.push(`${where}: no relic "${choice.gainrelic}"`);
  if (choice.gainitem && !ctx.items[choice.gainitem[0]]) errors.push(`${where}: no item "${choice.gainitem[0]}"`);
  if (choice.pickcard) { checkText(choice.pickcard.result, where); checkText(choice.pickcard.failResult, where); }
  if (choice.fail) checkEffects(choice.fail, `${where}.fail`);
}
function choiceLines(choice, label, where) {
  checkWhen(choice.when, where);
  ['h2', 'p', 'needs', 'say', 'line'].forEach((f) => { checkText(choice[f], where); noteSpeakers(choice[f], where); });
  checkEffects(choice, where);
  const title = plain(choice.h2 ?? choice.specialheader ?? (choice.say ? `“${choice.say}”` : label));
  const desc = plain(choice.p ?? choice.specialdesc ?? '');
  let out = `- **${title}**${desc ? ' — ' + desc : ''}`;
  if (choice.when) out += ` *(when ${JSON.stringify(choice.when)})*`;
  if (choice.setflag) out += ` *(sets ${choice.setflag})*`;
  if (choice.goto) out += ` → \`${choice.goto}\``;
  if (choice.gotoloc) out += ` *(then \`${choice.gotoloc}\`)*`;
  if (choice.chance != null) out += ` *(${Math.round(choice.chance*100)}%)*`;
  if (choice.result) out += '\n' + quote(choice.result).replace(/^/gm, '  ');
  if (choice.pickcard?.result) out += '\n' + quote(choice.pickcard.result).replace(/^/gm, '  ');
  if (choice.fail?.result) out += '\n  *If it fails:*' + (choice.fail.gotoloc ? ` *(then \`${choice.fail.gotoloc}\`)*` : '') + '\n' + quote(choice.fail.result).replace(/^/gm, '  ');
  return out;
}
function locationSection(name, loc, prefix = '') {
  const where = prefix + name;
  let out = '';
  for (const f of TEXT_FIELDS) { checkText(loc[f], `${where}.${f}`); noteSpeakers(loc[f], `${where}.${f}`); }
  for (const field of ['sets', 'arrivalflag']) (Array.isArray(loc[field]) ? loc[field] : loc[field] ? [loc[field]] : []).forEach((f) => note(flagsSet, f, where));
  if (loc.journal) { checkText(loc.journal.text, `${where}.journal`); }
  if (loc.special?.showcard) (loc.special.showcard.reactions ?? []).forEach((r, i) => choiceLines(r, `reaction ${i}`, `${where}.showcard[${i}]`));
  checkWhen(loc.requires, `${where}.requires`);
  if (loc.desc) out += `*${plain(loc.desc)}*\n\n`;
  if (loc.scene) out += sceneSection(loc.scene, where);
  else if (loc.loretext) out += quote(loc.loretext) + '\n\n';
  if (loc.alttext) out += `**If you skipped the stop before:**\n\n${quote(loc.alttext)}\n\n`;
  for (const [kind, data] of Object.entries(loc.special ?? {})) {
    const choices = data?.choices;
    if (!choices || typeof choices != 'object') continue;
    out += `**Choices (${kind}):**\n\n` + Object.entries(choices).map(([k, c]) => choiceLines(c, k, `${where}.${kind}.${k}`)).join('\n') + '\n\n';
  }
  for (const [i, v] of (loc.variants ?? []).entries()) {
    checkWhen(v.when, `${where}.variants[${i}]`);
    out += `**Variant when ${JSON.stringify(v.when)}:**\n\n` + locationSection(name, { ...v, when: undefined, variants: undefined }, `${where}.variants[${i}]/`).replace(/^/gm, '') ;
  }
  return out;
}
function sceneSection(scene, where) {
  const nodes = scene.nodes ?? {};
  const start = scene.start ?? 'start';
  if (!nodes[start]) errors.push(`${where}.scene: start node "${start}" missing`);
  const reached = new Set();
  (function walk(id) {
    if (!id || reached.has(id) || !nodes[id]) return;
    reached.add(id);
    walk(nodes[id].next);
    (nodes[id].choices ?? []).forEach((c) => walk(c.goto));
  })(start);
  let out = '**Scene:**\n\n';
  for (const [id, node] of Object.entries(nodes)) {
    const w = `${where}.scene.${id}`;
    checkText(node.text, w); noteSpeakers(node.text, w);
    if (!reached.has(id)) warnings.push(`${w}: node can't be reached`);
    if (node.next && !nodes[node.next]) errors.push(`${w}: next "${node.next}" missing`);
    if (node.next && node.choices) warnings.push(`${w}: has both next and choices (next is ignored)`);
    out += `*\`${id}\`*\n\n`;
    if (node.text) out += quote(node.text) + '\n\n';
    (node.choices ?? []).forEach((c, i) => { if (c.goto && !nodes[c.goto]) errors.push(`${w}[${i}]: goto "${c.goto}" missing`); });
    if (node.choices) out += node.choices.map((c, i) => choiceLines(c, i, `${w}[${i}]`)).join('\n') + '\n\n';
    else if (node.next) out += `→ \`${node.next}\`\n\n`;
  }
  return out;
}

// ---- route order: stages, then locations a stage's locations send you to (setloc / addloc) ----
const placed = new Set();
let body = '';
function linkedLocations(loc) {
  const out = [];
  (function scan(v, key) {
    if (typeof v == 'string') { if ((key == 'setloc' || key == 'addloc' || key == 'gotoloc' || key == 'then') && ctx.locations[v]) out.push(v); return; }
    if (Array.isArray(v)) return v.forEach((x) => scan(x, key));
    if (v && typeof v == 'object') Object.entries(v).forEach(([k, x]) => scan(x, k));
  })({special: loc.special, scene: loc.scene, then: loc.then}, '');
  return out;
}
for (const [part, def] of Object.entries(ctx.locationplacing)) {
  for (const [stageName, stage] of Object.entries(def.stages ?? {})) {
    const names = locationsOfStage(stage, ctx);
    for (let i = 0; i < names.length; i++) for (const l of linkedLocations(ctx.locations[names[i]])) if (!names.includes(l)) names.push(l);
    const fresh = names.filter((n) => !placed.has(n));
    if (!fresh.length) continue;
    body += `\n## ${part}.${stageName}${def.name ? ` (${def.name})` : ''}\n\n`;
    for (const n of fresh) {
      placed.add(n);
      body += `### ${plain(ctx.locations[n].formal ?? n)} \`${n}\`\n\n` + locationSection(n, ctx.locations[n]);
    }
  }
}
const unplaced = Object.keys(ctx.locations).filter((n) => !placed.has(n));
if (unplaced.length) {
  body += `\n## Not in any stage\n\n`;
  for (const n of unplaced) body += `### ${plain(ctx.locations[n].formal ?? n)} \`${n}\`\n\n` + locationSection(n, ctx.locations[n]);
}

// ---- flags ----
// flags set by code (script.js setflag / setFlag("...")) count as set; "visited:<loc>" is set on every stop
for (const m of script.matchAll(/setFlag\("([\w:]+)"\)/g)) note(flagsSet, m[1], 'script.js');
for (const m of script.matchAll(/(?:cloneFlag|setflag): "([\w:]+)"/g)) note(flagsSet, m[1], 'script.js');
const dataSrc = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
for (const m of dataSrc.matchAll(/cloneFlag: "([\w:]+)"/g)) note(flagsSet, m[1], 'data.js cloneFlag');
for (const [flag, where] of flagsRead) {
  if (flag.startsWith('visited:')) { if (!ctx.locations[flag.slice(8)]) errors.push(`${where[0]}: "${flag}" names no location`); continue; }
  if (!flagsSet.has(flag)) errors.push(`flag "${flag}" is read (${where.join(', ')}) but never set`);
}
for (const [flag, where] of flagsSet) if (!flagsRead.has(flag)) warnings.push(`flag "${flag}" is set (${where.join(', ')}) but never read`);

// ---- write ----
const lint = [
  `**Errors:** ${errors.length || 'none'}`, ...errors.map((e) => `- ${e}`), '',
  `**Warnings:** ${warnings.length || 'none'}`, ...warnings.map((w) => `- ${w}`), '',
  `**Speakers with no look in data.js \`speakers\`** (default purple; info only): ${[...speakersUsed.keys()].sort().join(', ') || 'none'}`,
].join('\n');
const flagTable = ['| flag | set at | read at |', '|---|---|---|',
  ...[...new Set([...flagsSet.keys(), ...flagsRead.keys()])].filter((f) => !f.startsWith('visited:') || flagsRead.has(f)).sort()
    .map((f) => `| \`${f}\` | ${(flagsSet.get(f) ?? []).join('<br>') || (f.startsWith('visited:') ? '(arriving)' : '—')} | ${(flagsRead.get(f) ?? []).join('<br>') || '—'} |`)].join('\n');
const out = `# Quest for Bean: story text\n\nGenerated by \`node docs/gen-story-md.js\` from data.js. Don't edit by hand.\n` +
  `Markup is simplified: **bold**, _italic_, \`[if condition: text]\` for .IF{}. "||" pages are separate quote paragraphs.\n\n` +
  `## Lint\n\n${lint}\n\n## Flags (run memory)\n\n${flagTable}\n` + body;
fs.writeFileSync(path.join(__dirname, 'STORY.md'), out);
console.log(`docs/STORY.md: ${placed.size + unplaced.length} locations; ${errors.length} errors, ${warnings.length} warnings`);
errors.forEach((e) => console.log('  error: ' + e));
warnings.forEach((w) => console.log('  warning: ' + w));
process.exitCode = errors.length ? 1 : 0;
