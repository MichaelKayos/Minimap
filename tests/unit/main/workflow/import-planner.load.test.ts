/**
 * Der Import an der Grenze der Quelle (`IMPORT_SOURCE_LIMITS`, 5000 Dateien zu
 * rund 3 KB mit Frontmatter wie in der Fixture), workflow-board/60. Übersicht
 * und Plan brauchen dafür Sekunden und laufen darum im Worker des Planers; den
 * Hauptprozess kostet nur das Kopieren der Dateien hinüber und des Plans
 * zurück. `postMessage` serialisiert im sendenden Thread und liest im
 * empfangenden (V8 `ValueSerializer`, hier `v8.serialize`/`v8.deserialize`):
 * Den Hauptprozess kosten das Serialisieren der Dateien und das Lesen des Plans.
 * Beides geht in Teilen (`chunked`, `splitPlan`); das Kriterium ist die
 * längste Zeit, die der Hauptprozess am Stück steht.
 */
import { deserialize, serialize } from 'node:v8'
import { describe, expect, it } from 'vitest'
import { IMPORT_SOURCE_LIMITS } from '@src/main/workflow/import-limits'
import { importSession } from '@src/shared/workflow/import/session'
import { chunked, joinPlan, splitPlan } from '@src/main/adapters/import-planner/protocol'
import { defaultImportMapping } from '@src/shared/workflow/import/survey-model'

const FILLER = 'Im Leserkonto steht neben jedem Medium „Verlängern“. Ein längerer Absatz mit Text. '.repeat(30)

/** Je 100 Dateien ein Epic, je 10 ein Feature, sonst PBIs. */
function generated() {
  return Array.from({ length: IMPORT_SOURCE_LIMITS.maxFiles }, (_, index) => {
    const type = index % 100 === 0 ? 'Epic' : index % 10 === 0 ? 'Feature' : 'PBI'
    const parent = index % 100 === 0 ? '' : `parent: "[[N${index - (index % (type === 'Feature' ? 100 : 10))}]]"\n`
    const head = `type: ${type}\npbl-id: "PBI-${index}"\n${parent}status: In Progress\norder: ${index % 10}\nmoscow: Must\nassignee: "[[Erika Beispiel]]"\ncreated: 2026-10-01\ntags:\n  - konto\n  - verlaengerung\n`
    const text = `---\n${head}---\n${FILLER}\n\n## Akzeptanzkriterien\n\n- [ ] Der Knopf fehlt.\n- [x] Die Frist steht.\n`
    return { path: `Backlog/${Math.floor(index / 100)}/N${index}.md`, text }
  })
}

const existing = { featureFolders: [], epics: [], importedFrom: [] }
const labels = { withoutFeature: 'Ohne Feature' }

/** Die längste Zeit, die `work` für eines der `items` braucht, in ms. */
function longest<T>(items: readonly T[], work: (item: T) => unknown): number {
  let most = 0
  for (const item of items) {
    const started = performance.now()
    work(item)
    most = Math.max(most, performance.now() - started)
  }
  return most
}

describe('Import an der Grenze der Quelle', () => {
  it(
    'der Hauptprozess steht je Nachricht unter 300 ms; Übersicht und Plan rechnet der Worker',
    { timeout: 120_000 },
    () => {
      const files = generated()
      expect(files).toHaveLength(IMPORT_SOURCE_LIMITS.maxFiles)
      // Aufwärmen: Module und JIT zählen nicht mit.
      deserialize(serialize(files.slice(0, 100)))
      const sentParts = chunked(files, ({ path, text }) => path.length + text.length)
      const toWorker = longest(sentParts, serialize)

      const working = performance.now()
      const session = importSession(sentParts.flat())
      const survey = session.survey()
      const plan = session.plan({ mapping: defaultImportMapping(survey), existing, labels })
      const inWorker = performance.now() - working
      if ('reason' in plan) throw new Error(plan.reason)

      const { parts, rest } = splitPlan(plan)
      const messages = [...parts, rest].map((part) => serialize(part))
      const fromWorker = longest(messages, deserialize)
      const whole = performance.now()
      deserialize(serialize(plan))
      const unsplit = performance.now() - whole

      console.info(
        `Import ${files.length} Dateien: längste Nachricht hinüber ${toWorker.toFixed(0)} ms (${sentParts.length} Teile), ` +
          `im Worker ${inWorker.toFixed(0)} ms, längste Nachricht zurück ${fromWorker.toFixed(0)} ms ` +
          `(${messages.length} Teile; am Stück wären es ${unsplit.toFixed(0)} ms)`
      )
      expect(joinPlan(rest, parts).counts).toMatchObject({ epic: 50, feature: 450 })
      expect(Math.max(toWorker, fromWorker)).toBeLessThan(300)
    }
  )
})
