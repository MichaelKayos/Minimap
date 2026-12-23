/**
 * Die Übergabe der Designregeln einer beantworteten Stilauswahl im App-Rahmen (agent-driven-interactions/48): „Übergabe
 * prüfen“ holt die Vorschau für das gewählte Ziel vom Hauptprozess, „Abbrechen“ verwirft sie ohne Anfrage,
 * „Übergeben“ schreibt erst danach. Ins Projekt über die geprüfte Übernahme (Ticket 38, nur gegen den gezeigten
 * Stand; eine geänderte Datei steht als Wort da und die Vorschau zeigt den neuen Stand), ins Studio als neuer
 * Prototyp (Ticket 20). Wie `use-grilling-adoption.ts`.
 */
import { ref, shallowRef } from 'vue'
import type { InteractionRefusalReason } from '../../../shared/contract/interactions'
import type { DiffView } from '../../../shared/git/diff-lines'
import { interactionIdFrom } from '../../../shared/interactions/ids'
import type { FrameItem } from '../../../shared/interactions/frame'
import { DESIGN_FILE, type StyleRuleTarget } from '../../../shared/interactions/quick/style-rules'
import { importPathOf } from '../../../shared/interactions/studio-exchange'
import { api } from '../app/api'
import { reportError } from '../errors/report-error'
import { useInteractionsStore } from '../stores/interactions'
import { useStudioExchangeStore } from '../stores/studio-exchange'

/** Wo die Übergabe steht: nichts gezeigt, Vorschau wird gelesen, Vorschau offen, wird geschrieben, übergeben. */
type RulesPhase = 'idle' | 'loading' | 'review' | 'writing' | 'done'

/** Ein Problem der Übergabe: ein Grund des Vertrags oder eine geänderte Datei. */
export type RulesProblem = InteractionRefusalReason | 'changed'

/** Die gezeigte Vorschau: Ziel, Ort, gelesener Stand (`null`: entsteht neu) und Diff. */
export interface RulesPreview {
  target: StyleRuleTarget
  path: string
  fileVersion: string | null
  diff: DiffView
}

export function useStyleRules(item: () => FrameItem) {
  const store = useInteractionsStore()
  const exchange = useStudioExchangeStore()
  const phase = ref<RulesPhase>('idle')
  const preview = shallowRef<RulesPreview>()
  const problem = ref<RulesProblem>()
  /** Ob geschrieben wurde; `false`: Der Abschnitt stand schon so da. */
  const written = ref<boolean>()
  /** Wo die Designregeln nach der Übergabe ins Studio liegen, relativ zur Umgebung. */
  const location = ref<string>()

  const targetOf = () => {
    const interactionId = interactionIdFrom(item().interactionId)
    return interactionId && { interactionId, version: item().version }
  }

  /** Die Vorschau des Hauptprozesses für ein Ziel; `adopted`: steht schon so im Projekt. */
  async function read(target: StyleRuleTarget) {
    const input = targetOf()
    if (!input) return { reason: 'unavailable' as const }
    if (target === 'studio') {
      const result = await api.styleRules.preview(input)
      return 'reason' in result ? result : { ...result, target, fileVersion: null, adopted: false }
    }
    const result = await api.interactions.adoptionPreview(input)
    return 'reason' in result ? result : { ...result, target }
  }

  /** Liest die Vorschau; ein Grund bleibt als Problem stehen, `keep` behält ein schon gezeigtes. */
  async function review(target: StyleRuleTarget, keep = false): Promise<void> {
    phase.value = 'loading'
    if (!keep) problem.value = undefined
    try {
      const result = await read(target)
      if ('reason' in result) {
        problem.value = result.reason
        preview.value = undefined
        phase.value = 'idle'
        return
      }
      const { adopted, ...shown } = result
      preview.value = { target: shown.target, path: shown.path, fileVersion: shown.fileVersion, diff: shown.diff }
      written.value = adopted ? false : undefined
      phase.value = adopted ? 'done' : 'review'
    } catch (error) {
      reportError('Designregeln: Vorschau', error)
      problem.value = 'unavailable'
      phase.value = 'idle'
    }
  }

  function cancel(): void {
    location.value = undefined
    preview.value = undefined
    problem.value = undefined
    phase.value = 'idle'
  }

  /** Schreibt nach „Übergeben“: ins Projekt gegen den Stand der Vorschau, ins Studio als neuer Prototyp. */
  async function write(shown: RulesPreview) {
    const input = targetOf()
    if (!input) return { reason: 'unavailable' as const }
    if (shown.target === 'project') return store.adopt(item(), shown.fileVersion)
    const result = await exchange.rulesToStudio(input.interactionId, input.version)
    if ('reason' in result) return result
    location.value = importPathOf(result.prototypeId, DESIGN_FILE)
    return { written: true }
  }

  async function confirm(): Promise<void> {
    const shown = preview.value
    if (!shown || phase.value !== 'review') return
    phase.value = 'writing'
    try {
      const result = await write(shown)
      if (!('reason' in result)) {
        written.value = result.written
        problem.value = undefined
        phase.value = 'done'
        return
      }
      if (result.reason !== 'conflict' || shown.target === 'studio') {
        problem.value = result.reason
        phase.value = 'review'
        return
      }
      problem.value = 'changed'
      await review(shown.target, true)
    } catch (error) {
      reportError('Designregeln: Übergabe', error)
      problem.value = 'unavailable'
      phase.value = 'review'
    }
  }

  return { phase, preview, problem, written, location, review, cancel, confirm }
}
