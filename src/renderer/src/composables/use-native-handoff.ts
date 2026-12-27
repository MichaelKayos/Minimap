import { computed, onMounted, onScopeDispose, ref, shallowRef } from 'vue'
import { safeParse } from 'valibot'
import { isCallRefusal } from '../../../shared/cli-calls/types'
import type { NativeSnapshot } from '../../../shared/sessions/native-session'
import type { ProviderTarget } from '../../../shared/sessions/provider-target'
import {
  handoffDraft,
  terminalPrompt,
  type HandoffRequest,
  type Destination,
  type HandoffInfo
} from '../../../shared/sessions/native-handoff'
import type { Draft } from '../sessions/native-queue'
import type { NativeRow } from '../sessions/native-timeline'
import { currentLocale, useMessages } from './use-i18n'
import { api } from '../app/api'
import { useNativeHandoffStore } from '../stores/native-handoff'
import { providerName } from '../sessions/session-identity'
import { MAX_PROMPT } from '../../../shared/contract/values'
import {
  pinScope,
  restoreScope,
  scopeCandidates,
  scopeChanged,
  scopeText,
  type ScopeItem
} from '../sessions/native-handoff-scope'
import { withContext } from '../sessions/handoff-context'
import { useHandoffContext } from './use-handoff-context'

type Entry = HandoffRequest['files'][number]
export type HandoffProps = {
  snapshot: NativeSnapshot
  draft: Draft
  rows: NativeRow[]
  title: string
  cwd?: string | undefined
  disabled: boolean
  excerpt?: string | undefined
  /** Ein eben aus diesem Chat angelegter Stand, vorgewählt statt des Schreibziels (Ticket 59). */
  contextId?: string | undefined
}
type Folder = { key: string; path: string; busy: boolean }
export function useNativeHandoff(props: HandoffProps, close: () => void) {
  const { sessionId, sequence } = props.snapshot
  const messages = useMessages()
  const t = computed(() => messages.value.nativeHandoff)
  const store = useNativeHandoffStore()
  const info = shallowRef<HandoffInfo>()
  const preview = shallowRef<HandoffRequest>()
  const created = shallowRef<Destination>()
  const folders = shallowRef<Folder[]>([])
  const choices = shallowRef<ProviderTarget[]>([])
  const sourceFiles = shallowRef<Entry[]>([])
  const text = ref(props.excerpt ?? '')
  const files = ref<Entry[]>([])
  const choice = ref('')
  const folder = ref('')
  const failure = ref('')
  const busy = ref(false)
  // Gewählte Ergebnisse und Belege aus dem Verlauf (native-agent-sessions/52); die Vorschau hält ihre Fassung fest.
  const scope = ref<string[]>([])
  const pinned = shallowRef<ScopeItem[]>([])
  const words = computed(() => ({ blocks: messages.value.nativeChat.blocks, handoff: t.value }))
  const candidates = computed(() => scopeCandidates(props.rows, words.value, currentLocale()))
  const body = computed(() =>
    [text.value, scopeText(candidates.value, scope.value, words.value)].filter((part) => part.trim()).join('\n\n')
  )
  const changed = computed(() => !!preview.value && scopeChanged(pinned.value, candidates.value))
  let disposed = false
  onScopeDispose(() => {
    disposed = true
  })
  const key = (item: ProviderTarget) => item.kind + ':' + item.instanceId
  function label(item: ProviderTarget) {
    return (
      providerName(item.instanceId, messages.value.providerSettings) +
      ' · ' +
      (item.kind === 'native' ? t.value.newChat : t.value.terminal)
    )
  }
  const target = computed(() => choices.value.find((item) => key(item) === choice.value))
  const place = computed(() => folders.value.find((item) => item.key === folder.value))
  const terminal = computed(() => target.value?.kind === 'terminal')
  const content = computed(() => (terminal.value ? terminalPrompt(body.value, files.value) : body.value))
  const long = computed(() => content.value.length > (terminal.value ? 30000 : MAX_PROMPT))
  const stale = computed(() => props.snapshot.sequence !== sequence || sessionId !== props.snapshot.sessionId)
  const blocked = computed(() => props.disabled || props.snapshot.phase === 'active' || stale.value || changed.value)
  const context = useHandoffContext(sessionId, target, props.contextId)
  const ready = computed(
    () =>
      !blocked.value &&
      !busy.value &&
      !context.waiting.value &&
      !!target.value &&
      !!place.value &&
      !!body.value.trim() &&
      !long.value
  )
  function latest(kind: 'assistant' | 'user') {
    const row = props.rows.findLast((item) => item.kind === kind)
    return row?.kind === 'user' || row?.kind === 'assistant' ? row.text : undefined
  }
  function append(value?: string) {
    if (!value) return
    text.value = [text.value, value].filter(Boolean).join('\n\n')
  }
  const snippets = computed(() =>
    [
      { label: t.value.draft, text: props.draft.text },
      { label: t.value.ask, text: latest('user') },
      { label: t.value.latest, text: latest('assistant') }
    ].filter((item) => !!item.text)
  )
  /** Ohne Anhang beim Ziel: der Grundkontext sichtbar im Übergabetext. */
  function appendContext() {
    if (context.shown.value) text.value = withContext(text.value, context.shown.value.text)
  }
  function restore() {
    const pending = info.value?.pending
    if (!pending) return
    const data = pending.request
    const restored = restoreScope(candidates.value, data.text, words.value)
    text.value = restored.text
    scope.value = restored.keys
    files.value = [...data.files]
    choice.value = data.kind + ':' + data.providerId
    folder.value = folders.value.find((item) => item.path === data.folder.path)?.key ?? ''
    if (data.workContext) context.chosen.value = data.workContext.id
    failure.value = pending.unclear ? t.value.unclear : restored.changed ? t.value.scopeChanged : ''
  }
  async function load() {
    try {
      const [available, locations, relations] = await Promise.all([
        api.providers.targets(),
        api.native.folders(),
        api.native.transferInfo(sessionId)
      ])
      if (disposed) return
      if ('value' in relations) info.value = relations.value
      if (info.value?.pending?.unclear) failure.value = t.value.unclear
      if ('value' in locations) folders.value = locations.value
      choices.value = available
      folder.value = folders.value.find((item) => item.path === props.cwd)?.key ?? ''
      await context.load()
      const found = await api.native.files(sessionId)
      if ('value' in found) sourceFiles.value = found.value
    } catch {
      failure.value = t.value.unavailable
    }
  }
  onMounted(() => void load())
  async function prepare() {
    if (!ready.value || !place.value || !target.value) return
    const { instanceId, kind } = target.value
    const { key, path } = place.value
    busy.value = true
    failure.value = ''
    const shown = pinScope(candidates.value, scope.value)
    try {
      await context.refresh()
      const result = safeParse(handoffDraft, {
        id: crypto.randomUUID(),
        sessionId,
        sequence,
        kind,
        providerId: instanceId,
        folder: { key, path },
        text: body.value,
        files: [...files.value],
        name: (t.value.targetLabel + ' · ' + props.title).slice(0, 1000),
        ...(context.attachable.value && { workContext: context.attachable.value })
      })
      if (!result.success || 'reason' in (await store.remember(result.output))) {
        failure.value = t.value.failed
        return
      }
      const account = kind === 'native' ? await api.native.connection(instanceId) : undefined
      if (account && account.state !== 'ready') {
        failure.value = t.value.missing
        return
      }
      if (disposed || blocked.value) return
      pinned.value = shown
      preview.value = { ...result.output, ...(account ? { accountId: account.accountId } : {}), confirmed: true }
    } catch {
      failure.value = t.value.unavailable
    } finally {
      busy.value = false
    }
  }
  async function confirm() {
    if (!preview.value || blocked.value || busy.value || created.value) return
    busy.value = true
    const confirmed = preview.value.workContext
    try {
      // Nur die geprüfte Fassung: Hat sich der Stand seither geändert, wird neu geprüft.
      if (confirmed && !(await context.fresh(confirmed))) {
        failure.value = t.value.contextChanged
        preview.value = undefined
        return
      }
      const reply = await store.send(preview.value)
      if ('reason' in reply) {
        const { reason } = reply
        const word = isCallRefusal(reason) ? messages.value.failures.refusals[reason] : t.value.failed
        failure.value = reason === 'unclear' ? t.value.unclear : word
        preview.value = undefined
        return
      }
      created.value = reply.value
      if (confirmed && reply.value.kind === 'native' && !(await store.carry(reply.value.sessionId, confirmed))) {
        failure.value = t.value.contextFailed
        return
      }
      if (!disposed && (await store.open(reply.value))) close()
    } catch {
      failure.value = t.value.unclear
      preview.value = undefined
    } finally {
      busy.value = false
    }
  }
  return {
    info,
    preview,
    created,
    choices,
    folders,
    sourceFiles,
    text,
    files,
    choice,
    folder,
    target,
    place,
    terminal,
    content,
    long,
    stale,
    ready,
    blocked,
    busy,
    failure,
    key,
    label,
    prepare,
    confirm,
    snippets,
    append,
    appendContext,
    restore,
    context,
    scope,
    candidates,
    pinned,
    changed,
    words
  }
}
