/** Fenster, Konfiguration und Vorlagen für die Tests der Workflow-Routen (workflow.test.ts). */
import { vi } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfigState } from '@src/shared/workflow/model'

export type FakeContents = {
  name: string
  destroyed: boolean
  isDestroyed: () => boolean
  send: ReturnType<typeof vi.fn>
}
export type FakeWindow = { environment: { path: string }; contents: FakeContents }

export function contentsOf(name: string): FakeContents {
  const contents: FakeContents = { name, destroyed: false, isDestroyed: () => contents.destroyed, send: vi.fn() }
  return contents
}
export const windowOf = (path: string, contents: FakeContents): FakeWindow => ({ environment: { path }, contents })

export const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

/** Ein vollständiger Stand: Was die Route meldet, prüft `publish` im Entwicklungs-Build gegen den Vertrag. */
export const config = (source: 'repo' | 'local', extra: Partial<WorkflowConfigState> = {}): WorkflowConfigState => ({
  config: defaultConfig(titles, 'p', 'f', 'b'),
  source,
  ...(source === 'repo' ? { hash: 'h1' } : {}),
  ...extra
})

/** Eine Vorlage, wie die Oberfläche sie schickt, und wie die Route sie gespeichert meldet. */
export const content = { name: 'Bauen', description: '', entries: [], defaults: [], prompt: 'p' }
export const saved = { kind: 'saved', template: { id: 'a', origin: 'local', ...content } } as const

export const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 5))
export const sentTo = (contents: FakeContents, entry: { channel: string }): unknown[] =>
  contents.send.mock.calls.filter(([channel]) => channel === entry.channel).map(([, value]) => value)

/** Was `readTemplateLists` liefert: je Vorlage ihre ID und ihre Einstiege (always-on-agents/05). */
export const templateLists = (repo: Record<string, string[]>, local: Record<string, string[]> = {}) => ({
  repo: Object.entries(repo).map(([id, entries]) => ({ id, entries })),
  local: Object.entries(local).map(([id, entries]) => ({ id, entries })),
  invalid: []
})
