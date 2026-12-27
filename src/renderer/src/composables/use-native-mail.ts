import { computed, ref, shallowRef, onScopeDispose, watch, nextTick } from 'vue'
import type { SessionId } from '../../../shared/brands'
import type { Session } from '../../../shared/session'
import type { MailCommand, MailTarget, MailState } from '../../../shared/sessions/native-mail'
import { isProjectStop } from '../../../shared/cli-calls/types'
import { api } from '../app/api'
import { useNativeChatStore } from '../stores/native-chat'
import { useMessages } from './use-i18n'
import type { Query } from '../sessions/native-references'
import { mailChange } from '../sessions/native-mail-change'

type Mode = 'actions' | 'targets' | 'new' | 'review' | 'grant' | 'reply'
export function useNativeMail(sessionId: SessionId, ready: () => boolean, focus: () => void) {
  const store = useNativeChatStore()
  const draft = store.draftFor(sessionId)
  const words = useMessages()
  const state = shallowRef<MailState>()
  const mode = ref<Mode>()
  const rows = shallowRef<Session[]>([])
  const loading = ref(false)
  const busy = ref(false)
  const error = ref('')
  const query = ref('')
  const replyTo = ref<SessionId>()
  const chosen = computed(() => draft.mail?.targets ?? [])
  const council = computed(() => !!draft.mail?.council || chosen.value.length > 1)
  const text = computed(() => {
    const quote = draft.quote.trim()
    return [quote && quote.replace(/^/gm, '> '), draft.text.trim()].filter(Boolean).join('\n\n')
  })
  const blocked = computed(() => !!(draft.plan || draft.planning || draft.review))
  let generation = 0
  let selection: Query | undefined
  let original = ''
  const t = computed(() => words.value.nativeMail)
  const row = (id: SessionId) => rows.value.find((item) => item.id === id)
  function unavailable(item?: Session) {
    return !item || item.status === 'ended' || !item.status || !!state.value?.unavailable.includes(item.id)
  }
  function name(target: MailTarget) {
    if (target.kind === 'new') return target.name
    const s = row(target.sessionId)
    return [s?.title, target.sessionId.slice(0, 8)].filter(Boolean).join(' · ')
  }
  const problem = computed(() => {
    if (draft.references.length || draft.attachments.length || draft.collisions.length) return t.value.restricted
    if (text.value.length > 4096) return t.value.long
    if (council.value && chosen.value.length < 2) return t.value.few
    if (chosen.value.some((x) => x.kind === 'session' && unavailable(row(x.sessionId)))) return t.value.invalid
    return ''
  })
  const valid = computed(
    () =>
      !!(state.value && chosen.value.length && text.value && !problem.value && !busy.value && !blocked.value && ready())
  )
  async function load(list = false) {
    const version = ++generation
    if (list) loading.value = true
    try {
      const [result, overview] = await Promise.all([
        api.native.mail(sessionId),
        list ? api.native.overview() : undefined
      ])
      if (version !== generation) return
      if (overview) rows.value = overview.sessions
      if (result && 'value' in result) state.value = result.value
      else if (mode.value) error.value = t.value.missing
    } catch {
      if (version === generation && mode.value) error.value = t.value.missing
    } finally {
      if (version === generation) loading.value = false
    }
  }
  watch(
    ready,
    (ok) => {
      if (ok) void load(!!draft.mail)
    },
    { immediate: true }
  )
  // Der Kern schickt den neuen Stand (architecture/135); die Liste der Sessions dazu liest nur ein offenes Feld neu.
  function adopt(next: MailState | undefined) {
    generation++
    if (next) state.value = next
  }
  const off = api.native.onMailChanged((change) => {
    const step = mailChange(change, { sessionId, ready: ready(), open: loading.value || !!mode.value })
    if (step.kind === 'reload') void load(true)
    else if (step.kind === 'adopt') adopt(step.state)
  })
  onScopeDispose(() => {
    generation++
    off()
  })
  function open(next: Mode, range?: Query) {
    error.value = ''
    if (next === 'targets') {
      selection = range
      original = draft.text
      query.value = range?.filter ?? ''
    }
    mode.value = next
    void load(true)
  }
  function close() {
    mode.value = undefined
    selection = undefined
    error.value = ''
    void nextTick(focus)
  }
  function setTargets(targets: MailTarget[], group = council.value) {
    draft.mail = targets.length || group ? { id: crypto.randomUUID(), targets, council: group } : undefined
  }
  function remove(index: number) {
    setTargets(chosen.value.filter((_, i) => i !== index))
  }
  function include(target: MailTarget) {
    if (chosen.value.length >= 10) return
    if (selection && original === draft.text)
      draft.text = original.slice(0, selection.from) + original.slice(selection.to)
    selection = undefined
    const group = council.value
    setTargets([...chosen.value, target], group)
    if (!group || target.kind === 'new') close()
  }
  function respond(id: SessionId) {
    replyTo.value = id
    open('reply')
  }
  function reasonMessage(reason: string) {
    const team = words.value.nativeTeam
    const labels: Record<string, string> = {
      busy: t.value.busy,
      'folder-busy': t.value.busy,
      offline: t.value.offline,
      'signed-out': t.value.offline,
      storage: t.value.storage,
      unsupported: t.value.unsupportedTarget,
      'rate-limited': t.value.quota
    }
    if (isProjectStop(reason)) return words.value.failures.refusals[reason]
    const label = labels[reason]
    if (label) return label
    if (['wrong-account', 'permission-required', 'expired', 'revoked'].includes(reason)) return team.credentials
    if (reason === 'missing') return t.value.missing
    if (reason === 'unclear') return t.value.unclear
    return team.error
  }
  async function act(command: MailCommand) {
    if (busy.value || !ready()) return false
    busy.value = true
    error.value = ''
    try {
      const result = await store.mailCommand(command)
      if ('reason' in result) {
        error.value = reasonMessage(result.reason)
        return false
      }
      generation++
      loading.value = false
      state.value = result.value
      return true
    } catch {
      error.value = t.value.unclear
      return false
    } finally {
      busy.value = false
    }
  }
  async function send() {
    if (!valid.value || !draft.mail) return
    const { id } = draft.mail
    const prompt = text.value
    const targets = chosen.value.map((x) => ({ ...x }))
    if (!(await act({ kind: 'send', sessionId, id, text: prompt, targets }))) return
    if (draft.mail?.id === id && text.value === prompt) {
      draft.text = ''
      draft.quote = ''
      draft.mail = undefined
    }
    close()
  }
  watch(
    () => [draft.text, draft.quote],
    () => {
      if (draft.mail) draft.mail.id = crypto.randomUUID()
    },
    { flush: 'sync' }
  )
  return {
    sessionId,
    state,
    mode,
    loading,
    rows,
    query,
    replyTo,
    error,
    busy,
    chosen,
    council,
    text,
    problem,
    blocked,
    valid,
    row,
    name,
    unavailable,
    open,
    close,
    include,
    remove,
    setTargets,
    respond,
    act,
    send,
    reasonMessage
  }
}
export type NativeMail = ReturnType<typeof useNativeMail>
