// Jede Ansicht, die eine Session mit Namen zeigt, nimmt ihn aus `titleOf`
// (src/renderer/src/status.ts): Eine Session ohne Titel heißt überall gleich,
// auch in der Liste „Beendet“, die das E2E nicht erreicht (Feinschliff 10).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// „Beendet“ und „Archiv“ zeigen den Namen über `SessionListLabel` (codebase-quality/11).
const views = ['SessionTile', 'SessionHeader', 'SessionSwitcher', 'SessionPicker', 'SessionListLabel']

it('jede Ansicht, auch die Liste „Beendet“, nimmt den Namen aus derselben Funktion (Feinschliff 10)', () => {
  for (const view of views) {
    const source = readFileSync(join(process.cwd(), 'src/renderer/src/components', `${view}.vue`), 'utf8')
    expect(source, view).toMatch(/import \{[^}]*\btitleOf\b[^}]*\} from '\.\.\/status'/)
    expect(source, view).toMatch(/titleOf\((props\.)?(session|selected|session\.value)\)/)
    // Kein eigener Ersatz für einen fehlenden Titel.
    expect(source, view).not.toMatch(/['"]–['"]|common\.untitled/)
  }
})
