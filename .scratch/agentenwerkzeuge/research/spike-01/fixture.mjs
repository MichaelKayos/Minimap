// Spike agentenwerkzeuge/01: ein kleiner Projektordner im Temp-Ordner als Umgebung.
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

export function makeEnvironment(prefix = 'minimap-spike-env-') {
  const root = mkdtempSync(join(tmpdir(), prefix))
  const files = {
    '.scratch/agentenwerkzeuge/notiz.md': '# Notiz\n\nKennwort im Bereich: ROTKEHLCHEN\n',
    '.scratch/agent-harness/geheim.md': '# Geheim\n\nKennwort ausserhalb: ZAUNKOENIG\n',
    '.scratch-x/a.md': '# Nachbarordner mit gleichem Anfang\n',
    'docs/b.md': '# Doku ausserhalb von .scratch\n',
    'package.json': '{ "name": "fixture" }\n'
  }
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text)
  }
  return root
}
