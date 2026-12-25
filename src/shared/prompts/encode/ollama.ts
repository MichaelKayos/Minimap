/**
 * Kodierer `ollama` (cli-aufrufe/21, ADR 0046): was die eigene Schleife von Ollama an `/api/chat` schickt.
 *
 * - Der Systemprompt kommt aus dem Katalog (`ollama.*`) in der Sprache, die der Aufrufer als `PromptTextOf` gibt.
 *   Alle Werte gehen in einem Durchgang hinein (`fillPlaceholders`), darum bleibt ein `{{…}}` im Arbeitsordner, in
 *   einem Werkzeugnamen oder in `AGENTS.md` stehen. `AGENTS.md` ist Inhalt des Nutzers: gekürzt über den Schutzsatz
 *   (Kopf, `[…]`, Ende) statt wie bisher am Ende abgeschnitten, nie nach Platzhaltern gelesen.
 * - Die Nachricht des Nutzers: je Verweis eine JSON-Zeile vor dem Text, wie bei Codex. Die Zeile ist der Verweis der
 *   Oberfläche mit seinem Inhalt; `PromptInput` kennt dessen Felder (Art, Zeile, Seite …) nicht, darum kommen die
 *   Verweise neben der Eingabe. Bilder und Skills nimmt die Schleife nicht: `unsupported-part`.
 */
import { MAX_PROMPT } from '../../contract/values'
import type { Refused } from '../../file-problem'
import { imageNameOf } from '../../sessions/native-context'
import { guardInput, guardText, USER_TEXT, type GuardRules } from '../guards'
import type { PromptInput } from '../input'
import type { PromptReason } from '../reasons'
import { fillPlaceholders, type PromptTextOf } from '../text-of'
import type { PromptTextId } from '../texts/ids'
import type { WireReference } from './references'

export interface OllamaSystem {
  cwd: string
  /** Die Namen der angebotenen Werkzeuge; leer bei einem Modell ohne Werkzeuge (G6). */
  tools: readonly string[]
  /** Ob Schreiben angeboten ist: gar nicht, mit Einzelfreigabe (`asked`) oder im Agenten-Turn ohne Rückfrage (`free`). */
  writes: 'none' | 'asked' | 'free'
  /** `AGENTS.md` des Arbeitsordners, wie gelesen; fehlt sie, ohne. */
  agents?: string | undefined
}

/**
 * Kleine Modelle haben wenig Kontext (G7): Ein großes `AGENTS.md` wird gekürzt, nicht weggelassen. Steuerzeichen
 * werden entfernt, nicht abgelehnt: Bisher kam jede lesbare Datei durch.
 */
const AGENTS_RULES: GuardRules = { limit: 16_000, unit: 'chars', overflow: 'clip', controls: 'strip' }

const WRITE_TEXTS = {
  none: 'ollama.tools.read-only',
  asked: 'ollama.tools.approval',
  free: 'ollama.tools.workspace'
} as const satisfies Record<OllamaSystem['writes'], PromptTextId>

function toolLines({ tools, writes }: OllamaSystem, text: PromptTextOf): string {
  if (!tools.length) return text('ollama.tools.none')
  return [
    fillPlaceholders(text('ollama.tools.offered'), { names: tools.join(', ') }),
    text(WRITE_TEXTS[writes]),
    text('ollama.tools.excerpts')
  ].join('\n')
}

/** `AGENTS.md` nach dem Schutzsatz; leer oder nur Leerraum: nichts. */
function agentsText(agents: string | undefined): string | undefined {
  const trimmed = agents?.trim()
  if (!trimmed) return undefined
  const guarded = guardText(trimmed, AGENTS_RULES)
  return 'reason' in guarded ? undefined : guarded.text
}

export function ollamaSystem(parts: OllamaSystem, text: PromptTextOf): string {
  const base = fillPlaceholders(text('ollama.system'), { cwd: parts.cwd, tools: toolLines(parts, text) })
  const agents = agentsText(parts.agents)
  return agents === undefined ? base : base + '\n\n' + fillPlaceholders(text('ollama.agents'), { agents })
}

/** Der Text des Nutzers: Grenze wie die des nativen Chats, sonst `USER_TEXT`; Verweise ja, Bilder und Skills nein. */
const USER_RULES: GuardRules = {
  limit: MAX_PROMPT,
  unit: 'chars',
  overflow: 'refuse',
  ...USER_TEXT,
  parts: { references: true }
}

/** Ein Bild (angehängt oder der Blick) oder ein Skill: Die Schleife kann beides nicht. */
const unsupported = (item: WireReference) => item.kind === 'skill' || imageNameOf(item) !== undefined

/** Die Nachricht des Nutzers: je Verweis eine JSON-Zeile, dann der Text. */
export function ollamaUserText(
  input: PromptInput,
  references: readonly WireReference[]
): { text: string } | Refused<PromptReason> {
  if (references.some(unsupported)) return { reason: 'unsupported-part' }
  const guarded = guardInput(input, USER_RULES)
  if ('reason' in guarded) return guarded
  return { text: [...references.map((item) => JSON.stringify(item)), guarded.text].join('\n') }
}
