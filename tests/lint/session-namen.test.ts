// Jede Ansicht, die eine Session mit Namen zeigt, nimmt ihn aus `titleOf`
// (src/renderer/src/sessions/status.ts): Eine Session ohne Titel heißt überall gleich,
// auch in der Liste „Beendet“, die das E2E nicht erreicht (Feinschliff 10).
// Kachel und Kopfzeile dürfen ihn über `startTitle` aus `session-facts.ts`
// nehmen; das ruft selbst `titleOf` (ADR 0010: Logik in TypeScript).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

// „Beendet“ und „Archiv“ zeigen den Namen über `SessionListLabel` (codebase-quality/11).
const views = ['SessionTile', 'SessionHeader', 'SessionPicker', 'SessionListLabel']

it('jede Ansicht, auch die Liste „Beendet“, nimmt den Namen aus derselben Funktion (Feinschliff 10)', () => {
  for (const view of views) {
    const source = readFileSync(join(process.cwd(), 'src/renderer/src/components/sessions', `${view}.vue`), 'utf8')
    if (/import \{[^}]*\bstartTitle\b[^}]*\} from '\.\.\/\.\.\/sessions\/session-facts'/.test(source)) {
      expect(source, view).toMatch(/startTitle\((props\.)?session\b/)
    } else {
      expect(source, view).toMatch(/import \{[^}]*\btitleOf\b[^}]*\} from '\.\.\/\.\.\/sessions\/status'/)
      expect(source, view).toMatch(/titleOf\((props\.)?(session|selected|session\.value)\)/)
    }
    // Kein eigener Ersatz für einen fehlenden Titel.
    expect(source, view).not.toMatch(/['"]–['"]|common\.untitled/)
  }
  const facts = readFileSync(join(process.cwd(), 'src/renderer/src/sessions/session-facts.ts'), 'utf8')
  expect(facts).toMatch(/import \{[^}]*\btitleOf\b[^}]*\} from '\.\/status'/)
  expect(facts).toMatch(/: titleOf\(session\)/)
  expect(facts).not.toMatch(/['"]–['"]|common\.untitled/)
})
