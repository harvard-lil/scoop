import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import test from 'node:test'
import { promisify } from 'node:util'

import { BASE_PATH } from './constants.js'
import { createArtifactScratchDirectory, removeArtifactScratchDirectory } from './utils/artifact-files.js'

// Evaluate the module in a fresh process so the environment and module
// cache of other tests stay untouched.
async function baseFor (dir) {
  const env = { ...process.env }
  if (dir === undefined) delete env.TMPDIR
  else env.TMPDIR = dir

  const { stdout } = await promisify(execFile)(process.execPath, [
    '--input-type=module', '-e',
    "import { TMP_PATH } from './constants.js'; process.stdout.write(TMP_PATH)"
  ], { cwd: BASE_PATH, env })
  return stdout
}

test('uses an absolute TMPDIR for capture scratch directories', async t => {
  const root = await mkdtemp(join(tmpdir(), 'scoop base-'))
  t.after(async () => { await rm(root, { recursive: true, force: true }) })

  const base = await baseFor(root + sep)
  assert.equal(base, join(root, sep))
  const scratch = await createArtifactScratchDirectory(base)
  try {
    assert.ok(scratch.path.startsWith(join(root, 'scoop-')))
  } finally {
    await removeArtifactScratchDirectory(scratch)
  }
})

test('retains the package default for an unset, empty or relative TMPDIR', async () => {
  for (const dir of [undefined, '', 'tmp']) {
    assert.equal(await baseFor(dir), join(BASE_PATH, 'tmp', sep))
  }
})
