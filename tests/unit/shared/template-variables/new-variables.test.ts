import { describe, expect, it } from 'vitest'
import { entryPath } from '@src/shared/brands'
import { columnOf } from '@src/shared/workflow/board'
import { fillStartPlaceholders, startNeedsGit } from '@src/shared/template-variables/start'
import { substitute } from '@src/shared/template-variables/substitute'
import type { PromptTicket, TemplateContext } from '@src/shared/template-variables/types'
import { boardSessionPrompt, sessionPrompt } from '@src/shared/workflow/prompt'
import { config } from '../workflow/board.testutil'

const ticket: PromptTicket = {
  path: '.scratch/beispiel/issues/01-erstes.md',
  title: 'Erstes Ticket',
  type: 'bug',
  status: 'ready-for-agent',
  stage: '',
  references: []
}
const feature = { title: 'Beispiel', path: entryPath('.scratch/beispiel'), hasSpec: true, epic: 'plattform' }
const withEpics = { ...config, epics: [{ id: 'plattform', title: 'Plattform', description: '', features: [] }] }

const fill = (text: string, use: Parameters<typeof substitute>[1], context: TemplateContext) =>
  substitute(text, use, context).text

describe('neue Variablen im Ticket (Q12)', () => {
  it('setzt Titel, Status, Typ und Spalte des Tickets ein, in beiden Sprachen', () => {
    const column = config.columns.find(({ id }) => id === columnOf(ticket, config))?.title
    expect(
      fill('{{ticket-titel}}|{{ticket-status}}|{{ticket-typ}}|{{spalte}}', 'ticket-session', { ticket, config })
    ).toBe(`Erstes Ticket|ready-for-agent|bug|${column}`)
    expect(fill('{{ticket-title}}|{{ticket-type}}|{{column}}', 'ticket-session', { ticket, config })).toBe(
      `Erstes Ticket|bug|${column}`
    )
  })

  it('setzt Feature, Ordner und Titel des Epics aus dem Feature des Tickets ein', () => {
    const text = '{{feature}} in {{feature-ordner}} ({{epic-titel}}, {{epic-title}}, {{feature-folder}})'
    expect(sessionPrompt(text, ticket, feature, withEpics, 'de')).toBe(
      'Beispiel in .scratch/beispiel (Plattform, Plattform, .scratch/beispiel)'
    )
  })

  it('nennt ohne Eintrag in der Konfiguration die ID des Epics, ohne Epic nichts', () => {
    expect(sessionPrompt('[{{epic-titel}}]', ticket, feature, config, 'de')).toBe('[plattform]')
    expect(sessionPrompt('[{{epic-titel}}]', ticket, { ...feature, epic: '' }, config, 'de')).toBe('[]')
  })

  it('kennt Feature und Epic auch im Board des Features', () => {
    expect(boardSessionPrompt('{{feature}}/{{feature-ordner}}/{{epic-titel}}', feature, 'en', withEpics)).toBe(
      'Beispiel/.scratch/beispiel/Plattform'
    )
  })

  it('kennt Feature und Ordner im neuen Feature und den Titel im Epic', () => {
    const newFeature = { title: 'Neu', path: '.scratch/neu', description: '' }
    expect(fill('{{feature}} {{feature-ordner}}', 'feature-session', { newFeature })).toBe('Neu .scratch/neu')
    const epic = { id: 'plattform', title: 'Plattform', description: '', features: [] }
    expect(fill('{{epic-titel}} {{epic}}', 'epic-session', { epic })).toBe('Plattform plattform')
  })

  it('lässt {{name}} wie heute: im Feature dessen Titel, im Epic dessen Titel', () => {
    expect(boardSessionPrompt('{{name}}', feature, 'de')).toBe('Beispiel')
    const epic = { id: 'plattform', title: 'Plattform', description: '', features: [] }
    expect(fill('{{name}}', 'epic-session', { epic })).toBe('Plattform')
  })

  it('lässt Variablen des Starts in der Sitzungsvorlage stehen, damit der Start sie einsetzt', () => {
    const text = '{{branch}} {{base}} {{datum}} {{projekt}} {{anbieter}} {{modell}} {{sprache}} {{umgebung}}'
    expect(sessionPrompt(text, ticket, feature, config, 'de')).toBe(text)
  })

  it('lässt Unbekanntes stehen', () => {
    expect(sessionPrompt('{{gibts-nicht}} {{feature}}', ticket, feature, config, 'de')).toBe('{{gibts-nicht}} Beispiel')
  })
})

describe('Variablen des Starts', () => {
  const start: TemplateContext = {
    git: { branch: 'feature/x', base: 'main' },
    environment: { name: 'minimap', path: '/projekte/minimap' },
    date: '2026-12-21',
    language: 'en',
    provider: 'claude',
    model: 'opus'
  }

  it('setzt Projekt, Umgebung, Datum, Sprache, Anbieter, Modell, Branch und Basis ein, in beiden Sprachen', () => {
    expect(
      fillStartPlaceholders(
        '{{projekt}} {{umgebung}} {{datum}} {{sprache}} {{anbieter}} {{modell}} {{branch}} {{base}}',
        start
      )
    ).toBe('minimap /projekte/minimap 2026-12-21 en claude opus feature/x main')
    expect(
      fillStartPlaceholders('{{project}} {{environment}} {{date}} {{language}} {{provider}} {{model}}', start)
    ).toBe('minimap /projekte/minimap 2026-12-21 en claude opus')
  })

  it('nimmt im Worktree Branch und Basis des Worktrees, nicht die gelesenen', () => {
    const worktree = { name: 'wt', branch: 'wt/branch', base: 'develop' }
    expect(fillStartPlaceholders('{{worktree}} {{branch}} {{base}}', { ...start, worktree })).toBe(
      'wt wt/branch develop'
    )
  })

  it('lässt ohne Repository Branch und Basis leer, ohne Leerraum am Zeilenende', () => {
    expect(fillStartPlaceholders('Branch: {{branch}}\nBasis: {{base}}\nEnde', {})).toBe('Branch:\nBasis:\nEnde')
  })

  it('lässt einen Text ohne Variablen des Starts unverändert, auch seinen Leerraum', () => {
    expect(fillStartPlaceholders('{{ticket-titel}}  \n{{x}}', start)).toBe('{{ticket-titel}}  \n{{x}}')
  })

  it('liest Git nur, wenn der Text Branch oder Basis nennt', () => {
    expect(startNeedsGit('Auf {{branch}}')).toBe(true)
    expect(startNeedsGit('Von {{base}}')).toBe(true)
    expect(startNeedsGit('{{datum}} {{worktree}} {{gibts-nicht}}')).toBe(false)
  })

  it('setzt {{projekt}} auch in Setup-Vorlagen ein, wie {{project}}', () => {
    const setup = { project: 'minimap', tickets: '.scratch' }
    expect(fill('{{projekt}} {{project}}', 'setup', { setup })).toBe('minimap minimap')
  })
})
