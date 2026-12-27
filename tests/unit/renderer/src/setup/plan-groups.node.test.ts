import { describe, expect, it } from 'vitest'
import type { SetupPlanItem } from '@src/shared/setup/model'
import {
  groupPlan,
  rowsOf,
  splitPath,
  templateName,
  type SetupGroup,
  type SetupGroupId
} from '@src/renderer/src/setup/plan-groups'

const content = (
  path: string,
  action: SetupPlanItem['action'] = 'create',
  template?: SetupPlanItem['template']
): SetupPlanItem => ({ path, kind: 'content', action, ...(template ? { template } : {}) })

/** Ein Plan in der Folge, wie `itemsOf` ihn liefert. */
const plan: SetupPlanItem[] = [
  content('AGENTS.md', 'section', 'agents-section'),
  content('CLAUDE.md', 'skip', 'claude-import'),
  content('GLOSSARY.md', 'create', 'glossary'),
  content('docs/agents/issue-tracker.md', 'create', 'issue-tracker'),
  content('.scratch/erste-schritte/spec.md', 'create', 'feature-spec'),
  content('.scratch/erste-schritte/issues/01-einrichtung-pruefen.md', 'create', 'feature-ticket'),
  { path: '.scratch', kind: 'folder', action: 'create' },
  { path: '.minimap/templates/umsetzen.md', kind: 'template', action: 'create' },
  { path: '.minimap/templates/review.md', kind: 'template', action: 'skip' },
  { path: '.minimap/templates/grilling.md', kind: 'template', action: 'create' },
  { path: '.minimap/workflow.json', kind: 'workflow', action: 'create' },
  { path: '.minimap/setup.json', kind: 'record', action: 'create' }
]

/** Die Gruppe mit dieser ID; fehlt sie, scheitert der Test hier. */
function group(items: SetupPlanItem[], id: SetupGroupId): SetupGroup {
  const found = groupPlan(items).changing.find((one) => one.id === id)
  if (!found) throw new Error(`Gruppe ${id} fehlt`)
  return found
}

describe('Liste des Dialogs „Projekt einrichten“ (setup-onboarding/02)', () => {
  it('ordnet nach Zweck: Anweisungen, Tickets, Board', () => {
    expect(groupPlan(plan).changing.map(({ id }) => id)).toEqual(['agents', 'tickets', 'board'])
    expect(group(plan, 'agents').items.map(({ path }) => path)).toEqual([
      'AGENTS.md',
      'GLOSSARY.md',
      'docs/agents/issue-tracker.md'
    ])
  })

  it('stellt den Ticket-Ordner vor das erste Feature', () => {
    const tickets = group(plan, 'tickets')
    expect(tickets.items.map(({ path }) => path)).toEqual([
      '.scratch',
      '.scratch/erste-schritte/spec.md',
      '.scratch/erste-schritte/issues/01-einrichtung-pruefen.md'
    ])
  })

  it('fasst die Startvorlagen zusammen und stellt die Konfiguration vor das Protokoll', () => {
    const board = group(plan, 'board')
    expect(board.items.map(({ path }) => path)).toEqual(['.minimap/workflow.json', '.minimap/setup.json'])
    expect(board.templates.map(templateName)).toEqual(['umsetzen', 'grilling'])
    expect(board.created).toBe(4)
  })

  it('zählt Angelegtes und Ergänztes je Gruppe getrennt', () => {
    const agents = group(plan, 'agents')
    expect([agents.created, agents.extended]).toEqual([2, 1])
  })

  it('lässt, was bleibt, aus den Gruppen heraus und Gruppen ohne Änderung weg', () => {
    const { changing, unchanged } = groupPlan(
      plan.map((item) => (item.kind === 'content' ? item : { ...item, action: 'skip' as const }))
    )
    expect(changing.map(({ id }) => id)).toEqual(['agents', 'tickets'])
    expect(unchanged.map(({ path }) => path)).toContain('.minimap/setup.json')
    expect(groupPlan(plan).unchanged.map(({ path }) => path)).toEqual(['CLAUDE.md', '.minimap/templates/review.md'])
  })

  it('trennt Ordner und Namen; ein Ordner ist ganz Name', () => {
    expect(splitPath(content('docs/agents/domain.md'))).toEqual({ folder: 'docs/agents/', name: 'domain.md' })
    expect(splitPath(content('AGENTS.md'))).toEqual({ folder: '', name: 'AGENTS.md' })
    expect(splitPath({ path: 'docs/tickets', kind: 'folder', action: 'create' })).toEqual({
      folder: '',
      name: 'docs/tickets/'
    })
  })

  it('lässt die Ordner des Standard-Skills aus den Gruppen; sie stehen beim Haken (setup-onboarding/07)', () => {
    const skill: SetupPlanItem[] = [
      { path: '.claude/skills/minimap-tickets', kind: 'skill', action: 'create' },
      { path: '.agents/skills/minimap-tickets', kind: 'skill', action: 'skip' }
    ]
    const { changing, unchanged } = groupPlan([...plan, ...skill])
    expect(changing.flatMap((one) => one.items).some(({ kind }) => kind === 'skill')).toBe(false)
    expect(unchanged.some(({ kind }) => kind === 'skill')).toBe(false)
    expect(splitPath(skill[0]!)).toEqual({ folder: '.claude/skills/', name: 'minimap-tickets/' })
  })

  it('fasst neue Dateien eines Unterordners in einer Zeile zusammen, nicht aber oben liegende oder ergänzte', () => {
    const rows = rowsOf([
      content('AGENTS.md'),
      content('GLOSSARY.md'),
      content('docs/agents/issue-tracker.md'),
      content('docs/agents/domain.md'),
      content('docs/adr/README.md'),
      content('docs/agents/extra.md', 'section')
    ])
    expect(
      rows.map((row) =>
        row.kind === 'item'
          ? row.item.path
          : `${row.folder}{${row.items
              .map(splitPath)
              .map(({ name }) => name)
              .join(',')}}`
      )
    ).toEqual([
      'AGENTS.md',
      'GLOSSARY.md',
      'docs/agents/{issue-tracker.md,domain.md}',
      'docs/adr/README.md',
      'docs/agents/extra.md'
    ])
  })
})
