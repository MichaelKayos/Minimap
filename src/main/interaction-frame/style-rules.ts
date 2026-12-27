/**
 * Die Übergabe der Designregeln einer beantworteten Stilauswahl ins Studio (agent-driven-interactions/48, E9,
 * gestaltung-c4.md „Ein Projektupdate oder Wechsel ins Design Studio erfolgt bewusst über die vorhandenen
 * Freigabewege“). Ins Projekt geht der Entwurf über die geprüfte Übernahme (Quelle `styleDraft` in
 * `document-drafts.ts`, Ticket 38); hier nur der Weg ins Studio aus Ticket 20.
 *
 * - Quelle ist die gesendete Antwort der gezeigten Fassung, nie ein Entwurf und nie Text aus der Oberfläche: Die
 *   Zeilen schreibt die App aus Antwort, Inhalt und Katalogwörtern (`styleRuleLines`).
 * - `preview` liest nur und zeigt die neue Datei. `toStudio` legt nach Bestätigung einen neuen Prototyp ohne Quelle
 *   an, mit dem Entwurf als `DESIGN.md` in seinem neuen Ordner unter `imports/` (`filesToStudio`); nie über einen
 *   vorhandenen Ordner. Abbrechen heißt, `toStudio` nicht zu rufen: Keine Datei entsteht.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath } from '../../shared/brands'
import type { Interaction } from '../../shared/interactions/interaction'
import {
  DESIGN_FILE,
  sentStyleOf,
  styleRuleLines,
  type StudioRulesPreview,
  type StyleRuleWords
} from '../../shared/interactions/quick/style-rules'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import { STUDIO_IMPORTS_FOLDER } from '../../shared/interactions/studio-exchange'
import { lineDiff } from '../../shared/util/line-diff'
import type { StudioExchange } from './studio-exchange'

type RulesRefusal = Refusal<'unsupported' | 'conflict' | 'unavailable'>

interface StyleRulesParts {
  /** Der Weg ins Studio aus Ticket 20. */
  studio: Pick<StudioExchange, 'filesToStudio'>
  /** Die Wörter des Entwurfs in der Sprache der App, je Aufruf gefragt. */
  words(): StyleRuleWords
}

const encoder = new TextEncoder()

export function createStyleRules({ studio, words }: StyleRulesParts) {
  /** Der Text des Entwurfs zur gesendeten Antwort der Fassung `version`, sonst warum nicht. */
  function textOf(interaction: Interaction, version: number): string | RulesRefusal {
    const sent = sentStyleOf(interaction, version)
    if (sent === undefined) return refuse('unsupported')
    if (sent === null) return refuse('conflict', '/version')
    return `${styleRuleLines(sent.frame, sent.answer, words()).join('\n')}\n`
  }

  /** Was ins Studio ginge: Ort der neuen Ablage und die neue Datei als Diff. Liest nur. */
  function preview(interaction: Interaction, version: number): StudioRulesPreview | RulesRefusal {
    const text = textOf(interaction, version)
    if (typeof text !== 'string') return text
    return { path: `${STUDIO_IMPORTS_FOLDER}/`, diff: lineDiff('', text) }
  }

  /** Legt nach Bestätigung den Prototyp in der Ablage der Umgebung `environment` des Fensters an. */
  async function toStudio(
    interaction: Interaction,
    version: number,
    environment: AbsolutePath
  ): Promise<{ prototypeId: string } | RulesRefusal> {
    const text = textOf(interaction, version)
    const entry = childEntry(ROOT_ENTRY, DESIGN_FILE)
    if (typeof text !== 'string') return text
    if (!entry) return refuse('unavailable')
    const made = await studio.filesToStudio(environment, interaction, version, new Map([[entry, encoder.encode(text)]]))
    if ('reason' in made) return refuse(made.reason === 'gone' ? 'conflict' : 'unavailable')
    return { prototypeId: made.prototypeId }
  }

  return { preview, toStudio }
}

export type StyleRules = ReturnType<typeof createStyleRules>
