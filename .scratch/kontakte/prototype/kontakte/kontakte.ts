/**
 * Reine Logik der Kontakte für den Clickdummy kontakte/01, so geschrieben, wie sie beim Bau nach
 * `src/shared/contacts/` zieht (Ticket 02, 05, 07): Typen, Zustände (*fehlerhaft*, *verwaist*, *doppelt*), Initialen,
 * Suche, Abgleich mit dem eigenen Profil (V9), Abweichung (V8), die Datei als Text (Format im Plan) und Erwähnungen.
 * Kein Vue, keine Texte.
 */

export type ContactKind = 'person' | 'agent'

/** Ein Kontakt, wie ihn der Leser aus `.minimap/contacts/<id>.md` liefert. */
export interface Contact {
  id: string
  kind: ContactKind
  name: string
  role: string
  email?: string | undefined
  /** Bei `person` der verbundene Agent (E6: höchstens einer), bei `agent` der Agent selbst. */
  agent?: string | undefined
  body: string
}

/** Warum eine Datei nicht lesbar ist; das Wort dazu steht im Katalog. */
export type FaultReason = 'invalid-frontmatter' | 'id-mismatch'

/** Ein Eintrag der Liste: der Kontakt oder, bei *fehlerhaft*, was von ihm lesbar war. */
export interface ContactEntry {
  contact: Contact
  fault?: FaultReason | undefined
}

export type ContactProblem = 'faulty' | 'orphaned' | 'duplicate'

/** Das eigene Profil aus den App-Daten (V7), für alle Projekte, nur auf diesem Rechner. */
export interface MyProfile {
  name: string
  id: string
  role: string
  email: string
  body: string
}

export const contactPath = (id: string): string => `.minimap/contacts/${id}.md`

/** Wie `profileIdSchema`: Kleinbuchstaben, Ziffern, Bindestrich. */
export const validId = (id: string): boolean => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)

/** Der Kurzname aus dem Namen: „Luis Méndez“ → `luis-mendez`. */
export function suggestId(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100)
}

/** Zwei Buchstaben aus dem Namen, sonst aus der ID. */
export function initials(name: string, id: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
  const letters = words.length > 1 ? words[0]![0]! + words[words.length - 1]![0]! : (words[0] ?? id).slice(0, 2)
  return letters.toUpperCase()
}

const accents = ['teal', 'violet', 'moss', 'stone'] as const
export type ContactAccent = (typeof accents)[number]

/** Eine der ruhigen Bühnenfarben der Inbox (`inbox-accent`), fest aus der ID; keine Statusfarbe. */
export function accentOf(id: string): ContactAccent {
  const sum = [...id].reduce((n, c) => n + c.charCodeAt(0), 0)
  return accents[sum % accents.length]!
}

/**
 * Der Zustand je Eintrag: *fehlerhaft* (unlesbar), *verwaist* (`agent` zeigt auf kein Profil), *doppelt* (ein
 * zweiter Agentenkontakt für dasselbe Profil; der erste nach ID bleibt ohne Wort).
 */
export function problemOf(
  entry: ContactEntry,
  entries: readonly ContactEntry[],
  profileIds: ReadonlySet<string>
): ContactProblem | undefined {
  if (entry.fault) return 'faulty'
  const { contact } = entry
  if (contact.agent && !profileIds.has(contact.agent)) return 'orphaned'
  if (contact.kind === 'agent') {
    const first = entries
      .filter((other) => !other.fault && other.contact.kind === 'agent' && other.contact.agent === contact.agent)
      .map((other) => other.contact.id)
      .sort()[0]
    if (first !== contact.id) return 'duplicate'
  }
  return undefined
}

/** Suche über Name, ID, Rolle, E-Mail und Agent. */
export function matches(contact: Contact, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [contact.name, contact.id, contact.role, contact.email ?? '', contact.agent ?? ''].some((field) =>
    field.toLowerCase().includes(q)
  )
}

/** Personen vor Agenten, dann nach Name; der Ich-Kontakt zuerst. */
export function ordered(entries: readonly ContactEntry[], self: string | null): ContactEntry[] {
  const rank = (entry: ContactEntry): number =>
    entry.contact.id === self ? 0 : entry.contact.kind === 'person' ? 1 : 2
  return [...entries].sort((a, b) => rank(a) - rank(b) || a.contact.name.localeCompare(b.contact.name))
}

/** V9: ein vorhandener Kontakt mit der ID des Profils oder derselben E-Mail; Git-Konfiguration zählt nicht. */
export function findSelf(profile: MyProfile, entries: readonly ContactEntry[]): Contact | undefined {
  const email = profile.email.trim().toLowerCase()
  const people = entries.filter((entry) => !entry.fault && entry.contact.kind === 'person').map((e) => e.contact)
  return (
    people.find((contact) => contact.id === profile.id) ??
    (email ? people.find((contact) => contact.email?.toLowerCase() === email) : undefined)
  )
}

export type ProfileField = 'name' | 'role' | 'email' | 'body'

/** V8: die Felder, in denen Profil und Ich-Kontakt voneinander abweichen. */
export function differences(profile: MyProfile, contact: Contact): ProfileField[] {
  const fields: ProfileField[] = []
  if (profile.name.trim() !== contact.name) fields.push('name')
  if (profile.role.trim() !== contact.role) fields.push('role')
  if (profile.email.trim() !== (contact.email ?? '')) fields.push('email')
  if (profile.body.trim() !== contact.body.trim()) fields.push('body')
  return fields
}

/** Der Kontakt aus dem eigenen Profil; ein vorhandener behält Agent und Art. */
export function contactFromProfile(profile: MyProfile, existing?: Contact): Contact {
  return {
    id: existing?.id ?? profile.id,
    kind: 'person',
    name: profile.name.trim(),
    role: profile.role.trim(),
    email: profile.email.trim() || undefined,
    agent: existing?.agent,
    body: profile.body.trim()
  }
}

/** Die Datei, wie sie geschrieben würde (Format im Plan); die Vorschau zeigt genau diesen Text. */
export function contactFile(contact: Contact): string {
  const lines = ['---', 'schema_version: 1', `id: ${contact.id}`, `kind: ${contact.kind}`, `name: ${contact.name}`]
  if (contact.role) lines.push(`role: ${contact.role}`)
  if (contact.email) lines.push(`email: ${contact.email}`)
  if (contact.agent) lines.push(`agent: ${contact.agent}`)
  lines.push('---')
  return lines.join('\n') + '\n' + (contact.body ? contact.body.trim() + '\n' : '')
}

/** Die Adresse eines Kontakts in der Inbox (V4). */
export function addressOf(contact: Contact): string {
  return contact.kind === 'agent' && contact.agent ? `agent:${contact.agent}` : `human:${contact.id}`
}

/** Der Kontakt zu einer Adresse: `human:<id>` über die ID, `agent:<id>` über den Agentenkontakt dieses Profils. */
export function contactOf(participant: string, entries: readonly ContactEntry[]): Contact | undefined {
  const [kind, id] = participant.split(':')
  const valid = entries.filter((entry) => !entry.fault).map((entry) => entry.contact)
  if (kind === 'human') return valid.find((contact) => contact.kind === 'person' && contact.id === id)
  return valid.filter((contact) => contact.kind === 'agent' && contact.agent === id).sort((a, b) => a.id.localeCompare(b.id))[0]
}

/**
 * Macht aus `@<id>` eines bekannten Kontakts einen Verweis auf seine Datei, den die Nachricht als Link zeigt (V6:
 * Erwähnungen verlinken die Kontaktkarte, ohne zu adressieren). Unbekannte `@` bleiben Text.
 */
export function linkMentions(body: string, entries: readonly ContactEntry[]): string {
  return body.replace(/(^|[\s(])@([a-z0-9]+(?:-[a-z0-9]+)*)/g, (whole, before: string, id: string) => {
    const contact = entries.find((entry) => !entry.fault && entry.contact.id === id)?.contact
    return contact ? `${before}[@${contact.name}](${contactPath(id)})` : whole
  })
}

/** Die ID aus einem Verweis auf eine Kontaktdatei, sonst `undefined`. */
export function contactIdOfPath(path: string): string | undefined {
  return /^\.minimap\/contacts\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/.exec(path)?.[1]
}
