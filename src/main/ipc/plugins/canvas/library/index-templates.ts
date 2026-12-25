/**
 * Die Vorlagen im Index eines Speicherbereichs (whiteboard-vorlagen/01, Entscheidungen 1 und 2):
 * Eintragen, Umbenennen, Austragen. Nur Metadaten; die Datei der Vorlage legt `library-templates.ts`
 * an und entfernt sie. Geprüft wird gegen den Stand der Datei, nicht gegen die Oberfläche: Ein
 * Name ist je Bereich einmal vergeben, ohne Unterschied der Groß- und Kleinschreibung.
 * Unbekannte Felder eines Eintrags bleiben stehen.
 */
import { isRecord } from '../../../../../shared/util/as-object'
import { templateNameTaken } from '../../../../../shared/whiteboards/template-path'
import { readIndex, sorted } from './index-file'
import type { IndexChange } from './index-groups'

type Raw = Record<string, unknown>

const templates = (raw: Raw): Raw => (isRecord(raw['templates']) ? { ...raw['templates'] } : {})

function nameProblem(raw: Raw, name: string, except?: string): IndexChange | undefined {
  if (!name) return { refused: 'empty' }
  return templateNameTaken(readIndex(raw).templates, name, except) ? { refused: 'taken' } : undefined
}

/** Trägt die Vorlage `id` mit Name und Pfad ein, eine persönliche mit der Herkunft ihrer Bezüge. */
export function withNewTemplate(
  raw: Raw,
  template: { id: string; name: string; path: string; origin?: string | undefined }
): IndexChange {
  const name = template.name.trim()
  const problem = nameProblem(raw, name)
  if (problem) return problem
  const next = templates(raw)
  next[template.id] = sorted({
    name,
    path: template.path,
    ...(template.origin !== undefined && { origin: template.origin })
  })
  return { index: { ...raw, templates: sorted(next) } }
}

/** Benennt die Vorlage um; Pfad, ID und übrige Felder bleiben. */
export function withTemplateName(raw: Raw, id: string, name: string): IndexChange {
  const next = templates(raw)
  const current = next[id]
  if (!isRecord(current)) return { refused: 'gone' }
  const trimmed = name.trim()
  const problem = nameProblem(raw, trimmed, id)
  if (problem) return problem
  next[id] = sorted({ ...current, name: trimmed })
  return { index: { ...raw, templates: sorted(next) } }
}

/** Trägt die Vorlage aus. */
export function withoutTemplate(raw: Raw, id: string): IndexChange {
  const next = templates(raw)
  if (!isRecord(next[id])) return { refused: 'gone' }
  delete next[id]
  return { index: { ...raw, templates: sorted(next) } }
}
