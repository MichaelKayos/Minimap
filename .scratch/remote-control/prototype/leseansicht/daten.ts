/** Sessions, die Minimap nur lesen kann: im Terminal, mit offener Frage, in VS Code und beendet. Antworten für die echte Leseansicht. */
import type { ClickdummyData } from '@clickdummy/kit'
import { contract } from '@src/shared/contract'
import type { HistoryEntry, Session } from '@src/shared/session'
import { sid } from '@tests/fakes/session-id'
import { sessions as phoneSessions } from '../ausbau/daten'

const now = Date.UTC(2026, 11, 24, 10, 0)
const base = { cwd: '/beispiel/nordlicht', lastActivity: now, archived: false, subagents: [] }
export const readings: Record<string, Session> = {
  laeuft: { ...base, id: sid('lesen-1'), status: 'running', location: 'terminal', origin: 'cli', title: 'Suchindex auf Teilstrings umstellen', model: 'claude-opus-5-6' },
  frage: { ...base, id: sid('lesen-2'), status: 'needs-you', waitingFor: 'input needed', location: 'terminal', origin: 'cli', title: 'Migration der Rechnungstabelle', model: 'claude-sonnet-5-6' },
  vscode: { ...base, id: sid('lesen-3'), status: 'free', location: 'terminal', hostApp: 'vscode', origin: 'vscode', title: 'Barrierefreiheit der Anmeldung', model: 'claude-sonnet-5-6' },
  beendet: { ...base, id: sid('lesen-4'), status: 'ended', location: 'nowhere', origin: 'app', title: 'Release-Notizen für 0.14', model: 'claude-haiku-5-5' }
}
const sources: Record<string, string> = { laeuft: 's-extern', frage: 's-extern-frage', vscode: 's-vscode', beendet: 's-frei' }
const source = (name: string) => phoneSessions().find((session) => session.id === sources[name])
const nameOf = (id: string): string => Object.keys(readings).find((name) => readings[name]!.id === id) ?? 'laeuft'
/** Der Verlauf mit Zielen, wie ihn der Leser liefert: der n-te Aufruf eines Werkzeugs bekommt sein n-tes Ziel. */
export function historyOf(id: string): HistoryEntry[] {
  const seen: Record<string, number> = {}
  return (source(nameOf(id))?.history ?? []).map((entry) => {
    if (entry.kind !== 'tool') return entry
    const at = (seen[entry.name] = (seen[entry.name] ?? -1) + 1)
    return { ...entry, target: targets[entry.name]?.[at] }
  })
}
export const requestOf = (id: string) => source(nameOf(id))?.request

export const data: ClickdummyData = ({ answer }) => {
  answer(contract.sessions.history, (id) => historyOf(String(id)))
}
/** Last: vierzig Runden, damit Lesen und Springen im langen Verlauf auffallen. */
export const longHistory = (id: string): HistoryEntry[] => Array.from({ length: 40 }, () => historyOf(id)).flat()
export const loadData: ClickdummyData = ({ answer }) => {
  answer(contract.sessions.history, (id) => longHistory(String(id)))
}

const targets: Record<string, string[]> = {
  Read: ['src/main/search/index.ts', 'src/main/search/tokens.ts', 'tests/unit/search/index.test.ts'],
  Grep: ['tokenize\\('],
  Edit: ['src/main/search/index.ts', 'src/main/search/tokens.ts'],
  Write: ['src/main/search/trigrams.ts'],
  Bash: ['npm run bench -- search', 'npx vitest run tests/unit/search']
}
/** Was ein Aufruf las, änderte oder ausführte. Der Entwurf zählt je Zeile von vorn. */
export const targetsOf = (name: string, count: number): string[] => (targets[name] ?? []).slice(0, count)
