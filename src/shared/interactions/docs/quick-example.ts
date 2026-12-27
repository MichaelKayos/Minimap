/**
 * Ein kopierbarer Aufruf je Kurztyp für get_docs `quick/<typ>` (agent-driven-interactions/46, Q70): der Inhalt für
 * create_interaction und die Nutzlast des Ereignisses `answer`, wenn der Nutzer wie im Beispiel antwortet.
 * Informierende Typen (quiz, report, architecture) haben keine Antwort.
 *
 * Ein neuer Kurztyp ohne Beispiel bricht die Typprüfung (`satisfies Record<QuickTypeName, …>`); der Vertragstest
 * schickt jedes Beispiel durch die echte Prüfung und vergleicht seine Form mit der Fixture des Typs.
 */
import type { QuickTypeName } from '../quick'
import type { DocCall, QuickExample } from './examples'
import { ENGINEERING_EXAMPLES } from './quick-examples-engineering'
import { EVERYDAY_EXAMPLES } from './quick-examples-everyday'

const QUICK_EXAMPLES = { ...EVERYDAY_EXAMPLES, ...ENGINEERING_EXAMPLES } as const satisfies Record<
  QuickTypeName,
  QuickExample
>

/** Der Aufruf und, wenn der Typ eine hat, die Antwort zum Beispiel des Kurztyps. */
export function quickExampleOf(type: QuickTypeName): { call: DocCall; answer?: Record<string, unknown> } {
  const example: QuickExample = QUICK_EXAMPLES[type]
  const call: DocCall = {
    name: 'create_interaction',
    arguments: { requestKey: `docs-${type}-1`, content: example.content }
  }
  return example.answer ? { call, answer: { ...example.answer } } : { call }
}
