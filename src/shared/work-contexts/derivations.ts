/**
 * Abgeleitete Dokumente eines Arbeitsstands (M15, Ticket 64; D09, D17, D25, D36, D37, ADR 0029):
 * ein lokaler Überblick, den Minimap ohne Anbieter baut, eine Zusammenfassung eines Agenten und ein
 * bewusst redigierter Text des Nutzers. Vor jeder Ableitung filtert die zentrale Prüfung die Quellen
 * für Empfänger und Zweck (`derivationInputs`); was sie zurückhält, erreicht den Ersteller nie.
 *
 * Die Herkunft steht je Dokument: Quellen mit Fassung, Abschnitten und Prüfsumme, Ersteller,
 * Empfänger, Zweck und Zeitpunkt. Gesperrt wird nicht beim Ändern der Rechte, sondern bei jeder
 * Verwendung aus den heutigen Rechten (`derivationStatus`, `useDerivation`): Eine Ableitung erbt die
 * Einschränkungen ihrer Quellen. Nur ein redigierter Text, den der Nutzer nach eigener Prüfung
 * ausdrücklich freigibt, hat einen eigenen Geltungsbereich; die Freigabe hängt an der Prüfsumme
 * genau dieses Texts und ändert kein Quellrecht.
 */
import * as v from 'valibot'
import {
  ACCESS_REASONS,
  allowed,
  checkAccess,
  recipientSchema,
  type AccessState,
  type Denied,
  type Recipient
} from './access'
import { textDigest } from './base-context'
import { idSchema, revisionSchema } from './model'
import { sourceSectionSchema, type SourceSection } from './sources'
import type { SectionKind } from './templates'

const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const sectionKey = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))
const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))

export const DERIVATION_LIMITS = { text: 200_000, sources: 50, sections: 200 } as const
/** Wie viele Einträge je Abschnitt der Überblick zeigt; der Rest steht als Zahl darunter. */
export const OVERVIEW_ENTRIES = 5

/** `overview` baut Minimap lokal, `summary` schreibt ein Agent oder der Nutzer, `redacted` prüft der Nutzer. */
const DERIVATION_KINDS = ['overview', 'summary', 'redacted'] as const

/** Wofür eine Ableitung gefiltert wird: zum Lesen oder für die Markdown-Vorschau des Exports. */
const DERIVATION_PURPOSES = ['read', 'export'] as const
export const derivationPurposeSchema = v.picklist(DERIVATION_PURPOSES)
export type DerivationPurpose = (typeof DERIVATION_PURPOSES)[number]

const creatorSchema = v.variant('kind', [
  v.object({ kind: v.literal('minimap') }),
  v.object({ kind: v.literal('user') }),
  v.object({ kind: v.literal('agent'), session: key, agent: key, account: key })
])

/** Eine Quelle der Ableitung: welche Abschnitte welcher Fassung, mit Prüfsumme ihres Inhalts. */
export const derivationSourceSchema = v.object({
  contextId: idSchema,
  revision: revisionSchema,
  sections: v.pipe(v.array(sectionKey), v.minLength(1), v.maxLength(DERIVATION_LIMITS.sections)),
  digest
})
export type DerivationSource = v.InferOutput<typeof derivationSourceSchema>

/** Die Herkunft auf Dokumentebene; fehlt sie oder ist sie unlesbar, gilt das Dokument als unklar. */
export const originSchema = v.object({
  sources: v.pipe(v.array(derivationSourceSchema), v.minLength(1), v.maxLength(DERIVATION_LIMITS.sources)),
  creator: creatorSchema,
  recipient: recipientSchema,
  purpose: derivationPurposeSchema,
  at: stamp
})
export type DerivationOrigin = v.InferOutput<typeof originSchema>

export const derivationTextSchema = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(),
  v.maxLength(DERIVATION_LIMITS.text),
  v.check((value) => !value.includes('\0'))
)

export const derivationSchema = v.object({
  id: idSchema,
  contextId: idSchema,
  kind: v.picklist(DERIVATION_KINDS),
  text: v.string(),
  origin: v.optional(originSchema),
  /** Die Ableitung, aus der ein redigierter Text entstand. */
  parent: v.optional(idSchema),
  /**
   * Die ausdrückliche Freigabe eines redigierten Texts, gebunden an seine Prüfsumme. `origin: 'confirmed'`:
   * Der Nutzer hat bei unklarer Herkunft auch die Herkunft dieses Texts bestätigt (S-38).
   */
  release: v.optional(v.object({ at: stamp, digest, origin: v.optional(v.literal('confirmed')) })),
  created: stamp
})
export type Derivation = v.InferOutput<typeof derivationSchema>

/** Warum eine Ableitung gesperrt ist: ein Grund der zentralen Prüfung oder eine fehlende Quelle. */
const lockCauseSchema = v.picklist([...ACCESS_REASONS, 'source-missing'])
type LockCause = Denied['cause'] | 'source-missing'

/** Der Zustand als geschlossene Menge; `stale` kennzeichnet zusätzlich geänderte Quellen. */
const DERIVATION_STATES = ['current', 'stale', 'locked', 'unclear', 'released', 'unconfirmed'] as const
interface DerivationStatus {
  state: (typeof DERIVATION_STATES)[number]
  stale: boolean
  cause?: LockCause
}

/** Eine Ableitung mit ihrem Zustand und der Prüfsumme ihres Texts, an die eine Freigabe bindet. */
export const derivationViewSchema = v.object({
  ...derivationSchema.entries,
  digest,
  status: v.object({
    state: v.picklist(DERIVATION_STATES),
    stale: v.boolean(),
    cause: v.optional(lockCauseSchema)
  })
})
export type DerivationView = v.InferOutput<typeof derivationViewSchema>

/** Was ein Ersteller bekommt: nur die gefilterten Abschnitte einer Fassung und ihre Herkunft. */
export const derivationMaterialSchema = v.object({
  title: v.string(),
  revision: revisionSchema,
  sections: v.array(sourceSectionSchema),
  basis: derivationSourceSchema
})
export type DerivationMaterial = v.InferOutput<typeof derivationMaterialSchema>

/** Was eine Quelle heute ist: Fassung, Prüfsumme derselben Abschnitte heute und ihre Rechte. */
interface SourceToday {
  revision: number
  digest: string
  access: AccessState
}

/** Die heutigen Tatsachen zu einer Ableitung; `home` sind die Rechte ihres eigenen Stands. */
export interface DerivationFacts {
  at: number
  home: AccessState
  source: (source: DerivationSource) => SourceToday | undefined
}

/** Wer eine Ableitung wofür bekommt. */
interface DerivationScope {
  recipient: Recipient
  purpose: DerivationPurpose
  at: number
}

/** Die Prüfsumme des Inhalts gewählter Abschnitte, ohne Fassungsnummer: Nur Inhalt lässt veralten. */
export const sectionsDigest = (sections: readonly SourceSection[]): string => textDigest(JSON.stringify(sections))

/**
 * Filtert die Abschnitte vor der Ableitung mit der zentralen Prüfung, je Abschnitt für genau diesen
 * Empfänger und Zweck. `withheld` nennt nur Schlüssel; ihr Inhalt verlässt diese Funktion nicht.
 */
export function derivationInputs(
  sections: readonly SourceSection[],
  state: AccessState,
  { recipient, purpose, at }: DerivationScope
): { admitted: SourceSection[]; withheld: string[] } {
  const admitted: SourceSection[] = []
  const withheld: string[] = []
  for (const section of sections) {
    const decision = checkAccess({ recipient, purpose, at, section: section.section, state })
    if (allowed(decision)) admitted.push(section)
    else withheld.push(section.section)
  }
  return { admitted, withheld }
}

/** Was der Text braucht: Namen der Arten und die Zeile für gekürzte Abschnitte. */
interface DerivationWords {
  kinds: Record<SectionKind, string>
  more: (count: number) => string
}

/**
 * Die gefilterten Abschnitte als Markdown. Mit `limit` ist es der lokale Überblick, der je Abschnitt
 * nur die ersten Einträge zeigt; ohne ist es das Material für einen Auftrag zur Zusammenfassung.
 */
export function derivationText(
  title: string,
  revision: number,
  sections: readonly SourceSection[],
  words: DerivationWords,
  limit?: number
): string {
  const lines = [`# ${title} · V${revision}`]
  for (const section of sections) {
    const kind = section.kind in words.kinds ? words.kinds[section.kind as SectionKind] : section.section
    const shown = limit === undefined ? section.entries : section.entries.slice(0, limit)
    lines.push('', `## ${section.name ?? kind}`, ...shown.map((text) => `- ${text}`))
    if (shown.length < section.entries.length) lines.push(words.more(section.entries.length - shown.length))
  }
  return lines.join('\n') + '\n'
}

/** Ein ausdrücklich freigegebener redigierter Text, dessen Freigabe noch zu seinem Inhalt passt. */
const releasedText = (doc: Derivation): boolean =>
  doc.kind === 'redacted' && doc.release?.digest === textDigest(doc.text)

type Check = { recipient: Recipient; purpose: DerivationPurpose; at: number }

/** Die erste Sperre über alle Quellabschnitte für diesen Empfänger und Zweck, nach heutigen Rechten. */
function lockOf(origin: DerivationOrigin, facts: DerivationFacts, check: Check): LockCause | undefined {
  for (const source of origin.sources) {
    const today = facts.source(source)
    if (!today) return 'source-missing'
    for (const section of source.sections) {
      const decision = checkAccess({ ...check, section, state: today.access })
      if (!allowed(decision)) return decision.cause
    }
  }
  return undefined
}

const staleOf = (origin: DerivationOrigin, facts: DerivationFacts): boolean =>
  origin.sources.some((source) => {
    const today = facts.source(source)
    return !!today && today.digest !== source.digest
  })

const clearOrigin = (origin: DerivationOrigin | undefined): origin is DerivationOrigin =>
  !!origin && origin.recipient.kind !== 'unclear'

/**
 * Der Zustand aus Sicht der Herkunft. Eine noch gültige ausdrückliche Freigabe geht vor: Der Nutzer
 * hat genau diesen Text geprüft, auch bei gelöschter Quelle. Bei unklarer Herkunft bleibt er gesperrt,
 * bis der Nutzer auch die Herkunft bestätigt (`unconfirmed`, S-38). Sonst unklar ohne
 * lesbare Herkunft oder bei ungeklärtem Empfänger; gesperrt, wenn eine Quelle fehlt oder der damalige
 * Empfänger einen Abschnitt heute nicht mehr für den damaligen Zweck bekäme; sonst aktuell oder veraltet.
 */
export function derivationStatus(doc: Derivation, facts: DerivationFacts): DerivationStatus {
  const origin = doc.origin
  const stale = !!origin && staleOf(origin, facts)
  if (releasedText(doc)) {
    const confirmed = clearOrigin(origin) || doc.release?.origin === 'confirmed'
    return confirmed ? { state: 'released', stale } : { state: 'unconfirmed', stale: false }
  }
  if (!clearOrigin(origin)) return { state: 'unclear', stale: false }
  const missing = origin.sources.some((source) => !facts.source(source))
  if (missing) return { state: 'locked', stale: false, cause: 'source-missing' }
  const cause = lockOf(origin, facts, { recipient: origin.recipient, purpose: origin.purpose, at: facts.at })
  if (cause) return { state: 'locked', stale, cause }
  return { state: stale ? 'stale' : 'current', stale }
}

/** Was eine Verwendung erhält: den Text mit Kennzeichen, eine Sperre mit Grund oder unklare Herkunft. */
export const derivationUseSchema = v.variant('kind', [
  v.object({ kind: v.literal('usable'), text: v.string(), stale: v.boolean() }),
  v.object({ kind: v.literal('locked'), cause: lockCauseSchema }),
  v.object({ kind: v.literal('unclear') })
])
export type DerivationUse = v.InferOutput<typeof derivationUseSchema>

/**
 * Die Prüfung unmittelbar vor jeder Verwendung. Unklare Herkunft gibt nichts automatisch weiter; nur
 * der Nutzer liest den Text. Ein freigegebener redigierter Text braucht nur das Leserecht am Stand,
 * jede andere Ableitung zusätzlich das Recht dieses Empfängers für diesen Zweck an jeder Quelle.
 */
export function useDerivation(
  doc: Derivation,
  facts: DerivationFacts,
  use: { recipient: Recipient; purpose: DerivationPurpose }
): DerivationUse {
  const status = derivationStatus(doc, facts)
  const check = { ...use, at: facts.at }
  if (use.recipient.kind === 'unclear') return { kind: 'locked', cause: 'unclear-identity' }
  if (status.state === 'unclear' || status.state === 'unconfirmed') {
    const own = use.recipient.kind === 'user' && use.purpose === 'read'
    return own ? { kind: 'usable', text: doc.text, stale: false } : { kind: 'unclear' }
  }
  if (status.state === 'released') {
    const home = checkAccess({ ...check, purpose: 'read', state: facts.home })
    if (!allowed(home)) return { kind: 'locked', cause: home.cause }
    return { kind: 'usable', text: doc.text, stale: status.stale }
  }
  if (status.cause) return { kind: 'locked', cause: status.cause }
  const cause = doc.origin && lockOf(doc.origin, facts, check)
  return cause ? { kind: 'locked', cause } : { kind: 'usable', text: doc.text, stale: status.stale }
}
