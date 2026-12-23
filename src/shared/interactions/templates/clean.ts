/**
 * Eine bereinigte Vorlage aus einer bestehenden Interaktion (agent-driven-interactions/23; Q41, Q48; sicherheit.md
 * „Vorlagen brauchen eine Vorschau der entfernten und verbleibenden Inhalte, inklusive eingebetteten Codes. Ohne
 * sichere Bereinigung keine automatische Weitergabe“). Rein, ohne Dateisystem.
 *
 * In die Vorlage kommt nur der Inhalt der gezeigten Fassung mit Zweck und Modus. Weg bleiben Antworten und
 * Ereignisse, lokale Entwürfe, Session und Umgebung, Freigaben, Verknüpfungen, Markierungen, frühere Fassungen,
 * Ablaufdatum und requestKeys. Projektpfade im Inhalt bleiben und stehen darum einzeln in der Vorschau.
 *
 * Eine Custom-Seite bringt eigenen Code mit, den die App nicht sicher bereinigen kann: Ihre Vorschau nennt ihn
 * (`blocked: 'embedded_code'`), speichern lässt sie sich nicht (`unsupported`). Ebenso eine Verwendung einer
 * Komponente (Ticket 60): Ihre Definition liegt je Umgebung (Q95), eine Vorlage trüge sie in andere
 * (`blocked: 'component_definition'`); `definition` steht darum auch nicht unter den ersetzbaren Feldern.
 */
import type { Interaction } from '../interaction'
import { COMPONENT_DOCS } from '../docs/topics'
import { quickExampleOf } from '../docs/quick-example'
import { QUICK_TYPE_NAMES, type QuickTypeName } from '../quick'
import { refuse, type Refusal } from '../reasons'
import { normalizeSearch } from './search'
import type { InteractionTemplate, TemplateReturns, UserTemplateScope } from './template'

/** Was die Bereinigung entfernt, in fester Folge. */
export const REMOVED_PARTS = [
  'answers',
  'drafts',
  'session',
  'grants',
  'links',
  'annotations',
  'versions',
  'expiry',
  'request_keys'
] as const
export type RemovedPart = (typeof REMOVED_PARTS)[number]

/** Warum aus einer Interaktion keine Vorlage wird, in fester Folge. */
export const TEMPLATE_BLOCKS = ['embedded_code', 'component_definition'] as const
export type TemplateBlock = (typeof TEMPLATE_BLOCKS)[number]

/** Was in der Vorlage bleibt: der Inhaltstyp, jedes ersetzbare Feld und jeder Projektpfad im Inhalt. */
type KeptPart = { part: 'type'; type: string } | { part: 'field'; name: string } | { part: 'path'; path: string }

interface CleanPreview {
  kept: KeptPart[]
  /** Entfernt, mit Anzahl, wo die Interaktion etwas davon hat (Antworten, Fassungen, requestKeys). */
  removed: { part: RemovedPart; count?: number }[]
  /** Eingebetteter Code einer Custom-Seite oder die Definition einer Komponente: sichtbar, aber keine Vorlage. */
  blocked?: TemplateBlock
}

/** Höchstens so viele Projektpfade nennt die Vorschau. */
const MAX_PATHS = 50

/** Schlüssel im Inhalt, deren Text ein Pfad im Projekt ist (Dokument, Bild, Quelle, Ticket). */
const PATH_KEYS = new Set(['path', 'ticket'])

function pathsIn(value: unknown, found: Set<string>): void {
  if (found.size >= MAX_PATHS) return
  if (Array.isArray(value)) return value.forEach((entry) => pathsIn(entry, found))
  if (typeof value !== 'object' || value === null) return
  for (const [key, entry] of Object.entries(value)) {
    if (PATH_KEYS.has(key) && typeof entry === 'string') found.add(entry)
    else pathsIn(entry, found)
  }
}

const blockOf = (type: string): QuickTypeName | undefined => QUICK_TYPE_NAMES.find((name) => name === type)

/** Was eine Vorlage aus diesem Inhaltstyp sperrt; ohne Grund wird sie eine. */
export function templateBlockOf(type: string): TemplateBlock | undefined {
  if (type === 'component') return 'component_definition'
  return blockOf(type) === undefined ? 'embedded_code' : undefined
}

/** Die ersetzbaren Felder: alle Felder des Inhalts außer `type` und der Definition des Hosts. */
const fieldsOf = (interaction: Interaction): string[] =>
  Object.keys(interaction.content).filter((key) => key !== 'type' && key !== 'definition')

/** Die Vorschau der Bereinigung; dieselbe Rechnung wie beim Speichern. */
export function cleanPreview(interaction: Interaction): CleanPreview {
  const paths = new Set<string>()
  pathsIn(interaction.content, paths)
  const counted: Partial<Record<RemovedPart, number>> = {
    answers: interaction.events.length,
    versions: interaction.version - 1,
    request_keys: interaction.requestKeys?.length ?? 0
  }
  const removed = REMOVED_PARTS.filter((part) => part !== 'expiry' || interaction.expiresAt !== undefined).map(
    (part) => {
      const count = counted[part]
      return count === undefined ? { part } : { part, count }
    }
  )
  const blocked = templateBlockOf(interaction.content.type)
  return {
    kept: [
      { part: 'type', type: interaction.content.type },
      ...fieldsOf(interaction).map((name) => ({ part: 'field' as const, name })),
      ...[...paths].map((path) => ({ part: 'path' as const, path }))
    ],
    removed,
    ...(blocked && { blocked })
  }
}

/** Der Teil einer ID aus dem Namen: klein, ohne Umlaute, Wörter mit `-`, höchstens 40 Zeichen. */
export function slugOf(name: string): string {
  const slug = normalizeSearch(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/, '')
  return slug === '' ? 'template' : slug
}

/** Was der Agent nach einer Antwort erhält, aus der Doku des Kurztyps. */
function returnsOf(type: QuickTypeName, purpose: Interaction['purpose']): TemplateReturns {
  const kind = purpose === 'quiz' ? 'quiz_result' : purpose === 'report' ? 'request' : 'answer'
  return { kind, fields: COMPONENT_DOCS[type].returns, example: quickExampleOf(type).answer ?? {} }
}

interface CleanRequest {
  origin: UserTemplateScope
  /** Der Name, den der Nutzer der Vorlage gibt. */
  name: string
  /** Die Fassung der Vorlage; eine geänderte bekommt eine neue (komponenten.md). */
  version: number
}

/** Die bereinigte Vorlage; eine Custom-Seite und eine Komponente sind `unsupported`. */
export function cleanTemplate(
  interaction: Interaction,
  { origin, name, version }: CleanRequest
): InteractionTemplate | Refusal<'unsupported'> {
  const type = blockOf(interaction.content.type)
  if (type === undefined || templateBlockOf(type)) return refuse('unsupported', '/content/type')
  const title = name.trim()
  return {
    id: `${origin}.${slugOf(title)}`,
    version,
    origin,
    goal: interaction.purpose,
    title,
    useCase: title,
    keywords: normalizeSearch(title)
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word.length >= 3)
      .slice(0, 20),
    mode: interaction.mode,
    content: structuredClone(interaction.content),
    fields: fieldsOf(interaction),
    returns: returnsOf(type, interaction.purpose)
  }
}
