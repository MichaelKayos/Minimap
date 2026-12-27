/**
 * Die Liste des Dialogs „Projekt einrichten“, nach Zweck geordnet: was Agenten
 * lesen, wo die Tickets liegen, was das Board braucht. Oben steht, was
 * geschieht; was schon da ist und bleibt, steht für sich.
 */
import type { SetupPlanItem } from '../../../shared/setup/model'
import { shownPath } from './setup-state'

/** Wer den Skill-Ordner liest: Claude Code `.claude/skills/`, die übrigen Agenten `.agents/skills/`. */
type SkillAgent = 'claude' | 'agents'

export type SetupGroupId = 'agents' | 'tickets' | 'board'

/**
 * Eine Zeile der Liste: ein Eintrag für sich, oder mehrere neue Dateien eines
 * Ordners in einer Zeile (`docs/agents/` mit drei Namen).
 */
export type SetupRow =
  | { kind: 'item'; item: SetupPlanItem; agent?: SkillAgent }
  | { kind: 'folder'; folder: string; items: SetupPlanItem[] }

export interface SetupGroup {
  id: SetupGroupId
  /** Die Einträge, die angelegt oder ergänzt werden, ohne die Startvorlagen. */
  items: SetupPlanItem[]
  /** Dieselben Einträge als Zeilen. */
  rows: SetupRow[]
  /** Nur beim Board: die Startvorlagen, die angelegt werden. Sie stehen in einer Zeile. */
  templates: SetupPlanItem[]
  created: number
  extended: number
}

export interface SetupGroups {
  /** In fester Folge; eine Gruppe, in der nichts geschieht, fehlt. */
  changing: SetupGroup[]
  unchanged: SetupPlanItem[]
}

const ORDER: readonly SetupGroupId[] = ['agents', 'tickets', 'board']

/** Das erste Feature gehört zu den Tickets, nicht zu den Anweisungen. */
const FEATURE_TEMPLATES = new Set(['feature-spec', 'feature-ticket'])

function groupOf(item: SetupPlanItem): SetupGroupId {
  if (item.kind === 'folder') return 'tickets'
  if (item.kind === 'content') return item.template && FEATURE_TEMPLATES.has(item.template) ? 'tickets' : 'agents'
  return 'board'
}

/** Ordner vor ihrem Inhalt, im Board die Konfiguration vor dem Protokoll. */
const rank = (item: SetupPlanItem): number =>
  ({ folder: 0, workflow: 1, record: 2 } as Record<string, number>)[item.kind] ?? 3

const changes = (item: SetupPlanItem): boolean => item.action === 'create' || item.action === 'section'

/** Die Ordner des Standard-Skills stehen beim Haken, nicht in den Gruppen (setup-onboarding/07). */
export const skillItems = (items: readonly SetupPlanItem[]): SetupPlanItem[] =>
  items.filter((item) => item.kind === 'skill')

const agentOf = (item: SetupPlanItem): SkillAgent | undefined =>
  item.path.startsWith('.claude/') ? 'claude' : item.path.startsWith('.agents/') ? 'agents' : undefined

/** Die Zeilen der Skill-Gruppe, jede mit dem Agenten, der den Ordner liest. */
export const skillRows = (items: readonly SetupPlanItem[]): SetupRow[] =>
  items.map((item): SetupRow => {
    const agent = agentOf(item)
    return agent ? { kind: 'item', item, agent } : { kind: 'item', item }
  })

/** Das Zustandswort der Skill-Gruppe: Zahl der neuen Ordner, oder „schon da“, wenn keiner fehlt; ohne Plan leer. */
type SkillState = { kind: 'none' } | { kind: 'present' } | { kind: 'new'; created: number }

export function skillState(checked: boolean, items: readonly SetupPlanItem[]): SkillState {
  if (!checked || items.length === 0) return { kind: 'none' }
  const created = items.filter((item) => item.action === 'create').length
  return created > 0 ? { kind: 'new', created } : { kind: 'present' }
}

export function groupPlan(all: readonly SetupPlanItem[]): SetupGroups {
  const items = all.filter((item) => item.kind !== 'skill')
  const changing = ORDER.map((id): SetupGroup => {
    const mine = items.filter((item) => changes(item) && groupOf(item) === id)
    const templates = mine.filter((item) => item.kind === 'template')
    const rest = mine.filter((item) => item.kind !== 'template')
    // `sort` ist stabil: Innerhalb eines Rangs bleibt die Folge des Plans.
    rest.sort((a, b) => rank(a) - rank(b))
    return {
      id,
      items: rest,
      rows: rowsOf(rest),
      templates,
      created: mine.filter((item) => item.action === 'create').length,
      extended: mine.filter((item) => item.action === 'section').length
    }
  }).filter((group) => group.created + group.extended > 0)
  return { changing, unchanged: items.filter((item) => !changes(item)) }
}

/**
 * Neue Dateien, die direkt nacheinander im selben Unterordner liegen, teilen
 * sich eine Zeile. Dateien ganz oben im Ordner, Ordner selbst und ergänzte
 * Dateien stehen für sich: Bei ihnen zählt jede einzeln.
 */
export function rowsOf(items: readonly SetupPlanItem[]): SetupRow[] {
  const rows: SetupRow[] = []
  for (const item of items) {
    const { folder } = splitPath(item)
    const joinable = item.kind === 'content' && item.action === 'create' && folder !== ''
    const last = rows.at(-1)
    if (joinable && last?.kind === 'folder' && last.folder === folder) last.items.push(item)
    else if (joinable) rows.push({ kind: 'folder', folder, items: [item] })
    else rows.push({ kind: 'item', item })
  }
  // Ein Ordner mit nur einer Datei ist eine gewöhnliche Zeile.
  return rows.map((row) =>
    row.kind === 'folder' && row.items.length === 1 ? { kind: 'item', item: row.items[0] as SetupPlanItem } : row
  )
}

/**
 * Ordner und Name getrennt, damit das Auge den Namen findet:
 * `docs/agents/domain.md` → `docs/agents/` und `domain.md`. Ein Ordner ist ganz Name.
 */
export function splitPath(item: SetupPlanItem): { folder: string; name: string } {
  const path = shownPath(item)
  if (item.kind === 'folder') return { folder: '', name: path }
  if (item.kind === 'skill') {
    const cut = item.path.lastIndexOf('/') + 1
    return { folder: item.path.slice(0, cut), name: `${item.path.slice(cut)}/` }
  }
  const cut = path.lastIndexOf('/') + 1
  return { folder: path.slice(0, cut), name: path.slice(cut) }
}

/** Der Dateiname einer Startvorlage ohne `.md`, wie im Picker. */
export const templateName = (item: SetupPlanItem): string =>
  item.path.slice(item.path.lastIndexOf('/') + 1).replace(/\.md$/, '')
