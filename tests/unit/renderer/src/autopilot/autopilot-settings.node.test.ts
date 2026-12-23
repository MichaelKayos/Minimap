import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AUTOPILOT,
  isFeaturePicked,
  type AutopilotConfig,
  type AutopilotScope
} from '@src/shared/autopilot/config'
import { defaultConfig } from '@src/shared/workflow/config'
import {
  appliedConfig,
  chosenTemplate,
  draftOf,
  draftTemplateRefusals,
  draftWaiting,
  isDraftDirty,
  isEpicPicked,
  profileChoice,
  pickEpic,
  pickFeature,
  pickGroups,
  pickedCount,
  sessionChoices,
  shownTrigger,
  templateGroups,
  triggerChoices,
  withEffort,
  withModel,
  withProfile,
  withTemplate
} from '@src/renderer/src/autopilot/autopilot-settings'
import type { Ticket } from '@src/shared/workflow/model'
import type { SessionTemplate } from '@src/shared/workflow/templates'
import { feature, ticket } from '@tests/unit/builders'

const workflow = {
  ...defaultConfig(
    {
      inbox: 'Eingang',
      clarify: 'Klären',
      ready: 'Bereit',
      build: 'Bauen',
      verify: 'Nachprüfen',
      closed: 'Geschlossen'
    },
    'P',
    'F',
    'B'
  ),
  epics: [{ id: 'agentic', title: 'Agentic Development', description: '', features: [] }]
}

const features = [
  feature({ id: 'kosten', title: 'Kosten', epic: 'agentic' }),
  feature({ id: 'dreaming', title: 'Dreaming', epic: 'agentic' }),
  feature({ id: 'terminal', title: 'Terminal' }),
  feature({ id: 'alt', title: 'Alt', sunset: true }),
  feature({ id: 'lose', title: 'Lose', epic: 'ohne-eintrag' })
]

const picked = (features: string[], epics: string[] = []): AutopilotScope => ({ kind: 'picked', features, epics })

describe('Entwurf', () => {
  it('der Schalter gehört nicht zum Entwurf', () => {
    expect(draftOf({ ...DEFAULT_AUTOPILOT, on: true })).not.toHaveProperty('on')
  })

  it('geändert nur, wenn sich ein Feld der Einstellungen unterscheidet', () => {
    const saved: AutopilotConfig = { ...DEFAULT_AUTOPILOT, scope: picked(['a', 'b']) }
    expect(isDraftDirty(draftOf(saved), { ...saved, on: true })).toBe(false)
    expect(isDraftDirty({ ...draftOf(saved), scope: picked(['b', 'a']) }, saved)).toBe(false)
    expect(isDraftDirty({ ...draftOf(saved), concurrency: 2 }, saved)).toBe(true)
    expect(isDraftDirty({ ...draftOf(saved), model: 'opus' }, saved)).toBe(true)
  })

  it('„Übernehmen“ behält den gespeicherten Schalter', () => {
    const draft = { ...draftOf(DEFAULT_AUTOPILOT), concurrency: 3 }
    expect(appliedConfig(draft, { ...DEFAULT_AUTOPILOT, on: true })).toEqual({
      ...DEFAULT_AUTOPILOT,
      concurrency: 3,
      on: true
    })
  })
})

describe('Auslöserspalte', () => {
  it('bietet nur Spalten links der Zielspalte ohne Triage an (Q35)', () => {
    expect(triggerChoices(workflow).map(({ id }) => id)).toEqual(['ready'])
  })

  it('zeigt die geltende Spalte, auch wenn die eingestellte nicht taugt', () => {
    expect(shownTrigger('ready', workflow)).toBe('ready')
    expect(shownTrigger('build', workflow)).toBe('ready')
    expect(shownTrigger('ready', { ...workflow, sessionTarget: '' })).toBe('')
  })
})

describe('Was der Entwurf holen würde („n ausgewählt · m in Bereit“)', () => {
  const board = (tickets: Ticket[]) => ({ workflow, features, tickets, worktrees: [], sessions: [] })
  const one = (id: string, number: string, fields: Parameters<typeof ticket>[0] = {}): Ticket =>
    ticket({ path: `.scratch/${id}/issues/${number}-t.md`, feature: id, number, ...fields })
  const tickets = [
    one('kosten', '01'),
    one('kosten', '02', { type: 'research' }),
    one('terminal', '01'),
    one('dreaming', '01', { blockedBy: ['09'] })
  ]

  /** Die Board-Features mit der Markierung „Autopilot“ an den genannten (always-on-agents/20). */
  const marked = (ids: string[]) => ({
    ...board(tickets),
    features: features.map((one) => ({ ...one, autopilot: ids.includes(one.id) }))
  })

  it('zählt die abholbaren Tickets der Auslöserspalte in markierten Features, wie der Wächter (Q86)', () => {
    expect(draftWaiting({ trigger: 'ready' }, marked(['kosten']))).toEqual({ count: 1, column: 'Bereit' })
    expect(draftWaiting({ trigger: 'ready' }, marked(['kosten', 'terminal', 'dreaming']))?.count).toBe(2)
    // Ohne markiertes Feature holt er nichts, auch mit „alle Features“ im Entwurf.
    const all = { ...draftOf(DEFAULT_AUTOPILOT), scope: { kind: 'all' as const } }
    expect(draftWaiting(all, board(tickets))?.count).toBe(0)
  })

  it('berücksichtigt vorgemerkte PR-Tickets und die Einzelabwahl auch bei markiertem Feature', () => {
    const path = '.scratch/kosten/issues/01-t.md'
    const pr = { worktree: '/paket', tickets: [path], scheduledTickets: [path], blockers: [] }
    const draft = { trigger: 'ready' }
    expect(draftWaiting(draft, marked([]), [], [pr])?.count).toBe(1)
    expect(draftWaiting(draft, marked(['kosten']), [], [{ ...pr, scheduledTickets: [] }])?.count).toBe(0)
    expect(draftWaiting(draft, marked([]), [], [{ ...pr, blockers: ['#9'] }])?.count).toBe(0)
  })

  it('ohne die Tickets, deren Start gerade läuft, wie der Wächter', () => {
    const starting = ['.scratch/kosten/issues/01-t.md']
    expect(draftWaiting({ trigger: 'ready' }, marked(['kosten']), starting)?.count).toBe(0)
  })

  it('ohne geltende Auslöserspalte nichts', () => {
    const none = { ...board(tickets), workflow: { ...workflow, sessionTarget: '' } }
    expect(draftWaiting({ trigger: 'ready' }, none)).toBeUndefined()
  })
})

describe('Features und Epics', () => {
  it('gruppiert nach Epic, dann ohne Epic, ohne eingestellte; sucht in Titel und ID', () => {
    expect(pickGroups(features, workflow.epics, '')).toEqual([
      {
        epic: { id: 'agentic', title: 'Agentic Development' },
        features: [
          { id: 'dreaming', title: 'Dreaming' },
          { id: 'kosten', title: 'Kosten' }
        ]
      },
      { epic: { id: 'ohne-eintrag', title: 'ohne-eintrag' }, features: [{ id: 'lose', title: 'Lose' }] },
      { epic: undefined, features: [{ id: 'terminal', title: 'Terminal' }] }
    ])
    expect(pickGroups(features, workflow.epics, 'kos')).toEqual([
      { epic: { id: 'agentic', title: 'Agentic Development' }, features: [{ id: 'kosten', title: 'Kosten' }] }
    ])
    expect(pickGroups(features, workflow.epics, 'agentic')).toEqual([
      { epic: { id: 'agentic', title: 'Agentic Development' }, features: [] }
    ])
  })

  it('ein Epic als Ganzes: Seine Features gelten als gewählt und stehen nicht einzeln', () => {
    const scope = pickEpic(picked(['kosten', 'terminal']), 'agentic', true, features)
    expect(scope).toEqual(picked(['terminal'], ['agentic']))
    expect(isEpicPicked(scope, 'agentic')).toBe(true)
    expect(isFeaturePicked(scope, features[1]!)).toBe(true)
    expect(pickedCount(scope, features)).toBe(3)
  })

  it('ein Feature aus einem gewählten Epic abwählen: Das Epic wird zur Auswahl seiner übrigen', () => {
    expect(pickFeature(picked([], ['agentic']), 'kosten', false, features)).toEqual(picked(['dreaming'], []))
  })

  it('Feature wählen und abwählen, ohne Doppelte', () => {
    expect(pickFeature(picked(['terminal']), 'terminal', true, features)).toEqual(picked(['terminal']))
    expect(pickFeature(picked(['terminal']), 'kosten', true, features)).toEqual(picked(['terminal', 'kosten']))
    expect(pickFeature(picked(['terminal']), 'terminal', false, features)).toEqual(picked([]))
    expect(pickEpic(picked([], ['agentic']), 'agentic', false, features)).toEqual(picked([], []))
  })

  it('„Alle“ zählt jedes Feature, das nicht eingestellt ist', () => {
    expect(pickedCount({ kind: 'all' }, features)).toBe(4)
  })
})

describe('Vorlagen und Berechtigungsmodus', () => {
  it('die Standardvorlage bleibt ohne Eintrag, eine andere steht drin', () => {
    const draft = draftOf(DEFAULT_AUTOPILOT)
    const other = withTemplate(draft, 'auto-ticket', 'eigene', 'auto-ticket')
    expect(other.templates).toEqual({ 'auto-ticket': 'eigene' })
    expect(withTemplate(other, 'auto-ticket', 'auto-ticket', 'auto-ticket').templates).toEqual({})
  })

  it('Standard zuerst; die Profile seines Wegs ohne full (Q15, cli-aufrufe Q45)', () => {
    const choices = sessionChoices()
    expect(choices.models[0]).toEqual({ value: '', label: 'Standard' })
    expect(choices.efforts[0]).toEqual({ value: '', label: 'Standard' })
    expect(choices.profiles).toEqual([
      { value: 'read-only', label: 'Nur lesen' },
      { value: 'approval', label: 'Mit Freigabe' },
      { value: 'workspace', label: 'Arbeitsordner freigeben' }
    ])
  })

  it('ohne Wert gilt workspace; die Vorgabe wird nicht gespeichert, full nie (cli-aufrufe Q45)', () => {
    const draft = draftOf(DEFAULT_AUTOPILOT)
    expect(profileChoice(draft)).toBe('workspace')
    expect(withProfile(draft, 'read-only').profile).toBe('read-only')
    expect(withProfile({ ...draft, profile: 'read-only' }, 'workspace')).not.toHaveProperty('profile')
    expect(withProfile(draft, 'full')).toBe(draft)
  })

  it('Modell und Aufwand: „Standard“ steht ohne Eintrag (Q16)', () => {
    const draft = draftOf(DEFAULT_AUTOPILOT)
    expect(withModel(draft, 'opus').model).toBe('opus')
    expect(withModel({ ...draft, model: 'opus' }, '')).not.toHaveProperty('model')
    expect(withEffort(draft, 'high').effort).toBe('high')
    expect(withEffort({ ...draft, effort: 'high' }, 'gibt-es-nicht')).not.toHaveProperty('effort')
  })
})

const template = (id: string, fields: Partial<SessionTemplate> = {}): SessionTemplate => ({
  id,
  origin: 'builtin',
  name: id,
  description: '',
  entries: ['auto-ticket', 'auto-bug-ticket'],
  defaults: [],
  prompt: '',
  ...fields
})

describe('Vorlagen zur Wahl', () => {
  it('nach Herkunft gruppiert: Repo, lokal, eingebaut; leere Gruppen fehlen', () => {
    const offered = [template('a'), template('b', { origin: 'local' }), template('c', { origin: 'builtin' })]
    expect(templateGroups(offered)).toEqual([
      { origin: 'local', list: [offered[1]] },
      { origin: 'builtin', list: [offered[0], offered[2]] }
    ])
  })

  it('es gilt die gewählte, wenn der Einstieg sie anbietet, sonst die Standardvorlage', () => {
    const standard = template('standard')
    const own = template('eigene')
    const offered = [standard, own]
    const draft = draftOf(DEFAULT_AUTOPILOT)
    expect(chosenTemplate(draft, 'auto-ticket', { offered, standard })).toBe(standard)
    expect(
      chosenTemplate(withTemplate(draft, 'auto-ticket', 'eigene', 'standard'), 'auto-ticket', { offered, standard })
    ).toBe(own)
    expect(
      chosenTemplate(withTemplate(draft, 'auto-ticket', 'weg', 'standard'), 'auto-ticket', { offered, standard })
    ).toBe(standard)
    expect(chosenTemplate(draft, 'auto-ticket', { offered: [], standard: undefined })).toBeUndefined()
  })
})

describe('Ziel der Vorlage (Q76)', () => {
  it('weist schon beim Übernehmen auf eine Vorlage für den nativen Chat hin', () => {
    const chat = template('chat', { agent: { mode: 'portable', requires: ['native'] } })
    const regular = template('vorgabe')
    const draft = withTemplate(draftOf(DEFAULT_AUTOPILOT), 'auto-ticket', 'chat', 'vorgabe')
    expect(draftTemplateRefusals(draft, workflow, () => ({ offered: [chat, regular], standard: regular }))).toEqual({
      'auto-ticket': 'agent'
    })
  })
  it('prüft je Einstieg die geltende Vorlage, auch die Standardvorlage ohne Eintrag', () => {
    const good = template('gut')
    const stays = template('bleibt', { target: '' })
    const back = template('zurueck', { target: 'inbox' })
    const offered = [good, stays, back]
    const draft = withTemplate(draftOf(DEFAULT_AUTOPILOT), 'auto-bug-ticket', 'zurueck', 'bleibt')
    expect(draftTemplateRefusals(draft, workflow, () => ({ offered, standard: stays }))).toEqual({
      'auto-ticket': 'stays',
      'auto-bug-ticket': 'before'
    })
    expect(draftTemplateRefusals(draft, workflow, () => ({ offered, standard: good }))).toEqual({
      'auto-bug-ticket': 'before'
    })
  })

  it('misst an der geltenden Auslöserspalte des Entwurfs; ohne eine lehnt nichts ab', () => {
    const verify = template('pruefen', { target: 'verify' })
    const draft = { ...draftOf(DEFAULT_AUTOPILOT), trigger: 'ready' }
    expect(draftTemplateRefusals(draft, workflow, () => ({ offered: [verify], standard: verify }))).toEqual({})
    const noTarget = { ...workflow, sessionTarget: '' }
    const stays = template('bleibt', { target: '' })
    expect(draftTemplateRefusals(draft, noTarget, () => ({ offered: [stays], standard: stays }))).toEqual({})
  })
})
