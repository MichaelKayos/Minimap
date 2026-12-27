/**
 * Die Versionshistorie im App-Rahmen (agent-driven-interactions/17, Q34, bedienung.md „Wiederherstellung aus dem
 * Verlauf erzeugt eine neue Fassung“): die gemerkten Fassungen einer Frage, der Vergleich einer früheren mit der
 * gezeigten als Zeilen-Diff und die Wiederherstellung als neuer Stand über den Controller. Liest und schreibt nur
 * über den Controller; welche Frage zum Fenster gehört, prüft die Route.
 */
import { canonicalJson } from '../../shared/interactions/canonical-json'
import type { InteractionId } from '../../shared/interactions/ids'
import type { Interaction } from '../../shared/interactions/interaction'
import { refuse, type Refusal } from '../../shared/interactions/reasons'
import type { StoredVersion } from '../../shared/interactions/versions'
import type { DiffView } from '../../shared/git/diff-lines'
import { lineDiff } from '../../shared/util/line-diff'
import type { StoredController } from '../interaction-mcp'

/** Eine Fassung in der Liste: Nummer, Zeitpunkt, ob sie gezeigt ist und woraus sie wiederhergestellt wurde. */
interface VersionEntry {
  version: number
  savedAt: number
  current: boolean
  restoredFrom?: number
  title?: string
}

/** Was eine Fassung ausmacht, als lesbarer Text mit festen Schlüsseln: Titel, Hauptaktion, Inhalt, Nutzschema. */
function textOf({
  title,
  mainAction,
  content,
  schema
}: Pick<StoredVersion, 'title' | 'mainAction' | 'content' | 'schema'>) {
  const shown = { title, mainAction, content, schema }
  return JSON.stringify(JSON.parse(canonicalJson(shown)), null, 2)
}

export function createVersionHistory(controller: Pick<StoredController, 'versions' | 'restoreVersion'>) {
  return {
    /** Die Fassungen, die neueste zuerst; die gezeigte ist `current`. */
    list(interaction: Interaction): VersionEntry[] {
      return controller
        .versions(interaction.id)
        .map(({ version, savedAt, restoredFrom, title }) => ({
          version,
          savedAt,
          current: version === interaction.version,
          ...(restoredFrom !== undefined && { restoredFrom }),
          ...(title !== undefined && { title })
        }))
        .reverse()
    },
    /** Der Unterschied von `version` zur gezeigten Fassung; eine unbekannte ist `invalid_input`. */
    compare(interaction: Interaction, version: number): { diff: DiffView } | Refusal<'invalid_input'> {
      const stored = controller.versions(interaction.id).find((item) => item.version === version)
      if (!stored) return refuse('invalid_input', '/version')
      return { diff: lineDiff(textOf(stored), textOf(interaction)) }
    },
    /** Stellt `version` als neuen Stand her; `expected` ist die Fassung, die der Rahmen zeigte. */
    restore(id: InteractionId, version: number, expected: number) {
      const restored = controller.restoreVersion(id, version, expected)
      return 'reason' in restored ? restored : { version: expected + 1 }
    }
  }
}

export type VersionHistory = ReturnType<typeof createVersionHistory>
