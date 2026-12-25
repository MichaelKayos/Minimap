/**
 * Vorlagen verwalten (whiteboard-vorlagen/01, Entscheidungen 1 bis 3 und 8): ein Board als Vorlage
 * sichern (ein offener Entwurf wird vorher geschrieben, danach zeigt die Vorschau, welche Bezüge neutral werden), eine Vorlage umbenennen oder nach Bestätigung entfernen. Jede Anfrage trifft nur den
 * gewählten Bereich; danach lädt die Bibliothek neu. Ein Grund aus dem Hauptprozess steht im Dialog,
 * der Dialog bleibt dann offen. Abbruch schickt nichts.
 *
 * Wer die Dialoge zeigt, ruft `useWhiteboardTemplates` selbst auf und bekommt eigenen Zustand.
 */
import { computed, ref, shallowRef } from 'vue'
import type { WhiteboardGroupResult } from '../../../shared/contract/whiteboard-library'
import { fileProblemText, fileReasonText } from '../../../shared/file-problem'
import { api } from '../app/api'
import { useDialogsStore } from '../stores/dialogs'
import { useWhiteboardLibraryStore } from '../stores/whiteboard-library'
import { useWhiteboardScopeStore } from '../stores/whiteboard-scope'
import { useWhiteboardTemplatesStore } from '../stores/whiteboard-templates'
import { useWhiteboardWrites } from '../stores/whiteboard-writes'
import { useMessages } from './use-i18n'
import { useWhiteboardSettled } from './use-whiteboard-settled'
import type { TransferPreview } from './use-whiteboard-transfer'

interface Named {
  id: string
  name: string
}

/** Was gerade offen ist: ein Board sichern oder eine Vorlage umbenennen. */
export type TemplateRequest =
  | { kind: 'save'; board: { path: string; name: string } }
  | { kind: 'rename'; template: Named }

/** Die Antwort des Hauptprozesses, oder warum gar nicht erst gefragt wurde. */
type Sent = WhiteboardGroupResult | 'unsaved'

export function useWhiteboardTemplates() {
  const t = useMessages()
  const scope = useWhiteboardScopeStore()
  const library = useWhiteboardLibraryStore()
  const view = useWhiteboardTemplatesStore()
  const dialogs = useDialogsStore()
  const writes = useWhiteboardWrites()
  const settled = useWhiteboardSettled()

  const request = shallowRef<TemplateRequest>()
  /** Die Vorlage, wie Sichern sie anlegte. */
  const preview = shallowRef<TransferPreview>()
  const checking = ref(false)
  const busy = ref(false)
  const error = ref('')

  /** Die Vorlagen des gewählten Bereichs, so weit geladen; den Rest prüft der Hauptprozess. */
  const templates = computed(() => (library.library?.scope === scope.scope ? library.library.templates : []))

  function textOf(result: Exclude<WhiteboardGroupResult, { ok: true }>): string {
    const words = t.value.whiteboardTemplates.problem
    if ('refused' in result) return words[result.refused]
    return result.reason === 'exists' ? words.taken : fileProblemText(result, t.value.failures.file)
  }

  /** Sichert den geschriebenen Stand des Boards; `unsaved`, wenn sein offener Entwurf sich nicht schreiben lässt. */
  async function save(path: string, name: string): Promise<Sent> {
    const source = { scope: scope.scope, path }
    return (await settled(source)) ? writes.saveTemplate({ ...source, name }) : 'unsaved'
  }

  async function send(call: () => Promise<Sent>, done: () => void): Promise<void> {
    busy.value = true
    error.value = ''
    let result: Sent
    try {
      result = await call()
    } catch {
      result = { reason: 'failed', entry: '' }
    }
    busy.value = false
    if (result === 'unsaved' || !('ok' in result)) {
      error.value = result === 'unsaved' ? t.value.whiteboardTransfer.problem.unsaved : textOf(result)
      return
    }
    request.value = undefined
    await library.load(scope.scope)
    done()
  }

  function ask(next: TemplateRequest): void {
    error.value = ''
    preview.value = undefined
    checking.value = false
    request.value = next
  }

  /** Schreibt den Entwurf und holt die Vorschau; ohne sie bleibt Sichern gesperrt, und der Grund steht da. */
  async function check(open: TemplateRequest, path: string): Promise<void> {
    checking.value = true
    const source = { scope: scope.scope, path }
    const result = (await settled(source))
      ? await api.whiteboardLibrary.previewTemplate(source).catch(() => ({ reason: 'failed' as const }))
      : undefined
    if (request.value !== open) return
    checking.value = false
    if (result === undefined) error.value = t.value.whiteboardTransfer.problem.unsaved
    else if ('reason' in result) error.value = fileReasonText(result.reason, t.value.failures.file)
    else preview.value = { text: result.text, hash: result.hash, replaced: result.replaced }
  }

  function askSave(board: { path: string; name: string }): void {
    const open: TemplateRequest = { kind: 'save', board }
    ask(open)
    void check(open, board.path)
  }

  /** Sichert oder benennt um, je nach offenem Dialog. */
  async function submit(name: string): Promise<void> {
    const open = request.value
    if (!open || busy.value) return
    const where = { scope: scope.scope }
    if (open.kind === 'save') {
      if (!preview.value) return
      // Nach dem Sichern zeigt die Übersicht die Vorlagen, wie im Clickdummy.
      return send(() => save(open.board.path, name), view.show)
    }
    return send(
      () => writes.renameTemplate({ ...where, id: open.template.id, name }),
      () => {}
    )
  }

  /** Entfernt nach Rückfrage; Abbrechen schickt nichts. Ein Grund steht danach in `error`. */
  async function remove(template: Named): Promise<void> {
    if (busy.value) return
    const words = t.value.whiteboardTemplates
    const confirmed = await dialogs.confirm({
      title: words.removeTitle(template.name),
      action: words.remove,
      destructive: true,
      name: 'template-remove'
    })
    if (confirmed)
      await send(
        () => writes.removeTemplate({ scope: scope.scope, id: template.id }),
        () => {}
      )
  }

  function cancel(): void {
    if (busy.value) return
    request.value = undefined
    error.value = ''
  }

  return {
    request,
    preview,
    checking,
    busy,
    error,
    templates,
    askSave,
    askRename: (template: Named) => ask({ kind: 'rename', template }),
    remove,
    submit,
    cancel
  }
}
