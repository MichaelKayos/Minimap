/**
 * Die Pfade von get_docs (agent-driven-interactions/14), getrennt von den Texten: Die Werkzeugliste nennt sie
 * als Aufzählung, ohne die Doku selbst zu laden.
 */
import { isRecord } from '../../util/as-object'
import { LEVELS } from '../purposes'
import { QUICK_TYPE_NAMES } from '../quick'

/**
 * Die Fassung der Doku; steigt, wenn sich ein Text bei gleicher Vertragsversion ändert. Steht hier, damit
 * get_capabilities sie nennen kann, ohne die Doku zu laden. 2: Beispiel und Fehlerfälle je Kurztyp (46);
 * 3: Teilersetzungen mit update_interaction im Einstieg (17); 4: architecture nennt die Fassung aus dem Editor (51);
 * 5: Markierungen und Live-Felder in events (18); 6: Projektinhalte als Kopie über `minimap.file` in security (19);
 * 9: Übernahme der Fragerunde in Ticket, ADR, Konfiguration und Entscheidungsprotokoll (`document.kind`, 38);
 * 12: report mit `rechecked`, `ticket` und dem Ereignis request report_ticket (31);
 * 15: Kurztyp adr mit Modellstand und ADR-Datei (53);
 * 16: eigene Vorlagen mit Herkunft personal, project und team in security (23);
 * 21: eigene Komponenten mit define_component unter `definitions` (59);
 * 22: Kurztyp component, eine gespeicherte Definition mit neuem Gegenstand verwenden; Herkunft own (60, Q95).
 * 23: architecture nennt den Auftrag request architecture_order aus bestätigten Hinweisen (52).
 * 24: der Verweis `link` aus create_interaction im Einstieg (34); content.network noch nicht verfügbar in security (35).
 * 25: `minimap.file` nennt auch `too-large` und `not-text` (Review B34).
 * 26: architecture mit Beleg `source` an Beziehungen (77).
 */
export const DOCS_VERSION = 26

export const DOC_TOPICS = [
  'index',
  'quickstart',
  'events',
  'components',
  'security',
  'examples',
  'skill',
  // Eigene Komponenten (59): angehängt, damit die Themen ihre Stellen behalten.
  'definitions'
] as const
export type DocTopic = (typeof DOC_TOPICS)[number]

/** Alle Pfade, die get_docs kennt: die Themen, je registriertem Kurztyp `quick/<typ>`, je Stufe `examples/<stufe>`. */
export const DOC_PATHS: readonly string[] = [
  ...DOC_TOPICS,
  ...QUICK_TYPE_NAMES.map((type) => `quick/${type}`),
  ...LEVELS.map((level) => `examples/${level}`)
]

/**
 * Wo ein Agent nachliest, wenn create_interaction oder update_interaction seinen Inhalt abweist (46,
 * specs/mcp/README.md „Toolfehler … "docs":"quick/matrix"“): `quick/<typ>` je Kurztyp, `examples/custom` für eine
 * eigene Seite, `definitions` für define_component; sonst keiner. Liest vom Aufruf nur `content.type`, nie einen
 * anderen Wert.
 */
export function docsPathOf(tool: string, input: unknown, refusal: { reason: string; path?: string }) {
  // Eine abgewiesene Definition (59) steht unter `definitions`, auch ein Versionskonflikt.
  if (tool === 'define_component') return refusal.path?.startsWith('/definition') ? 'definitions' : undefined
  if (tool !== 'create_interaction' && tool !== 'update_interaction') return undefined
  if (refusal.reason !== 'invalid_input') return undefined
  if (!refusal.path?.startsWith('/content') && !refusal.path?.startsWith('/schema')) return undefined
  const type = isRecord(input) && isRecord(input['content']) ? input['content']['type'] : undefined
  if (type === 'custom') return 'examples/custom'
  const quick = QUICK_TYPE_NAMES.find((name) => name === type)
  return quick && `quick/${quick}`
}
