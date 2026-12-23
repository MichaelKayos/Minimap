/**
 * Die eingebauten Vorlagen der Einrichtung (setup-onboarding/01, setup-onboarding/02), je
 * Sprache der App, als Markdown unter `content/<sprache>/<id>.md`. Allgemein
 * gehalten: eine Abschrift von `docs/agents/` und dem Abschnitt „Agent skills“
 * in `CLAUDE.md` von Minimap, ohne dessen Bereiche und Regeln.
 *
 * Platzhalter: Welche Variablen in einer Setup-Vorlage gelten (`use` `setup`, in `agents` auch `setup-agents`), steht im
 * Verzeichnis `src/shared/template-variables/` (`registry.ts`; Rezept `docs/howto/vorlagenvariable.md`), nicht hier;
 * dazu Bausteine des Prompt-Katalogs (`{{baustein:…}}`, cli-aufrufe/23) mit den wirksamen Prompttexten. Eine
 * gleichnamige Datei im Benutzerdatenordner (`setup-templates/<id>.md`) ersetzt die eingebaute.
 *
 * `version` steigt, sobald sich der Inhalt einer Vorlage ändert; eine spätere
 * Aktualisierung vergleicht damit (`templateVersion` in `setup.json`).
 */
import { LANGUAGES, type Language } from '../i18n'
import type { PromptTextOf } from '../prompts/text-of'
import { substitute } from '../template-variables/substitute'
import { setupTemplateIds, type SetupTemplateId } from './model'

interface BuiltinTemplate {
  version: number
  text: Record<Language, string>
}

const files = import.meta.glob<string>('./content/*/*.md', { query: '?raw', import: 'default', eager: true })

/**
 * Der Inhalt einer Datei `content/<sprache>/<name>.md`, mit LF, auch wenn Git sie mit CRLF
 * ausgecheckt hat. Neben den Vorlagen auch der Standard-Skill `minimap-tickets` (setup-onboarding/07).
 */
export function content(language: Language, name: string): string {
  const text = files[`./content/${language}/${name}.md`]
  if (text === undefined) throw new Error(`setup template missing: ${language}/${name}`)
  return text.replace(/\r\n/g, '\n')
}

/** Die Fassung je Vorlage. */
const versions: Partial<Record<SetupTemplateId, number>> = {
  'agents-section': 2,
  'issue-tracker': 4,
  'triage-labels': 2
}

export const builtinSetupTemplates: Record<SetupTemplateId, BuiltinTemplate> = Object.fromEntries(
  setupTemplateIds.map((id) => [
    id,
    {
      version: versions[id] ?? 1,
      text: Object.fromEntries(LANGUAGES.map((language: Language) => [language, content(language, id)])) as Record<
        Language,
        string
      >
    }
  ])
) as Record<SetupTemplateId, BuiltinTemplate>

/** Die Werte der Platzhalter. */
interface SetupPlaceholders {
  project: string
  tickets: string
}

/** Setzt `{{project}}`, `{{tickets}}` und mit `texts` Bausteine ein; andere `{{…}}` bleiben stehen. */
export function fillSetupPlaceholders(text: string, values: SetupPlaceholders, texts?: PromptTextOf): string {
  return substitute(text, 'setup', { setup: values, texts }).text
}

/** Setzt den Minimap-Abschnitt für `{{section}}` ein (samt Zeilenende danach). */
export const fillSection = (text: string, section: string): string =>
  substitute(text, 'setup-agents', { setup: { project: '', tickets: '', section } }).text

/** Der Name einer Benutzervorlage im Ordner `setup-templates/` des Benutzerdatenordners. */
export const userTemplateFile = (id: SetupTemplateId, language?: Language): string =>
  language ? `${id}.${language}.md` : `${id}.md`

/** Der Ordner der Benutzervorlagen im Benutzerdatenordner. Nicht `templates/`: dort liegen die Session-Vorlagen. */
export const USER_SETUP_TEMPLATES_FOLDER = 'setup-templates'

/** Das erste Feature, das die Einrichtung in einem Ticket-Ordner ohne Features anlegt: Ordner und Datei seines Tickets. */
export const firstFeature: Record<Language, { folder: string; ticket: string }> = {
  de: { folder: 'erste-schritte', ticket: '01-einrichtung-pruefen.md' },
  en: { folder: 'getting-started', ticket: '01-check-the-setup.md' }
}
