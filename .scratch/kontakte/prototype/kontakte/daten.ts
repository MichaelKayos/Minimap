/**
 * Erfundene Daten des Clickdummys kontakte/01: Kontakte unter `.minimap/contacts/`, das eigene Profil aus den
 * App-Daten, drei Agentenprofile und ein Chat, in dem der Ich-Kontakt schreibt. Die Kontakte enthalten schon ohne
 * Randfall je einen Eintrag *fehlerhaft*, *verwaist* und *doppelt*.
 */
import type { AgentProfile } from '@src/shared/agent-profiles/model'
import type { InboxSnapshot } from '@src/shared/agent-inbox/model'
import { linkMentions, type ContactEntry, type MyProfile } from './kontakte'

export const SELF = 'luis-mendez'

function profile(id: string, name: string, description: string): AgentProfile {
  return {
    id,
    name,
    description,
    provider: 'claude-code',
    model: 'default',
    effort: 'default',
    activation: 'addressed',
    allowedTargets: ['human:owner'],
    capabilityProfile: 'read-only',
    maxConcurrentRuns: 1,
    body: ''
  }
}

export const agentProfiles: AgentProfile[] = [
  profile('assistent', 'Assistent', 'Begleitet Luis bei Tickets und Abnahmen'),
  profile('reviewer', 'Reviewer', 'Prüft Änderungen gegen Spec und DESIGN.md'),
  profile('tester', 'Tester', 'Schreibt und pflegt E2E-Journeys')
]

const person = (id: string, name: string, role: string, extra: Partial<ContactEntry['contact']> = {}) => ({
  contact: { id, kind: 'person' as const, name, role, body: '', ...extra }
})
const agent = (id: string, name: string, role: string, of: string, body = '') => ({
  contact: { id, kind: 'agent' as const, name, role, agent: of, body }
})

export const contacts: ContactEntry[] = [
  person(SELF, 'Luis Mendez', 'Product Owner', {
    email: 'luis@example.com',
    agent: 'assistent',
    body: 'Ansprechpartner für Abnahme und Priorisierung. Erreichbar Mo–Do.'
  }),
  person('mara-schulz', 'Mara Schulz', 'Entwicklerin', {
    email: 'mara@example.com',
    agent: 'reviewer',
    body: 'Baut Inbox und Kontakte. Fragen zum Vertrag bitte an sie.'
  }),
  person('jonas-berg', 'Jonas Berg', 'Design', {
    body: 'Verantwortet DESIGN.md und die Clickdummies.\n\n- Initialen und Farben\n- Leere Zustände'
  }),
  agent('assistent', 'Assistent', 'Begleitet Luis', 'assistent', 'Kennt den Backlog und bereitet Abnahmen vor.'),
  agent('reviewer', 'Reviewer', 'Prüft Änderungen', 'reviewer'),
  agent('reviewer-alt', 'Reviewer (alt)', 'Prüft Änderungen', 'reviewer'),
  agent('planer', 'Planer', 'Schneidet Tickets', 'planer'),
  { contact: { id: 'tom-weber', kind: 'person', name: 'tom-weber', role: '', body: '' }, fault: 'invalid-frontmatter' }
]

/** Das eigene Profil, so wie es zum Ich-Kontakt passt. */
export const myProfile: MyProfile = {
  name: 'Luis Mendez',
  id: SELF,
  role: 'Product Owner',
  email: 'luis@example.com',
  body: 'Ansprechpartner für Abnahme und Priorisierung. Erreichbar Mo–Do.'
}

/** Ein Profil, zu dem es noch keinen Kontakt gibt (Zustand „Mein Profil ohne Kontakt“). */
export const newcomer: MyProfile = {
  name: 'Lea Hoffmann',
  id: 'lea-hoffmann',
  role: 'Entwicklerin',
  email: 'lea@example.com',
  body: 'Neu im Projekt, zuständig für die Suche.'
}

const longName = 'Maximiliane Theodora von Hohenstein-Wartenberg-Lichtenfels'
export const longNames: ContactEntry[] = [
  ...contacts,
  person('maximiliane-von-hohenstein-wartenberg', longName, 'Verantwortliche für Barrierefreiheit, Lokalisierung und Abnahme', {
    email: 'maximiliane.von.hohenstein-wartenberg@ein-sehr-langer-firmenname.example.com',
    agent: 'tester'
  })
]

const first = ['Anna', 'Ben', 'Clara', 'David', 'Eva', 'Felix', 'Greta', 'Hannes', 'Ida', 'Jan', 'Kim', 'Lena']
const last = ['Albrecht', 'Brandt', 'Conrad', 'Dietz', 'Engel', 'Frank']
const roles = ['Entwicklung', 'Design', 'Test', 'Produkt', 'Betrieb']

/** Lastdaten: 84 weitere Personen, jede sechste mit dem Tester verbunden, und eine zweite unlesbare Datei. */
export const loadContacts: ContactEntry[] = [
  ...contacts,
  ...first.flatMap((given, i) =>
    last.map((family, j) => {
      const id = `${given}-${family}`.toLowerCase()
      return person(id, `${given} ${family}`, roles[(i + j) % roles.length]!, {
        email: `${id}@example.com`,
        ...(j === 0 && { agent: 'tester' })
      })
    })
  ),
  ...Array.from({ length: 12 }, (_, i) => person(`gast-${i + 1}`, `Gast ${i + 1}`, 'Gast')),
  { contact: { id: 'nina-kraus', kind: 'person', name: 'nina-kraus', role: '', body: '' }, fault: 'id-mismatch' }
]

const THREAD = '7d1c4a52-6e0b-4c3a-9f21-0b5e3a1c2d01'
export const MESSAGE_SELF = '7d1c4a52-6e0b-4c3a-9f21-0b5e3a1c2d11'
const MESSAGE_AGENT = '7d1c4a52-6e0b-4c3a-9f21-0b5e3a1c2d12'
const MESSAGE_FOLLOW = '7d1c4a52-6e0b-4c3a-9f21-0b5e3a1c2d13'
const MESSAGE_ANSWER = '7d1c4a52-6e0b-4c3a-9f21-0b5e3a1c2d14'
export const threadId = THREAD

/**
 * Ein Chat: Luis (Ich-Kontakt) an Mara und den Assistenten, mit Erwähnung von Jonas. Mit `answered` hat Mara im Chat
 * geantwortet (`#chat-beantwortet`); ihre Zustellung ist dann nicht mehr offen. `revision` steigt bei jedem Wechsel,
 * damit die Inbox den neuen Stand annimmt.
 */
export function inboxSnapshot(
  entries: readonly ContactEntry[],
  { answered = false, revision = 2 }: { answered?: boolean; revision?: number } = {}
): InboxSnapshot {
  const at = (minute: number) => `2026-12-19T09:${String(minute).padStart(2, '0')}:00.000Z`
  const message = (id: string, from: string, to: string[], body: string, minute: number, replyTo: string | null = null) => ({
    id,
    threadId: THREAD,
    createdAt: at(minute),
    from,
    to,
    kind: 'message' as const,
    replyTo,
    correlationId: id,
    expectsResponse: false,
    references: [],
    body: linkMentions(body, entries),
    fingerprint: id,
    isNew: false
  })
  return {
    revision,
    baseline: 1,
    threads: [
      {
        id: THREAD,
        createdAt: at(2),
        title: 'Abnahme Kontakte',
        createdBy: `human:${SELF}`,
        participants: [`human:${SELF}`, 'human:mara-schulz', 'agent:assistent'],
        mode: 'addressed',
        lifecycle: 'open',
        references: [],
        body: '',
        messages: [
          message(
            MESSAGE_SELF,
            `human:${SELF}`,
            ['human:mara-schulz', 'agent:assistent'],
            'Der Clickdummy für die Kontakte steht. Kannst du die Rollen in der Liste prüfen? Die Initialen hat @jonas-berg entworfen.',
            2
          ),
          message(
            MESSAGE_AGENT,
            'agent:assistent',
            [`human:${SELF}`],
            'Ich habe die drei Zustände *fehlerhaft*, *verwaist* und *doppelt* in der Liste gefunden. @mara-schulz ist als Empfängerin eingetragen.',
            6
          ),
          message(MESSAGE_FOLLOW, `human:${SELF}`, ['agent:assistent'], 'Danke. Bitte fasse die offenen Fragen zusammen.', 9),
          ...(answered
            ? [
                message(
                  MESSAGE_ANSWER,
                  'human:mara-schulz',
                  [`human:${SELF}`],
                  'Die Rollen passen. Bei @reviewer-alt ist mir nicht klar, wozu es ihn neben dem Reviewer gibt.',
                  14,
                  MESSAGE_SELF
                )
              ]
            : [])
        ]
      }
    ],
    profiles: agentProfiles,
    diagnostics: []
  }
}
