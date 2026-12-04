// WorkBuddy's importer only accepts root/<dir>/<file>. The release builder must
// flatten scripts/data and still produce a runnable CLI from that layout.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const builder = path.join(root, 'scripts', 'build-workbuddy-skill.js');

function walk(dir, base = dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, base));
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

test('WorkBuddy package is flattened and runnable', (t) => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'wishmachine-workbuddy-'));
  t.after(() => fs.rmSync(out, { recursive: true, force: true }));
  const built = spawnSync(process.execPath, [builder], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, WISHMACHINE_WORKBUDDY_DIST: out },
  });
  assert.equal(built.status, 0, built.stderr);

  const skill = path.join(out, 'wishmachine');
  assert.ok(fs.existsSync(path.join(skill, 'SKILL.md')));
  const files = walk(skill);
  assert.ok(files.every((file) => file.split('/').length <= 2), 'entries must be root/<dir>/<file>');
  assert.ok(files.includes('scripts/ideas-combo-overlap.js'));
  assert.ok(files.includes('data/cards-SOURCES.md'));
  assert.ok(!files.some((file) => file.startsWith('scripts/ideas/')));

  const cli = path.join(skill, 'scripts', 'wishmachine.js');
  const version = spawnSync(process.execPath, [cli, 'version'], { cwd: skill, encoding: 'utf8' });
  assert.equal(version.status, 0, version.stderr);
  assert.match(version.stdout, /^wishmachine \d+\.\d+\.\d+/);

  const draw = spawnSync(process.execPath, [
    cli, 'ideas', 'draw', '--type', 'combo', '--genre', '科幻', '--count', '10', '--seed', '20261118',
  ], { cwd: skill, encoding: 'utf8' });
  assert.equal(draw.status, 0, draw.stderr);
  assert.equal(JSON.parse(draw.stdout).results.length, 10);
});
