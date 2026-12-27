// Das AppImage entpacken (release-workflow/02): check-linux-package.mjs prüft
// seinen Inhalt, smoke-linux-package.mjs liest daraus die Fuses des Programms.
// `--appimage-extract` braucht kein FUSE.
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** Ein AppImage statt des entpackten Ordners aus dist/linux-unpacked. */
export function isAppImage(path) {
  return path.endsWith('.AppImage')
}

/** Entpackt `appImage` in einen eigenen Ordner auf Zeit; `root` ist dessen squashfs-root, `remove` räumt auf. */
export function extractAppImage(appImage) {
  const work = mkdtempSync(join(tmpdir(), 'minimap-appimage-'))
  const remove = () => rmSync(work, { recursive: true, force: true })
  chmodSync(appImage, 0o755)
  const run = spawnSync(appImage, ['--appimage-extract'], { cwd: work, stdio: 'ignore' })
  const root = join(work, 'squashfs-root')
  if (run.status === 0 && existsSync(root)) return { root, remove }
  remove()
  return { problem: `Das AppImage ließ sich nicht entpacken: ${appImage}` }
}
