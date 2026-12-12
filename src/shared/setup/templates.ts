/**
 * Die eingebauten Vorlagen der Einrichtung (setup-onboarding/01, setup-onboarding/02), je
 * Sprache der App, als Markdown unter `content/<sprache>/<id>.md`. Allgemein
 * gehalten: eine Abschrift von `docs/agents/` und dem Abschnitt „Agent skills“
 * in `CLAUDE.md` von Minimap, ohne dessen Bereiche und Regeln.
 *
 * Platzhalter: `{{project}}` (Name des Ordners), `{{tickets}}` (der gewählte
 * Ticket-Ordner) und in `agents` `{{section}}` (der Minimap-Abschnitt, wie
 * `agents-section` ihn ergibt). Eine gleichnamige Datei im Benutzerdatenordner
 * (`setup-templates/<id>.md`) ersetzt die eingebaute.
 *
 * `version` steigt, sobald sich der Inhalt einer Vorlage ändert; eine spätere
 * Aktualisierung vergleicht damit (`templateVersion` in `setup.json`).
 */
import { LANGUAGES, type Language } from '../i18n'
import { setupTemplateIds, type SetupTemplateId } from './model'

interface BuiltinTemplate {
  version: number
  text: Record<Language, string>
}

const files = import.meta.glob<string>('./content/*/*.md', { query: '?raw', import: 'default', eager: true })

/** Der Inhalt einer Datei unter `content/`, mit LF, auch wenn Git sie mit CRLF ausgecheckt hat. */
function content(language: Language, id: SetupTemplateId): string {
  const text = files[`./content/${language}/${id}.md`]
  if (text === undefined) throw new Error(`setup template missing: ${language}/${id}`)
  return text.replace(/\r\n/g, '\n')
}

/** Die Fassung je Vorlage. */
const versions: Record<SetupTemplateId, number> = Object.fromEntries(setupTemplateIds.map((id) => [id, 1])) as Record<
  SetupTemplateId,
  number
>

export const builtinTemplates: Record<SetupTemplateId, BuiltinTemplate> = Object.fromEntries(
  setupTemplateIds.map((id) => [
    id,
    {
      version: versions[id],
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

/** Setzt `{{project}}` und `{{tickets}}` ein; andere `{{…}}` bleiben stehen. */
export function fillPlaceholders(text: string, values: SetupPlaceholders): string {
  return text.replace(/\{\{(project|tickets)\}\}/g, (_match, name: keyof SetupPlaceholders) => values[name])
}

/** Setzt den Minimap-Abschnitt für `{{section}}` ein (samt Zeilenende danach). */
export const fillSection = (text: string, section: string): string =>
  text.replace(/\{\{section\}\}\r?\n?/g, () => section)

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
