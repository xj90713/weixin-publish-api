import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(currentDir, '..')
const gitDir = path.join(projectRoot, '.git')
const localHookBin = path.join(projectRoot, 'node_modules', '.bin', process.platform === 'win32' ? 'simple-git-hooks.cmd' : 'simple-git-hooks')

if (!existsSync(gitDir)) {
  console.log('[INFO] No .git folder found, skipping git hooks setup')
  process.exit(0)
}

const gitCheck = spawnSync('git', ['--version'], {
  cwd: projectRoot,
  stdio: 'ignore',
})

if (gitCheck.status !== 0) {
  console.log('[INFO] git is not available, skipping git hooks setup')
  process.exit(0)
}

if (!existsSync(localHookBin)) {
  console.log('[INFO] simple-git-hooks is not installed yet, skipping git hooks setup')
  process.exit(0)
}

const hookInstall = spawnSync(localHookBin, [], {
  cwd: projectRoot,
  stdio: 'inherit',
})

process.exit(hookInstall.status ?? 1)
