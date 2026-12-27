/**
 * Ein neuer Worktree für einen nativen Chat: anlegen, vorbereiten, die Befehle der Vorbereitung bestätigen lassen und
 * abbrechen. Aus `NativeNewWorktree.vue`; „In neuem Chat fortsetzen“ (remote-control/07) geht denselben Weg.
 */
import { onBeforeUnmount, ref, shallowRef, type Ref } from 'vue'
import type { WorktreeForm, WorktreeRequest } from '../../../shared/new-session'
import { setupOriginLine } from '../sessions/setup-origins'
import { prepareFailureText } from '../sessions/worktree-preparation'
import { useNativeStartStore } from '../stores/native-start'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useMessages } from './use-i18n'

interface ChatWorktreeSource {
  /** Name, Branch und Ort, wie die Vorschau sie zeigt; nur dieser Ordner gilt. */
  names: () => WorktreeForm['names']
  request: () => WorktreeRequest | undefined
  provider: () => string
}

/** `use` bekommt den Pfad, sobald der Worktree angelegt und vorbereitet ist. */
export function useChatWorktree(source: ChatWorktreeSource, pending: Ref<boolean>, use: (path: string) => void) {
  const messages = useMessages()
  const words = () => messages.value.sessionDialogs.newSession.chatWorktree
  const store = useNativeStartStore()
  const error = ref('')
  const path = ref('')
  const preparedBranch = ref('')
  const incomplete = ref('')
  const approved = shallowRef<string[]>()
  const origins = ref('')
  const warning = ref('')
  const stopped = ref(false)
  let current: { id: number; retry: boolean } | undefined
  let alive = true

  function stop() {
    const attempt = current
    if (!attempt) return
    stopped.value = true
    void store.cancelSetup(attempt.id, attempt.retry).catch(() => {
      error.value = words().failure
    })
  }
  onBeforeUnmount(() => {
    alive = false
    stop()
  })

  function ready(provider: string) {
    if (!alive || warning.value || stopped.value || provider !== source.provider() || !path.value) return
    use(path.value)
  }
  async function create(requestId: number) {
    const names = source.names()
    const request = source.request()
    if (!names || request?.kind !== 'new') return
    const expected = { branch: names.branch, path: names.path }
    const { short, base, ticket, feature } = request
    const providerId = source.provider()
    if (ticket && !(await useWorkflowStateStore().beginAssignment(ticket))) {
      error.value = messages.value.workflow.board.assignmentFailed
      return
    }
    if (!alive || stopped.value) return
    const result = await store.provision({
      providerId,
      requestId,
      worktree: { kind: 'new', short, base, ticket, feature, expected }
    })
    acceptProvision(result, providerId, expected)
  }

  /** Nur der angeforderte Ordner darf bei der Vorbereitung oder beim Start weitergelten. */
  function acceptProvision(
    result: Awaited<ReturnType<typeof store.provision>>,
    providerId: string,
    { branch, path: folder }: { branch: string; path: string }
  ) {
    const returned = result.ok ? result.path : result.worktree
    if (returned !== undefined && returned !== folder) {
      incomplete.value = folder
      error.value = words().failure
      return
    }
    preparedBranch.value = branch
    if (result.ok) {
      path.value = result.path
      if (result.missingTicket) warning.value = words().missing + ' ' + result.missingTicket
      ready(providerId)
      return
    }
    path.value = result.worktree ?? ''
    incomplete.value = result.incomplete ?? ''
    approved.value = result.setup
    origins.value = setupOriginLine(result.setupOrigins)
    if (!result.setup) error.value = [result.failure.message, result.gitMessage].filter(Boolean).join(' · ')
  }
  async function retry(requestId: number) {
    const providerId = source.provider()
    const chat = { providerId, branch: preparedBranch.value }
    const result = await store.retrySetup(path.value, requestId, chat, approved.value)
    approved.value = undefined
    if (result.ok || result.reason === 'prepared') ready(providerId)
    else if (result.reason === 'approval') {
      approved.value = result.commands
      origins.value = setupOriginLine(result.origins)
    } else error.value = prepareFailureText(result)
  }
  /** Legt an oder versucht die Vorbereitung erneut; ein zweiter Aufruf währenddessen tut nichts. */
  async function prepare() {
    if (current) return
    const id = -Date.now()
    current = { id, retry: !!path.value }
    pending.value = true
    stopped.value = false
    error.value = ''
    try {
      if (current.retry) await retry(id)
      else await create(id)
    } catch {
      // Nach einer unterbrochenen Antwort ist unklar, ob Git den Ordner bereits angelegt hat.
      if (!current.retry) incomplete.value = source.names()?.path ?? ''
      error.value = words().failure
    } finally {
      current = undefined
      pending.value = false
    }
  }
  return { path, preparedBranch, incomplete, approved, source: origins, warning, error, stopped, stop, prepare }
}
