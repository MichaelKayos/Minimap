/**
 * Der Ereigniskatalog mit Namen für Menschen. `name` ist der technische Name; die Ereignisse `pull-requests.*` baut Ticket 71.
 * Felder sind der Filter `where`. In der App kämen Gruppen und Felder aus dem Katalog, die Namen aus den Texten.
 */

export interface EventField {
  key: string
  label: string
  /** Auswahl aus dem Projekt oder dem Schema. */
  options: { value: string; label: string }[]
}

export interface CatalogueEvent {
  /** Frei als Text: Der Entwurf muss auch ohne die Erweiterung übersetzen, die das Ereignis bringt. */
  name: string
  group: string
  label: string
  fields: EventField[]
  /** Satz für die Übersicht, mit den gewählten Werten. */
  sentence?: (where: Record<string, string>) => string
}

const words = (values: Record<string, string>) => Object.entries(values).map(([value, label]) => ({ value, label }))
const same = (...values: string[]) => values.map((value) => ({ value, label: value }))

const label: EventField = {
  key: 'label',
  label: 'Label',
  options: same('ready-for-dev', 'ready-for-feedback', 'done', 'blocked', 'autopilot')
}
const column: EventField = {
  key: 'to',
  label: 'Neue Spalte',
  options: words({ ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen' })
}

export const catalogue: CatalogueEvent[] = [
  {
    name: 'pull-requests.label-added',
    group: 'Pull Request',
    label: 'Label gesetzt',
    fields: [label],
    sentence: (where) => (where['label'] ? `Label „${where['label']}“ gesetzt` : 'Ein Label gesetzt')
  },
  { name: 'pull-requests.opened', group: 'Pull Request', label: 'Angelegt', fields: [] },
  { name: 'pull-requests.ready-for-review', group: 'Pull Request', label: 'Bereit für Review', fields: [] },
  {
    name: 'pull-requests.checks-finished',
    group: 'Pull Request',
    label: 'Prüfungen beendet',
    fields: [{ key: 'result', label: 'Ergebnis', options: words({ passed: 'Bestanden', failed: 'Fehlgeschlagen' }) }]
  },
  {
    name: 'pull-requests.review-submitted',
    group: 'Pull Request',
    label: 'Review abgegeben',
    fields: [
      { key: 'verdict', label: 'Urteil', options: words({ approved: 'Freigegeben', changes: 'Änderungen verlangt' }) }
    ]
  },
  { name: 'pull-requests.merged', group: 'Pull Request', label: 'Gemergt', fields: [] },
  { name: 'ticket.created', group: 'Ticket', label: 'Neu angelegt', fields: [] },
  { name: 'ticket.moved', group: 'Ticket', label: 'Spalte gewechselt', fields: [column] },
  { name: 'ticket.changed', group: 'Ticket', label: 'Inhalt geändert', fields: [] },
  { name: 'git.head-moved', group: 'Git', label: 'Neuer Commit', fields: [] },
  { name: 'git.branch-changed', group: 'Git', label: 'Branch gewechselt', fields: [] },
  {
    name: 'git.status-changed',
    group: 'Git',
    label: 'Zustand geändert',
    fields: [
      { key: 'state', label: 'Zustand', options: words({ clean: 'Sauber', changes: 'Änderungen', conflict: 'Konflikt' }) }
    ]
  },
  {
    name: 'session.run-finished',
    group: 'Session',
    label: 'Lauf beendet',
    fields: [
      { key: 'result', label: 'Ergebnis', options: words({ completed: 'Fertig', failed: 'Fehlgeschlagen' }) }
    ]
  },
  { name: 'session.ended', group: 'Session', label: 'Session beendet', fields: [] },
  {
    name: 'workflow.run-ended',
    group: 'Workflow',
    label: 'Lauf beendet',
    fields: [
      { key: 'outcome', label: 'Ergebnis', options: words({ completed: 'Fertig', failed: 'Fehlgeschlagen' }) }
    ]
  },
  { name: 'inbox.message-received', group: 'Inbox', label: 'Neue Nachricht', fields: [] },
  { name: 'files.changed', group: 'Dateien', label: 'Datei geändert', fields: [] }
]

export function eventOf(name: string): CatalogueEvent {
  return catalogue.find((event) => event.name === name) ?? catalogue[0]!
}

/** „Pull Request · Label „ready-for-dev“ gesetzt“ */
export function describe(name: string, where: Record<string, string>): string {
  const event = eventOf(name)
  if (event.sentence) return `${event.group} · ${event.sentence(where)}`
  const chosen = event.fields.flatMap(
    (field) => field.options.find((option) => option.value === where[field.key])?.label ?? []
  )
  return [event.group, event.label, ...chosen].join(' · ')
}
