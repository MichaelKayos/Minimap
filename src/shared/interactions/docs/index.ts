/**
 * get_docs (agent-driven-interactions/14, Q70, vertrag.md „get_docs(path, majorVersion)“): versionsgenaue
 * Dokumentation für Agenten, gezielt je Pfad statt als ein großer Text. Rein, ohne Dateisystem und ohne Modell.
 *
 * Pfade: `index` (ohne Pfad), `quickstart`, `events`, `components`, `quick/<typ>` je registriertem Kurztyp
 * (Schema des Inhalts, ein kopierbarer Aufruf mit Antwort, Rückgabe und typische Fehler; bei `compose` dazu jeder
 * Knoten des Baums mit Beispiel, 46), `security`, `examples` und `examples/<stufe>` (ein ausführbares Beispiel je
 * Stufe), `skill` (der Skill `minimap-interactions` als SKILL.md mit seinen Prüffällen) und `definitions` (eigene
 * Komponenten mit define_component, 59).
 *
 * Ablauf „Thema ergänzen“ (46, 54–58): Text in `topics.ts` oder eigener Datei, Pfad in `DOC_TOPICS` (`paths.ts`), Eintrag in
 * `TOPICS`. Ein neuer Kurztyp bekommt seinen Pfad von selbst, braucht aber eine Zeile in `COMPONENT_DOCS`, ein
 * Beispiel (`quick-examples-*.ts`) und seine Fehlerfälle in `QUICK_ERRORS` (`errors.ts`); sonst bricht die Typprüfung.
 * Ändert sich ein Text bei gleicher Vertragsversion, steigt `DOCS_VERSION` (`paths.ts`).
 */
import { toJsonSchema } from '@valibot/to-json-schema'
import { CONTRACT_VERSION } from '../events'
import { QUICK_TYPE_NAMES, quickTypeOf, type QuickTypeName } from '../quick'
import { refuse, type Refusal } from '../reasons'
import { QUICK_ERRORS } from './errors'
import { LEVEL_EXAMPLES } from './examples'
import { composeNodesDoc } from './compose-leaves'
import { definitionsDoc } from './definitions'
import { DOC_PATHS, DOC_TOPICS, DOCS_VERSION, type DocTopic } from './paths'
import { quickExampleOf } from './quick-example'
import { SKILL_CASES, SKILL_RULES, skillText } from './skill'
import { COMPONENT_DOCS, EVENTS, QUICKSTART, SECURITY } from './topics'

const TITLES: Readonly<Record<DocTopic, string>> = {
  index: 'Minimap interactions documentation',
  quickstart: 'Quickstart',
  events: 'Events and acknowledgement',
  components: 'Components (content types)',
  security: 'Security and limits',
  examples: 'One example per level',
  skill: 'Skill minimap-interactions',
  definitions: 'Own components with define_component'
}

/** Das JSON-Schema des Inhalts eines Kurztyps; was JSON Schema nicht ausdrückt (Prüffunktionen), prüft der Server. */
function contentSchemaOf(type: QuickTypeName) {
  const quick = quickTypeOf(type)
  return (
    quick &&
    toJsonSchema(quick.sent ?? quick.content, {
      typeMode: 'input',
      errorMode: 'ignore',
      ignoreActions: ['brand', 'check', 'safe_integer', 'iso_timestamp']
    })
  )
}

function quickDoc(type: QuickTypeName) {
  const { intent, returns } = COMPONENT_DOCS[type]
  return {
    title: `content.type ${type}`,
    intent,
    returns,
    schema: contentSchemaOf(type),
    example: quickExampleOf(type),
    errors: QUICK_ERRORS[type],
    ...(type === 'compose' && { nodes: composeNodesDoc() })
  }
}

/** Die Themen mit festem Pfad, je eins ihr Inhalt; erst beim Lesen gebaut. */
const TOPICS: Readonly<Record<DocTopic, () => Record<string, unknown>>> = {
  index: () => ({ paths: DOC_PATHS }),
  quickstart: () => ({ text: QUICKSTART }),
  events: () => ({ text: EVENTS }),
  components: () => ({
    components: QUICK_TYPE_NAMES.map((type) => ({ type, ...COMPONENT_DOCS[type], docs: `quick/${type}` }))
  }),
  security: () => ({ text: SECURITY }),
  examples: () => ({ examples: LEVEL_EXAMPLES }),
  skill: () => ({ text: skillText(), rules: SKILL_RULES, cases: SKILL_CASES }),
  definitions: definitionsDoc
}

function topicOf(path: string): Record<string, unknown> | undefined {
  const named = DOC_TOPICS.find((each) => each === path)
  if (named) return TOPICS[named]()
  const example = LEVEL_EXAMPLES.find((each) => path === `examples/${each.level}`)
  if (example) return { title: `Level ${example.level}: ${example.title}`, example }
  const type = QUICK_TYPE_NAMES.find((name) => path === `quick/${name}`)
  return type && quickDoc(type)
}

/** Ein Abschnitt der Doku; ohne Pfad das Verzeichnis. Eine andere Hauptversion ist `unsupported`. */
export function readDoc(
  path = 'index',
  majorVersion?: number
): { value: Record<string, unknown> } | Refusal<'unsupported'> {
  if (majorVersion !== undefined && majorVersion !== CONTRACT_VERSION) return refuse('unsupported', '/majorVersion')
  const topic = topicOf(path)
  if (!topic) return refuse('unsupported', '/path')
  const named = DOC_TOPICS.find((each) => each === path)
  const title = named && TITLES[named]
  return { value: { contract: CONTRACT_VERSION, docs: DOCS_VERSION, path, ...(title && { title }), ...topic } }
}
