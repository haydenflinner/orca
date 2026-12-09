import { execFileSync } from 'node:child_process'
import { mkdtempSync, realpathSync } from 'node:fs'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readWorktreeAtRiskLocalFiles } from './worktree-at-risk-local-files'

function git(args: string[], cwd: string): void {
  execFileSync('git', args, { cwd, stdio: 'pipe' })
}

describe('readWorktreeAtRiskLocalFiles (real git)', () => {
  let scratch = ''
  let mainPath = ''
  let worktreePath = ''

  beforeEach(async () => {
    scratch = realpathSync(mkdtempSync(join(tmpdir(), 'orca-at-risk-files-')))
    mainPath = join(scratch, 'main')
    worktreePath = join(scratch, 'feature')
    await mkdir(mainPath, { recursive: true })
    git(['init', '-q'], mainPath)
    git(['config', 'user.email', 'test@example.com'], mainPath)
    git(['config', 'user.name', 'Test User'], mainPath)
    await writeFile(join(mainPath, '.gitignore'), '.env\nlocal/\ntags\n')
    git(['add', '.'], mainPath)
    git(['commit', '-qm', 'init'], mainPath)
    git(['worktree', 'add', '-q', '-b', 'feature', worktreePath], mainPath)
  })

  afterEach(async () => {
    await rm(scratch, { recursive: true, force: true })
  })

  it('never reports gitignored files as at-risk during worktree removal', async () => {
    await mkdir(join(worktreePath, 'local'), { recursive: true })
    await writeFile(join(worktreePath, '.env'), 'SECRET=1\n')
    await writeFile(join(worktreePath, 'tags'), 'ctags\n')
    await writeFile(join(worktreePath, 'local', 'cache.bin'), 'data\n')

    const empty = { count: 0, samplePaths: [], paths: [], complete: true }
    await expect(
      readWorktreeAtRiskLocalFiles({ worktreePath, mainCheckoutPath: mainPath })
    ).resolves.toEqual(empty)
    await expect(
      readWorktreeAtRiskLocalFiles({ worktreePath, mainCheckoutPath: null })
    ).resolves.toEqual(empty)
  })
})
