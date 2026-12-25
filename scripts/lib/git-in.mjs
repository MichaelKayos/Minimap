import { spawnSync } from 'node:child_process'

/** git im Ordner `root`: `git(args)` liefert `{ status, stdout }`; `status` null heißt nicht gestartet oder abgebrochen. */
export const gitIn = (root) => (args) => {
  const { status, stdout } = spawnSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 })
  return { status, stdout: stdout ?? '' }
}
