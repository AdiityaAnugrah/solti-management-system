import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const release = resolve(process.argv[2] || '');
if (!process.argv[2]) throw new Error('Pass a release directory created by build-release.mjs.');
const fixture = await mkdtemp(join(tmpdir(), 'solti-release-preflight-'));
try {
  await cp(release, fixture, { recursive: true });
  const sourceIndex = await readFile('frontend/index.html');
  await writeFile(join(fixture, 'main/public/index.html'), sourceIndex);
  const manifestPath = join(fixture, 'release-manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  manifest.files['main/public/index.html'] = createHash('sha256').update(sourceIndex).digest('hex');
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  const result = spawnSync(process.execPath, ['scripts/release-preflight.mjs', fixture], { encoding: 'utf8' });
  assert.notEqual(result.status, 0, 'preflight must reject a source index pasted into a built release');
  assert.match(result.stderr, /main: source\/dev index found/);
  console.log('RELEASE_PREFLIGHT_REGRESSION_OK: source frontend/index.html is rejected before deployment.');
} finally {
  await rm(fixture, { recursive: true, force: true });
}
