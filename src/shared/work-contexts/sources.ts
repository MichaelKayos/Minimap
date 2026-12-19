/**
 * Weitere Wissensquellen einer Session (M15, Ticket 63; D07, D12, D14, D19, D25, D33, D54, ADR 0029).
 * Eine Session hat höchstens ein Schreibziel; weitere Stände wählt der Nutzer ausdrücklich als Quellen,
 * auch aus anderen Projekten. Eine Quelle ist immer schreibgeschützt (`source-read-only` in
 * `access.ts`) und gibt weder Dateien ihres Projekts noch ihre eigenen Quellen frei.
 *
 * Drei Dinge bleiben getrennt: die Verknüpfung mit ihrer Versionswahl, die bestätigte Auswahl zum
 * Nachladen (`prepared`) und die tatsächliche Verwendung. Verwendet ist eine Fassung erst, wenn ein
 * ausdrücklich gesendeter Auftrag sie mitnahm und der Anbieter ihn annahm; Verknüpfen, Bestätigen oder
 * eine neuere Fassung belegen nichts. Ein Widerruf geht jeder früheren Freigabe vor.
 *
 * Die Versionswahl wird beim Verknüpfen gespeichert: aktive Stände dynamisch, übrige fest auf der
 * heutigen Fassung (D33). Ein späterer Zustandswechsel lässt sie unberührt.
 */
import * as v from 'valibot'
import type { SectionRight } from './access'
import { released, textDigest } from './base-context'
import type { WorkContextEntry } from './entries'
import { idSchema, revisionSchema } from './model'
import { lifecycleStateSchema, sourceDefault, SOURCE_MODES, type LifecycleState } from './lifecycle'
import type { SectionLayout } from './structure'
import type { SectionKind } from './templates'

const id = idSchema
const key = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const stamp = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const revision = revisionSchema
const sectionKey = v.pipe(v.string(), v.regex(/^[a-z][a-z0-9-]{0,63}$/))
const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))

const SOURCE_LIMITS = { sections: 200, title: 200 } as const
const sectionKeys = v.pipe(v.array(sectionKey), v.minLength(1), v.maxLength(SOURCE_LIMITS.sections))

const sourceModeSchema = v.picklist(SOURCE_MODES)

/** Eine bestätigte Auswahl: Fassung, Abschnitte und Prüfsumme des Inhalts, gebunden an eine Freigabe. */
export const preparedSchema = v.object({ revision, sections: sectionKeys, digest, grant: id })
export type Prepared = v.InferOutput<typeof preparedSchema>

/** Ob für Session und Quelle eine Freigabe gilt, keine bestand oder die letzte widerrufen ist. */
const SOURCE_GRANTS = ['none', 'live', 'revoked'] as const

/**
 * Eine verknüpfte Quelle einer Session mit dem, was die Oberfläche über sie zeigt: Titel, Projekt,
 * Zustand und heutige Fassung der Quelle. `fixed` ist die feste Fassung; bei `dynamic` fehlt sie.
 */
export const sessionSourceSchema = v.object({
  session: key,
  contextId: id,
  projectId: id,
  /** Der zuletzt bekannte Pfad des Quellprojekts. */
  project: v.string(),
  /** Die Quelle stammt aus einem anderen Projekt als die Session. */
  foreign: v.boolean(),
  title: v.pipe(v.string(), v.maxLength(SOURCE_LIMITS.title)),
  state: lifecycleStateSchema,
  current: revision,
  mode: sourceModeSchema,
  fixed: v.optional(revision),
  prepared: v.optional(preparedSchema),
  grant: v.picklist(SOURCE_GRANTS),
  /** Übermittelte Abschnitte, die heute privat sind: Der Zugriff darauf ist widerrufen (D25, S-37). */
  withdrawn: v.optional(v.array(sectionKey)),
  created: stamp,
  updated: stamp
})
export type SessionSource = v.InferOutput<typeof sessionSourceSchema>

/**
 * Eine Verwendung: der Auftrag `commandId` nahm die Abschnitte der Fassung `revision` mit. `pending`
 * zwischen Prüfung und Antwort des Anbieters, `sent` angenommen, `unclear` ungewiss.
 */
export const sourceUseSchema = v.object({
  session: key,
  contextId: id,
  revision,
  sections: v.array(sectionKey),
  commandId: key,
  outcome: v.picklist(['pending', 'sent', 'unclear']),
  at: stamp
})
export type SourceUse = v.InferOutput<typeof sourceUseSchema>

const milestone = v.object({ revision, name: v.string() })
/** Ein Stand, den der Nutzer als Quelle wählen kann, mit seinen benannten Fassungen. */
const sourceCandidateSchema = v.object({
  id,
  projectId: id,
  project: v.string(),
  foreign: v.boolean(),
  title: v.pipe(v.string(), v.maxLength(SOURCE_LIMITS.title)),
  state: lifecycleStateSchema,
  revision,
  milestones: v.array(milestone)
})
export type SourceCandidate = v.InferOutput<typeof sourceCandidateSchema>

/** Was eine Session über ihre Quellen weiß; `earlier` sind Verwendungen inzwischen entfernter Quellen. */
export const sourcesViewSchema = v.object({
  sources: v.array(sessionSourceSchema),
  uses: v.array(sourceUseSchema),
  candidates: v.array(sourceCandidateSchema)
})
export type SourcesView = v.InferOutput<typeof sourcesViewSchema>

/** Ein Abschnitt einer Quelle zum Nachladen, mit seinem lesbaren Inhalt in der gewählten Fassung. */
export const sourceSectionSchema = v.object({
  section: sectionKey,
  kind: v.string(),
  name: v.optional(v.string()),
  entries: v.array(v.string())
})
export type SourceSection = v.InferOutput<typeof sourceSectionSchema>

/** Die Vorschau zum Nachladen: Fassung und alle heute lesbaren Abschnitte; vorausgewählt ist nichts. */
export const sourcePreviewSchema = v.object({
  contextId: id,
  title: v.string(),
  project: v.string(),
  revision,
  sections: v.array(sourceSectionSchema)
})
export type SourcePreview = v.InferOutput<typeof sourcePreviewSchema>

/** Was der Nutzer zum Nachladen bestätigt: Abschnitte und die Prüfsumme der gesehenen Vorschau. */
export const sourceSelectionSchema = v.object({ revision, sections: sectionKeys, digest })
export type SourceSelection = v.InferOutput<typeof sourceSelectionSchema>

/** Die Versionswahl, die der Nutzer trifft; `fixed` nennt die feste Fassung. */
export const sourceChoiceSchema = v.variant('mode', [
  v.object({ mode: v.literal('dynamic') }),
  v.object({ mode: v.literal('fixed'), revision })
])
export type SourceChoice = v.InferOutput<typeof sourceChoiceSchema>

/** Die Wahl beim Verknüpfen: aktiv dynamisch, sonst fest auf der heutigen Fassung (D33). */
export function choiceAtLink(state: LifecycleState, current: number): SourceChoice {
  return sourceDefault(state) === 'dynamic' ? { mode: 'dynamic' } : { mode: 'fixed', revision: current }
}

/** Die Fassung, aus der nachgeladen wird: dynamisch die heutige, fest die gewählte. */
export const loadRevision = (source: Pick<SessionSource, 'mode' | 'fixed' | 'current'>): number =>
  source.mode === 'fixed' ? (source.fixed ?? source.current) : source.current

/**
 * Wie eine Session zu einer verknüpften Quelle steht, als geschlossene Menge (D54): `linked` ohne
 * Freigabe, `released` freigegeben und noch nicht verwendet, `prepared` bestätigt und noch nicht
 * übermittelt, `used` mit belegter Fassung, `unclear` mit ungewisser, `revoked` vor allem anderen.
 */
type SourceKind = 'linked' | 'released' | 'prepared' | 'used' | 'unclear' | 'revoked'

export interface SourceStatus {
  kind: SourceKind
  /** Die bestätigte, noch nicht übermittelte Fassung. */
  prepared?: number
  /** Die zuletzt nachweislich übermittelte Fassung (`sent`); sie bleibt auch nach einer neueren belegt. */
  used?: number
  /** Die Fassung, deren letzte Übermittlung ungewiss blieb; sie gilt nicht als verwendet. */
  unclear?: number
  /** Eine neuere Fassung als die maßgebliche steht bereit. */
  newer: boolean
}

/** Die letzte Verwendung dieser Session für diese Quelle mit einem der Ausgänge; offene zählen nie. */
function lastUse(
  session: string,
  contextId: string,
  uses: readonly SourceUse[],
  outcomes: readonly SourceUse['outcome'][] = ['sent', 'unclear']
): SourceUse | undefined {
  return uses
    .filter((use) => use.session === session && use.contextId === contextId && outcomes.includes(use.outcome))
    .reduce<SourceUse | undefined>((last, use) => (!last || use.at >= last.at ? use : last), undefined)
}

/** Zustand, belegte Fassung und ob eine neuere bereitsteht; Widerruf geht vor. */
export function sourceStatus(source: SessionSource, uses: readonly SourceUse[]): SourceStatus {
  const use = lastUse(source.session, source.contextId, uses)
  const sent = lastUse(source.session, source.contextId, uses, ['sent'])
  // Nur ein angenommener Versand belegt eine Verwendung; ein ungewisser nie (D54).
  const used = sent && { used: sent.revision }
  const reference = source.mode === 'fixed' ? (source.fixed ?? source.current) : (use?.revision ?? source.current)
  const newer = source.current > reference
  if (source.grant === 'revoked') return { kind: 'revoked', ...used, newer }
  if (source.grant === 'live' && source.prepared)
    return { kind: 'prepared', prepared: source.prepared.revision, ...used, newer }
  if (use?.outcome === 'unclear') return { kind: 'unclear', unclear: use.revision, ...used, newer }
  if (use) return { kind: 'used', ...used, newer }
  return { kind: source.grant === 'live' ? 'released' : 'linked', newer }
}

/** Verwendungen von Quellen, die die Session nicht mehr verknüpft hat: frühere Wissensquellen. */
export function earlierSources(
  session: string,
  sources: readonly SessionSource[],
  uses: readonly SourceUse[]
): { contextId: string; revision: number; outcome: 'sent' | 'unclear' }[] {
  const linked = new Set(sources.filter((source) => source.session === session).map((source) => source.contextId))
  const ids = [...new Set(uses.filter((use) => use.session === session).map((use) => use.contextId))]
  return ids
    .filter((contextId) => !linked.has(contextId))
    .flatMap((contextId) => {
      const use = lastUse(session, contextId, uses)
      return use && use.outcome !== 'pending' ? [{ contextId, revision: use.revision, outcome: use.outcome }] : []
    })
}

/**
 * Die Abschnitte einer Fassung, die eine Quelle heute anbieten darf: nach den heutigen Rechten, auch
 * für frühere Fassungen (D25), in der Reihenfolge der Struktur, nur mit Inhalt. Jeder einzeln wählbar.
 */
export function sourceSections(
  entries: readonly WorkContextEntry[],
  layouts: readonly SectionLayout[],
  rights: readonly SectionRight[]
): SourceSection[] {
  const readable = entries.filter((entry) => released(rights, entry.section) && entry.text.trim())
  // Abschnitte ohne Strukturzeile (Stände vor Ticket 54) gelten als eigene, nach den übrigen.
  const laid = new Set(layouts.map((layout) => layout.section))
  const loose = [...new Set(readable.map((entry) => entry.section))]
    .filter((section) => !laid.has(section))
    .map((section) => ({ section, kind: 'custom' as const, hidden: false, base: false }))
  return [...layouts, ...loose]
    .filter((layout) => released(rights, layout.section))
    .map((layout) => ({
      section: layout.section,
      kind: layout.kind,
      ...('name' in layout && layout.name !== undefined ? { name: layout.name } : {}),
      entries: readable.filter((entry) => entry.section === layout.section).map((entry) => entry.text)
    }))
    .filter((section) => section.entries.length > 0)
}

/** Nur die ausdrücklich gewählten Abschnitte, in der Reihenfolge der Quelle. */
export const selected = (sections: readonly SourceSection[], keys: readonly string[]): SourceSection[] =>
  sections.filter((section) => keys.includes(section.section))

/** Die Prüfsumme gewählter Abschnitte einer Fassung; gleich in Oberfläche und Hauptprozess. */
export function sourceDigest(revisionNumber: number, sections: readonly SourceSection[]): string {
  return textDigest(JSON.stringify([revisionNumber, sections]))
}

/** Was der Text braucht: Namen der Arten und die Zeile zu Rolle und Projekt. */
interface SourceWords {
  kinds: Record<SectionKind, string>
  readOnly: (project: string) => string
}

/** Der Name der Datei, mit der eine Quelle dem Auftrag beiliegt. */
export const sourceAttachment = (contextId: string): string => `minimap-source-${contextId.slice(0, 8)}.md`

/**
 * Eine Quelle als Markdown, wie sie dem Auftrag beiliegt: nur die gewählten Abschnitte als Text.
 * Dateiverweise bleiben Text; Dateien des Quellprojekts liest und übergibt Minimap nicht.
 */
export function sourceText(
  title: string,
  project: string,
  revisionNumber: number,
  sections: readonly SourceSection[],
  words: SourceWords
): string {
  const lines = [`# ${title} · V${revisionNumber}`, '', words.readOnly(project)]
  for (const section of sections) {
    const kind = section.kind in words.kinds ? words.kinds[section.kind as SectionKind] : section.section
    lines.push('', `## ${section.name ?? kind}`, ...section.entries.map((text) => `- ${text}`))
  }
  return lines.join('\n') + '\n'
}
