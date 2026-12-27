import { computed, onMounted, ref, shallowRef } from 'vue'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { GitPublishRequest, GitPublishStatus, GitPublishOutcome } from '../../../shared/sessions/native-git'
import type { NativeReason } from '../../../shared/sessions/native-values'
import { api } from '../app/api'
import { useNativeChatStore } from '../stores/native-chat'
import { useNativeReviews } from '../stores/native-reviews'
import { useMessages } from './use-i18n'

type Inputs = { snapshot: NativeSnapshot; disabled: boolean }
type Tab = GitPublishRequest['action']
const failures: Partial<Record<NativeReason, string>> = {
  'invalid-input': 'stale',
  'permission-required': 'denied',
  'wrong-run': 'behind',
  'signed-out': 'signedOut',
  busy: 'busy',
  unsupported: 'unsupported',
  missing: 'missing',
  unclear: 'unclear'
}
export function useNativeGit(props: Inputs, changed: () => void, toDraft: () => void) {
  const messages = useMessages()
  const t = computed(() => messages.value.nativeGit)
  const reviews = useNativeReviews()
  const chat = useNativeChatStore()
  const state = shallowRef<GitPublishStatus>()
  const selected = ref<Tab>('commit')
  const pending = shallowRef<GitPublishRequest>()
  const busy = ref(false)
  const blocked = computed(() => props.disabled || props.snapshot.phase === 'active')
  const error = ref<string>()
  const result = shallowRef<GitPublishOutcome>()
  const message = ref('')
  const title = ref('')
  const body = ref('')
  const locked = computed(() => busy.value || !!pending.value)
  const feedback = computed(() => (result.value?.action === 'feedback' ? result.value : undefined))
  function indicate(reason: NativeReason) {
    const code = failures[reason]
    return Object.entries(t.value.errors).find(([key]) => key === code)?.[1] ?? t.value.errors.failed
  }
  function suggest(value: GitPublishStatus) {
    const first = value.staged[0]
    message.value = first ? t.value.summary(first, value.staged.length).slice(0, 4096) : ''
    title.value = value.subject || value.branch
    body.value = ''
  }
  async function load(base: string | null, preserve = false) {
    const previous = state.value
    try {
      const reply = await api.native.gitStatus({ sessionId: props.snapshot.sessionId, base })
      if ('value' in reply) {
        const value = reply.value
        if (!preserve || previous?.head !== value.head) suggest(value)
        state.value = value
        return
      }
    } catch {
      /* Der Dialog bleibt für einen neuen Versuch offen. */
    }
    state.value = undefined
    error.value = t.value.errors.repository
  }
  async function refresh(base: string | null = null) {
    if (locked.value) return
    busy.value = true
    error.value = undefined
    result.value = undefined
    await load(base, base !== null)
    busy.value = false
  }
  function available() {
    const view = state.value
    if (!view || blocked.value || busy.value) return false
    if (selected.value === 'commit') return !!view.staged.length && !!message.value.trim()
    if (!view.repository || (selected.value === 'feedback' && !view.base)) return false
    return selected.value !== 'create' || !!(view.base && title.value.trim())
  }
  const enabled = computed(available)
  function prepare() {
    if (!enabled.value || !state.value || pending.value) return
    const { version, base } = state.value
    const data = { sessionId: props.snapshot.sessionId, base, version, confirmed: true } as const
    const action = selected.value
    if (action === 'commit') pending.value = { ...data, action, message: message.value.trim() }
    else if (action === 'create') pending.value = { ...data, action, title: title.value.trim(), body: body.value }
    else pending.value = { ...data, action }
    error.value = undefined
    result.value = undefined
    if (action === 'feedback') void confirm()
  }
  async function confirm() {
    const request = pending.value
    if (!request || blocked.value || busy.value) return
    busy.value = true
    try {
      const reply = await reviews.publish(request)
      if ('reason' in reply) {
        error.value = indicate(reply.reason)
        return
      }
      result.value = reply.value
      if (reply.value.action === 'commit') {
        changed()
        await load(request.base)
      }
    } catch {
      error.value = request.action === 'create' ? t.value.errors.unclear : t.value.errors.failed
    } finally {
      pending.value = undefined
      busy.value = false
    }
  }
  function select(tab: Tab) {
    if (locked.value) return
    selected.value = tab
    error.value = undefined
    result.value = undefined
  }
  function append(selection: number[]) {
    const value = feedback.value
    if (!value || blocked.value || props.snapshot.phase === 'ended') return
    const draft = chat.draftFor(props.snapshot.sessionId)
    const notes = value.items.filter((_, index) => selection.includes(index))
    if (!notes.length) return
    const intro = t.value.intro + ' #' + value.number
    const quoted = notes.map((item) => [item.heading, item.body].join('\n').replace(/^/gm, '> '))
    const text = [draft.text, intro, ...quoted].filter(Boolean).join('\n\n')
    if (text.length > 100000) {
      error.value = t.value.errors.length
      return
    }
    draft.text = text
    toDraft()
  }
  onMounted(() => void refresh())
  return {
    state,
    selected,
    pending,
    busy,
    blocked,
    error,
    result,
    feedback,
    message,
    title,
    body,
    locked,
    enabled,
    actions: { refresh, select, append, prepare, confirm }
  }
}
