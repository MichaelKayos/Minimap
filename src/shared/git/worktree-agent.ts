/**
 * Was der Agent über seinen Worktree erfährt (worktree-management/07, Spec
 * Q23/Q24): Umgebungsvariablen für Vorbereitung und `claude`-Prozess, ein Block
 * von 10 Ports je Worktree, die Platzhalter `{{worktree}}`, `{{branch}}`,
 * `{{base}}` in Vorlagen und der feste Absatz am Ende der ersten Nachricht.
 * Reine Funktionen; Fälle in `fixtures/git/worktree-agent.json`.
 *
 * Der Absatz geht an `claude`, nicht an die Oberfläche: Sein Text steht darum
 * hier je Sprache, nicht im Katalog (wie die Prompts in `workflow/prompt.ts`).
 */
import type { Language } from '../i18n'
import type { PromptTextOf } from '../prompts/text-of'
import { substitute } from '../template-variables/substitute'

/** Was über einen Worktree feststeht, wenn eine Session darin startet. */
export interface AgentWorktree {
  /** Der Name, wie im Reiter „Worktrees“: der letzte Teil des Pfads. */
  name: string
  /** Der Branch; leer ohne Branch (detached). */
  branch: string
  /** Wovon der Branch abzweigte; leer, wenn unbekannt. */
  base: string
  /** Der erste Port des Blocks; fehlt, wenn keiner frei war. */
  portBase?: number | undefined
}

/** Ports je Worktree. */
export const PORT_BLOCK_SIZE = 10
/** Der erste Block. */
export const FIRST_PORT_BASE = 41000
/**
 * Der letzte Block: Er endet unter 49152, wo Windows und macOS die Ports für
 * kurze Verbindungen nehmen. 815 Blöcke.
 */
export const LAST_PORT_BASE = 49140

/** Ist das der Anfang eines Blocks im Bereich? Gemerkte Werte prüft das Gedächtnis damit. */
export function isPortBase(value: number): boolean {
  return (
    Number.isInteger(value) &&
    value >= FIRST_PORT_BASE &&
    value <= LAST_PORT_BASE &&
    (value - FIRST_PORT_BASE) % PORT_BLOCK_SIZE === 0
  )
}

/**
 * Der niedrigste Block, den kein anderer Worktree hat. Einmal vergeben, merkt
 * Minimap ihn (Gedächtnis der Worktrees): So bleibt er dem Worktree, bis Git ihn
 * nicht mehr nennt. `undefined`: Alle sind vergeben.
 */
export function freePortBase(taken: readonly number[]): number | undefined {
  const used = new Set(taken)
  for (let base = FIRST_PORT_BASE; base <= LAST_PORT_BASE; base += PORT_BLOCK_SIZE) {
    if (!used.has(base)) return base
  }
  return undefined
}

/**
 * Die Umgebungsvariablen für Vorbereitung (worktree-management/06) und
 * `claude`-Prozess. `MINIMAP_PORT_BASE` fehlt ohne Block; die anderen stehen
 * immer da, leer, wenn unbekannt. An der Claude-Konfiguration ändert das nichts.
 */
export function worktreeEnvironment(worktree: AgentWorktree): Record<string, string> {
  return {
    MINIMAP_WORKTREE: worktree.name,
    MINIMAP_WORKTREE_BRANCH: worktree.branch,
    MINIMAP_WORKTREE_BASE: worktree.base,
    ...(worktree.portBase !== undefined && { MINIMAP_PORT_BASE: String(worktree.portBase) })
  }
}

/**
 * Setzt `{{worktree}}` (Name), `{{branch}}` und `{{base}}` ein; ohne Worktree
 * leer. Andere Platzhalter bleiben stehen. Leerraum am Zeilenende, den ein
 * Platzhalter hinterlässt, fällt weg; ein Text ohne diese Platzhalter bleibt,
 * wie er ist, bis auf Bausteine des Katalogs mit `texts` (cli-aufrufe/23).
 */
export function fillWorktreePlaceholders(
  text: string,
  worktree: Pick<AgentWorktree, 'name' | 'branch' | 'base'> | undefined,
  texts?: PromptTextOf
): string {
  const filled = substitute(text, 'worktree', { worktree, texts })
  return filled.used.length ? filled.text.replace(/[ \t]+$/gm, '') : filled.text
}

const paragraphTexts: Record<
  Language,
  {
    where: (name: string, details: string) => string
    branch: (branch: string) => string
    noBranch: string
    base: (base: string) => string
    rule: string
    ticket: (path: string) => string
  }
> = {
  de: {
    where: (name, details) => `Du arbeitest im Worktree ${name} (${details}).`,
    branch: (branch) => `Branch ${branch}`,
    noBranch: 'ohne Branch',
    base: (base) => `Basis ${base}`,
    rule: 'Committe auf diesem Branch und merge nicht selbst.',
    ticket: (path) => `Dein Ticket liegt im Worktree unter ${path}.`
  },
  en: {
    where: (name, details) => `You are working in the worktree ${name} (${details}).`,
    branch: (branch) => `branch ${branch}`,
    noBranch: 'no branch',
    base: (base) => `base ${base}`,
    rule: 'Commit on this branch and do not merge it yourself.',
    ticket: (path) => `Your ticket is in the worktree at ${path}.`
  }
}

/**
 * Der feste Absatz für die erste Nachricht: Worktree, Branch, Basis, die Regel
 * und, mit Ticket, sein Pfad im Worktree (relativ: Die Session startet dort).
 */
export function worktreeParagraph(
  worktree: Pick<AgentWorktree, 'name' | 'branch' | 'base'>,
  ticket: string | undefined,
  language: Language
): string {
  const text = paragraphTexts[language]
  const details = [worktree.branch ? text.branch(worktree.branch) : text.noBranch]
  if (worktree.base) details.push(text.base(worktree.base))
  const sentences = [text.where(worktree.name, details.join(', ')), text.rule]
  if (ticket) sentences.push(text.ticket(ticket))
  return sentences.join(' ')
}

/**
 * Was Minimap zuletzt mit dem Absatz im Auftrag tat: keiner, einer eingefügt,
 * oder der Nutzer hat ihn bearbeitet (dann fasst Minimap den Text nicht mehr an).
 */
export type ParagraphState = { kind: 'none' } | { kind: 'inserted'; paragraph: string } | { kind: 'edited' }

/**
 * Setzt den Absatz in den Auftrag der Vorschau, wenn sich Worktree oder Basis
 * ändern. Steht der zuletzt eingefügte noch unverändert im Text, auch wenn der
 * Nutzer danach weitergeschrieben hat, wird er an seiner Stelle ersetzt oder
 * entfernt (mit der Leerzeile davor). Ohne eingefügten kommt der neue nach
 * einer Leerzeile ans Ende. Hat der Nutzer den Absatz selbst geändert, gehört
 * der Text ihm, auch bei späteren Wechseln: weder verdoppelt noch überschrieben.
 */
export function placeWorktreeParagraph(
  text: string,
  state: ParagraphState,
  next: string | undefined
): { text: string; state: ParagraphState } {
  if (state.kind === 'edited') return { text, state }
  if (state.kind === 'inserted') {
    const at = text.lastIndexOf(state.paragraph)
    if (at < 0) return { text, state: { kind: 'edited' } }
    const after = text.slice(at + state.paragraph.length)
    if (next !== undefined) {
      return { text: text.slice(0, at) + next + after, state: { kind: 'inserted', paragraph: next } }
    }
    const before = text.slice(0, at).replace(/\n\n$/, '')
    const joined = after.trim() ? before + after : before.trimEnd()
    return { text: joined, state: { kind: 'none' } }
  }
  if (next === undefined) return { text, state }
  const kept = text.trimEnd()
  return { text: kept ? `${kept}\n\n${next}` : next, state: { kind: 'inserted', paragraph: next } }
}

/**
 * Der Auftrag eines Starts im Worktree ohne Vorschau (worktree-management/07,
 * Q24): Der Absatz kommt mit Platzhaltern ans Ende; der Start setzt Name,
 * Branch und Basis des Worktrees ein, in dem die Session wirklich startet,
 * auch eines, der erst noch entsteht. `shown`: der Absatz, den die Vorschau
 * für einen anderen Worktree einsetzte („Neuen Worktree“ in der Rückfrage); er
 * weicht, solange er unverändert dasteht, sonst gehört der Text dem Nutzer.
 * Ohne Auftrag (Schnellstart) oder ohne Worktree bleibt der Auftrag, wie er ist.
 */
export function promptForWorktree(
  prompt: string,
  {
    inWorktree,
    ticket,
    language,
    shown
  }: { inWorktree: boolean; ticket: string | undefined; language: Language; shown?: string | undefined }
): string {
  if (!inWorktree || !prompt.trim()) return prompt
  const next = worktreeParagraph({ name: '{{worktree}}', branch: '{{branch}}', base: '{{base}}' }, ticket, language)
  if (prompt.includes(next)) return prompt
  return placeWorktreeParagraph(
    prompt,
    shown === undefined ? { kind: 'none' } : { kind: 'inserted', paragraph: shown },
    next
  ).text
}
