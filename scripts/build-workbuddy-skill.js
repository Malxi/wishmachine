#!/usr/bin/env node
// Build a WorkBuddy-upload-compatible Skill zip.
//
// WorkBuddy's user-skill importer rejects packages whose entries are deeper than
// `root/<dir>/<file>`. The canonical Skill keeps scripts in subdirectories, so
// this script flattens scripts/ and data/ into a separate distribution tree and
// rewrites relative imports for that layout. The canonical source tree stays
// unchanged.
//
//   node scripts/build-workbuddy-skill.js
//
// Output:
//   dist/workbuddy/wishmachine-workbuddy-v<version>.zip       (root folder)
//   dist/workbuddy/wishmachine-workbuddy-flat-v<version>.zip  (flat)
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { validateSkillManifest } from './skill-manifest.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = process.env.WISHMACHINE_WORKBUDDY_DIST
  ? path.resolve(process.env.WISHMACHINE_WORKBUDDY_DIST)
  : path.join(ROOT, 'dist', 'workbuddy');
const BUILD = path.join(DIST, 'wishmachine');
const PACKAGE = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const VERSION = PACKAGE.version;

const DEV_ONLY = new Set([
  'pack.js',
  'release.js',
  'check-imports.js',
  'check-structure.js',
  'skill-manifest.js',
  'build-dsh-bundle.js',
  'build-workbuddy-skill.js',
]);

const DATA_MAP = {
  'cards/archetypes.json': 'archetypes.json',
  'cards/costs.json': 'costs.json',
  'cards/engines.json': 'engines.json',
  'cards/genres.json': 'genres.json',
  'cards/manifest.json': 'manifest.json',
  'cards/motifs.json': 'motifs.json',
  'cards/settings.json': 'settings.json',
  'cards/twists.json': 'twists.json',
  'style/human-samples.json': 'human-samples.json',
  'style/README.md': 'style-README.md',
  'style/voice-card.example.json': 'voice-card.example.json',
  'collocation/verb-object.json': 'verb-object.json',
};

const manifest = validateSkillManifest(fs.readFileSync(path.join(ROOT, 'SKILL.md'), 'utf8'), { expectedVersion: VERSION });
if (!manifest.ok) {
  process.stderr.write(`SKILL.md manifest is invalid:\n${manifest.errors.map((error) => `  - ${error}`).join('\n')}\n`);
  process.exit(1);
}

function walk(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

function readText(file) {
  return fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

function writeFile(relative, content) {
  const file = path.join(BUILD, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function flattenScriptName(relative) {
  return relative.split('/').join('-');
}

function rewriteImports(text, relative, scriptMap) {
  return text.replace(/(from\s+['"])(\.[^'"]+)(['"])/g, (match, prefix, specifier, suffix) => {
    if (specifier === '../package.json') return `${prefix}./package.json${suffix}`;
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(relative), specifier));
    const mapped = scriptMap.get(target);
    if (!mapped) throw new Error(`cannot map import ${specifier} from scripts/${relative}`);
    return `${prefix}./${mapped}${suffix}`;
  });
}

function rewriteScript(relative, text, scriptMap) {
  let next = rewriteImports(text, relative, scriptMap);
  if (relative === 'ideas/cards.js') {
    next = next.replace(
      "path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'data', 'cards')",
      "path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'data')",
    );
  }
  if (relative === 'style-samples.js') {
    next = next.replace("'../data/style/human-samples.json'", "'../data/human-samples.json'");
  }
  if (relative === 'rules/custom.js') {
    next = next.replace(
      "path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..')",
      "path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')",
    );
  }
  if (relative === 'cli/version.js') {
    next = next.replace("require('../package.json')", "require('./package.json')");
  }
  return next;
}

function rewriteDoc(text) {
  return text
    .replace(/data\/cards\/SOURCES\.md/g, 'data/cards-SOURCES.md')
    .replace(/data\/style\/human-samples\.json/g, 'data/human-samples.json')
    .replace(/data\/style\/README\.md/g, 'data/style-README.md')
    .replace(/data\/style\/voice-card\.example\.json/g, 'data/voice-card.example.json')
    .replace(/data\/collocation\/verb-object\.json/g, 'data/verb-object.json')
    .replace(/data\/cards\//g, 'data/')
    .replace(/data\/style\//g, 'data/')
    .replace(/data\/collocation\//g, 'data/');
}

function copyDoc(relative) {
  writeFile(relative, rewriteDoc(readText(path.join(ROOT, relative))));
}

function copyData() {
  const dataDir = path.join(ROOT, 'data');
  for (const relative of walk(dataDir)) {
    const flat = DATA_MAP[relative] || relative.split('/').join('-');
    writeFile(`data/${flat}`, fs.readFileSync(path.join(dataDir, relative)));
  }
}

function buildScripts() {
  const scriptsDir = path.join(ROOT, 'scripts');
  const runtime = walk(scriptsDir).filter((relative) => relative.endsWith('.js') && !DEV_ONLY.has(relative));
  const scriptMap = new Map(runtime.map((relative) => [relative, flattenScriptName(relative)]));
  for (const relative of runtime) {
    const source = readText(path.join(scriptsDir, relative));
    writeFile(`scripts/${scriptMap.get(relative)}`, rewriteScript(relative, source, scriptMap));
  }
  writeFile('scripts/package.json', readText(path.join(scriptsDir, 'package.json')));
  return scriptMap.size;
}

function buildTree() {
  fs.rmSync(BUILD, { recursive: true, force: true });
  fs.mkdirSync(BUILD, { recursive: true });
  for (const name of ['SKILL.md', 'README.md', 'LICENSE']) copyDoc(name);
  for (const relative of walk(path.join(ROOT, 'references'))) copyDoc(`references/${relative}`);
  for (const relative of walk(path.join(ROOT, 'tools'))) copyDoc(`tools/${relative}`);
  copyData();
  return buildScripts();
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosTime(date) {
  const year = Math.max(date.getFullYear(), 1980);
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    date: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

function buildZip(entries, output) {
  const stamp = dosTime(new Date());
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const data = fs.readFileSync(entry.absolute);
    const compressed = zlib.deflateRawSync(data);
    const checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt16LE(stamp.time, 10);
    local.writeUInt16LE(stamp.date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, name, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(stamp.time, 12);
    central.writeUInt16LE(stamp.date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt16LE(0, 30);
    central.writeUInt16LE(0, 32);
    central.writeUInt16LE(0, 34);
    central.writeUInt16LE(0, 36);
    central.writeUInt32LE(0, 38);
    central.writeUInt32LE(offset, 42);
    centralParts.push(central, name);

    offset += local.length + name.length + compressed.length;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);
  fs.writeFileSync(output, Buffer.concat([...localParts, ...centralParts, end]));
}

function zipTree(output, prefix) {
  const entries = walk(BUILD).map((relative) => ({
    absolute: path.join(BUILD, relative),
    name: `${prefix}${relative}`,
  }));
  buildZip(entries, output);
  return { file: path.relative(ROOT, output).split(path.sep).join('/'), files: entries.length };
}

const scriptCount = buildTree();
fs.mkdirSync(DIST, { recursive: true });
const normal = zipTree(path.join(DIST, `wishmachine-workbuddy-v${VERSION}.zip`), 'wishmachine/');
const flat = zipTree(path.join(DIST, `wishmachine-workbuddy-flat-v${VERSION}.zip`), '');
process.stdout.write(`${JSON.stringify({ ok: true, version: VERSION, build: path.relative(ROOT, BUILD), scripts: scriptCount, normal, flat }, null, 2)}\n`);
