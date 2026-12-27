/**
 * Die Veröffentlichungsprüfung vor dem Controller (agent-driven-interactions/12; Q30, Q62–Q64;
 * architektur.md Schritt 2 „Erst nach bestandener Prüfung wechselt der veröffentlichte Zeiger
 * atomar“). Eine Custom-Seite aus create_interaction oder update_interaction wird erst als
 * Entwurf eingefroren (`PackageDrafts.stage`), genau diese Bytes geprüft (Pfade, Verweise,
 * Antwortweg, Fachdaten, Prüflauf) und nur ohne sperrenden Befund an den Controller gegeben.
 * Danach bindet der Entwurf an die neue Fassung, und der Gast lädt den geprüften Stand.
 * Grenze: Misslingt das Binden (Absturz zwischen Wechsel und Binden, eine gesperrte Datei unter
 * Windows), friert das erste Öffnen wie vor Ticket 12 aus dem Arbeitsordner ein; CSP, Anfragefilter
 * und Proxy des Gastes gelten dann weiter, die Prüfung dieses Stands aber nicht.
 * - Eine Wiederholung über `requestKey` geht ungeprüft durch; der Controller gibt den bestehenden Stand.
 *
 * - Gesperrt: `check_failed` mit dem Bericht; das Buch bleibt, wie es war, die bisherige Fassung
 *   bleibt bedienbar. Bestanden: das Ergebnis des Controllers mit dem Bericht unter `check`,
 *   Gestaltungshinweise darin gehen an den Agenten (Q64).
 * - Während eine neue Fassung einer bestehenden Seite geprüft wird, steht ihr Fortschritt unter
 *   `progressOf` (`checking`, nach einer Sperre `blocked` bis zum nächsten Versuch).
 * - Eine Anlage mit `waitMs` wartet erst nach dem Binden (wie wait_for_response ab 0); sonst
 *   käme die Antwort womöglich auf einen noch nicht gebundenen Stand.
 * - Alles, was keine Custom-Seite ist oder schon am Inhalt scheitert, geht unverändert an den
 *   Controller, der es wie bisher prüft.
 */
import * as v from 'valibot'
import { pageSourceOf, readCustomPage, type CustomPage } from '../../shared/interactions/custom-page'
import type { NextVersion } from '../../shared/interactions/frame'
import { interactionIdSchema, type InteractionId } from '../../shared/interactions/ids'
import { repeatsInBook, type InteractionBook } from '../../shared/interactions/book'
import { readContent } from '../../shared/interactions/interaction'
import { checkContentModel } from '../../shared/interactions/model-check'
import { checkAnswerPath, checkResources, TRIAL_WIDTHS } from '../../shared/interactions/package-resources'
import {
  blocksPublication,
  publicationReport,
  type CheckOutcome,
  type FindingInput,
  type PublicationReport
} from '../../shared/interactions/publication-report'
import { trialFindings } from '../../shared/interactions/publication-trial'
import type { InteractionRequest } from '../../shared/interactions/mcp'
import { refuse } from '../../shared/interactions/reasons'
import type { InteractionAnswer, InteractionCaller, InteractionController } from '../ports/interaction-controller'
import type { PackageDraft, PackageDrafts, PackageReason } from '../ports/interaction-packages'
import type { PackageTrial } from '../ports/package-trial'

interface PublicationParts {
  controller: InteractionController
  drafts: PackageDrafts
  /** Der Prüflauf im isolierten Gast; ohne steht `render` als ausgelassen im Bericht. */
  trial?: PackageTrial
  /**
   * Ob der Aufruf eine Wiederholung über `requestKey` ist; sie geht ungeprüft zum Controller, der den
   * bestehenden Stand zurückgibt, auch wenn das Paket inzwischen anders aussieht.
   */
  repeats?: (caller: InteractionCaller, request: Publishing) => boolean
}

type Publishing = Extract<InteractionRequest, { tool: 'create_interaction' | 'update_interaction' }>

const publishedSchema = v.object({ interactionId: interactionIdSchema, version: v.number() })

/** Die Custom-Seite einer Anlage oder neuen Fassung; alles andere prüft der Controller selbst. */
function pageOf(request: Publishing): CustomPage | undefined {
  const read = readContent(request.input.content)
  const page = 'content' in read ? readCustomPage(read.content) : undefined
  return page && !('reason' in page) ? page : undefined
}

/** Wiederholungen über das Buch des Controllers; `interactionsOf` lädt die gespeicherten Schlüssel der Umgebung. */
export const repeatsInController =
  (controller: { book(): InteractionBook; interactionsOf(environmentId: string): unknown }) =>
  (caller: InteractionCaller, request: Publishing): boolean => {
    controller.interactionsOf(caller.environmentId)
    return repeatsInBook(controller.book(), caller, request.tool, request.input)
  }

/** Ein Entwurf, der nicht entstand, als Befund der Pfadprüfung; `failed` ist kein Befund. */
function stageFinding(reason: PackageReason, page: CustomPage): FindingInput | undefined {
  const target = page.package === undefined ? {} : { target: page.package }
  if (reason === 'outside') return { kind: 'path_escape', ...target }
  if (reason === 'missing') return { kind: 'missing_package', ...target }
  return reason === 'too-large' ? { kind: 'too_large' } : undefined
}

/** Ausgelassene Dateien: Verweise sperren als Sicherheitsfehler, zu große als Funktionsfehler, fremde Namen sind Hinweise. */
const skippedFindings = (draft: PackageDraft): FindingInput[] =>
  draft.skipped.map(({ path, cause }) => ({
    kind: cause === 'link' ? 'linked_file' : cause === 'name' ? 'unserved_file' : 'too_large',
    file: path
  }))

const failedBefore = { skipped: 'prerequisite_failed' } as const

const blocked = (check: PublicationReport) => ({ ...refuse('check_failed', '/content'), check })

export function createPublication(parts: PublicationParts) {
  const { controller, drafts, trial } = parts
  const progress = new Map<InteractionId, NextVersion>()
  const listeners = new Set<(id: InteractionId) => void>()
  const setProgress = (id: InteractionId | undefined, step: NextVersion | undefined) => {
    if (!id || progress.get(id) === step) return
    if (step) progress.set(id, step)
    else progress.delete(id)
    for (const listener of [...listeners]) listener(id)
  }

  async function render(draft: PackageDraft, page: CustomPage, signal: AbortSignal): Promise<CheckOutcome> {
    if (!trial) return { skipped: 'unavailable' }
    const ran = await trial.run({ root: draft.root, entry: page.entry, widths: TRIAL_WIDTHS, signal })
    if ('reason' in ran) return { skipped: 'unavailable' }
    // Wählt der Rahmen die Option (Ticket 20), zählt ein fehlendes `minimap.select` auch im Prüflauf nicht.
    const findings = trialFindings(ran)
    return page.answer === 'frame' ? findings.filter(({ kind }) => kind !== 'no_answer_path') : findings
  }

  /** Der Bericht über genau die Bytes des Entwurfs; der Prüflauf nur, wenn statisch nichts sperrt. */
  async function check(draft: PackageDraft, page: CustomPage, signal: AbortSignal): Promise<PublicationReport> {
    const paths = skippedFindings(draft)
    const resources = checkResources(draft.files, page.entry)
    // Wählt der Rahmen die Option (Ticket 20), braucht die Seite keinen Antwortweg; alles andere wird geprüft.
    const answer =
      page.answer === 'frame' ? ({ skipped: 'not_applicable' } as const) : checkAnswerPath(draft.files, page.entry)
    const model = checkContentModel(page)
    const before = publicationReport({ paths, resources, answer, model, render: { skipped: 'unavailable' } })
    if (blocksPublication(before)) return publicationReport({ paths, resources, answer, model, render: failedBefore })
    return publicationReport({ paths, resources, answer, model, render: await render(draft, page, signal) })
  }

  /** Ohne Entwurf: der Bericht mit dem Grund unter `paths`, alles andere ausgelassen. */
  const unstaged = (finding: FindingInput): PublicationReport =>
    publicationReport({
      paths: [finding],
      resources: failedBefore,
      answer: failedBefore,
      model: failedBefore,
      render: failedBefore
    })

  /** Die bestehende Seite einer neuen Fassung, wenn sie dem Aufrufer gehört; sonst prüft der Controller allein. */
  async function ownedTarget(caller: InteractionCaller, request: Publishing, signal: AbortSignal) {
    if (request.tool !== 'update_interaction') return { owned: true, id: undefined }
    const { interactionId } = request.input
    const state = await controller.call(caller, { tool: 'get_state', input: { interactionId } }, signal)
    return { owned: !('reason' in state), id: interactionId }
  }

  async function publish(caller: InteractionCaller, request: Publishing, page: CustomPage, signal: AbortSignal) {
    const target = await ownedTarget(caller, request, signal)
    if (!target.owned) return controller.call(caller, request, signal)
    setProgress(target.id, 'checking')
    const workdir = caller.workdir ?? caller.environmentId
    const draft = await drafts.stage({ workdir, entry: page.entry, ...pageSourceOf(page) })
    if ('reason' in draft) {
      const finding = stageFinding(draft.reason, page)
      setProgress(target.id, finding ? 'blocked' : undefined)
      return finding ? blocked(unstaged(finding)) : refuse('unavailable')
    }
    const report = await check(draft, page, signal)
    if (blocksPublication(report)) {
      await drafts.discard(draft.id)
      setProgress(target.id, 'blocked')
      return blocked(report)
    }
    return switchTo(caller, request, draft, report, signal).finally(() => {
      if (target.id && progress.get(target.id) === 'checking') setProgress(target.id, undefined)
    })
  }

  /** Gibt die geprüfte Fassung an den Controller und bindet danach den Entwurf an sie. */
  async function switchTo(
    caller: InteractionCaller,
    request: Publishing,
    draft: PackageDraft,
    report: PublicationReport,
    signal: AbortSignal
  ): Promise<InteractionAnswer> {
    const waitMs = request.tool === 'create_interaction' ? (request.input.waitMs ?? 0) : 0
    const forwarded: Publishing =
      request.tool === 'create_interaction' ? { ...request, input: { ...request.input, waitMs: 0 } } : request
    const answer = await controller.call(caller, forwarded, signal)
    const published = 'reason' in answer ? undefined : v.safeParse(publishedSchema, answer.value)
    if (!published?.success) {
      await drafts.discard(draft.id)
      return answer
    }
    const { interactionId, version } = published.output
    // Scheitert das Binden, bleibt die Fassung veröffentlicht; ihr Gast friert dann beim ersten Öffnen ein (wie vor 12).
    await drafts.bind(draft.id, { interactionId, version })
    const result =
      waitMs > 0
        ? await controller.call(
            caller,
            { tool: 'wait_for_response', input: { interactionId, afterSequence: 0, waitMs } },
            signal
          )
        : answer
    return 'reason' in result ? result : { value: { ...result.value, check: report } }
  }

  const call: InteractionController['call'] = (caller, request, signal) => {
    if (request.tool !== 'create_interaction' && request.tool !== 'update_interaction')
      return controller.call(caller, request, signal)
    const page = pageOf(request)
    if (!page || parts.repeats?.(caller, request)) return controller.call(caller, request, signal)
    return publish(caller, request, page, signal)
  }

  return {
    call,
    /** Der Fortschritt einer neuen Fassung dieser Seite; ohne laufende oder gesperrte Prüfung `undefined`. */
    progressOf: (id: InteractionId): NextVersion | undefined => progress.get(id),
    /** Meldet jede Änderung des Fortschritts mit der Seite. */
    onChange(listener: (id: InteractionId) => void): () => void {
      listeners.add(listener)
      return () => listeners.delete(listener)
    }
  }
}

export type Publication = ReturnType<typeof createPublication>
