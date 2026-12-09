// node-pty liefert den spawn-helper ohne Ausführrecht aus. Ohne das Recht
// scheitert jeder Start eines Terminals mit „posix_spawnp failed“.
import { chmodSync, existsSync } from 'node:fs'
import { join, resolve } from 'node:path'

const prebuilds = resolve(import.meta.dirname, '../../node_modules/node-pty/prebuilds')

for (const platform of ['darwin-arm64', 'darwin-x64']) {
  const helper = join(prebuilds, platform, 'spawn-helper')
  if (existsSync(helper)) chmodSync(helper, 0o755)
}
