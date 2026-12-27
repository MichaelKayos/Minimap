import { createApp, h, ref, watch, computed, onScopeDispose, nextTick } from 'vue'
import { createPinia } from 'pinia'
import NativeComposer from '@render/components/sessions/NativeComposer.vue'
import NativeTranscript from '@render/components/sessions/NativeTranscript.vue'
import NativePromptRestore from '@render/components/sessions/NativePromptRestore.vue'
import NativeContext from '@render/components/sessions/NativeContext.vue'
import NativeFind from '@render/components/sessions/NativeFind.vue'
import { draftFor, queueActions } from './simulation'
import { capture, consume, canPrepare, queueReady } from '@render/sessions/native-queue'

// Browser-Grenze der Probe. Die Sitzungsdaten gehören dem Clickdummy, die Anzeige gehört der App.
const pinia = createPinia()
const capabilities = {
  profiles: ['read-only', 'approval', 'workspace'],
  features: Object.fromEntries(
    [
      'stream',
      'sandbox',
      'command-approval',
      'workspace-write',
      'file-approval',
      'steer',
      'skills',
      'references',
      'attachments',
      'images'
    ].map((k) => [k, 'confirmed'])
  ),
  models: ['Sonnet 4.6', 'Opus 4.6', 'GPT-5.4', 'Textmodell · Demo'].map((id, i) => ({
    id,
    images: i !== 3,
    efforts: ['low', 'medium', 'high'],
    defaultEffort: 'medium'
  }))
}
const apps = new Map()
let serial = 0
function dispose() {
  for (const [el, app] of apps)
    if (!el.isConnected) {
      app.unmount()
      apps.delete(el)
    }
}
new MutationObserver(dispose).observe(document.body, { childList: true, subtree: true })
function mount(el, component, actions) {
  const app = createApp(component)
  app.config.idPrefix = 'studio' + ++serial
  app.use(pinia)
  if (actions) app.provide(queueActions, actions)
  const vm = app.mount(el)
  apps.set(el, app)
  return vm
}
const cwd = '/Beispielprojekt'
export function attach({
  field,
  log,
  session,
  text,
  rows,
  provider,
  submit,
  change,
  active,
  stop,
  steer,
  fork,
  placeholder,
  fieldId,
  maxLength
}) {
  dispose()
  const draft = draftFor(session)
  draft.text = text
  // Antworten tragen Text und Zustand selbst (native-agent-sessions/57); die letzte läuft, solange der Auftrag aktiv ist.
  const shown = rows.map((row, index) =>
    row.kind === 'assistant' ? { ...row, state: active && index === rows.length - 1 ? 'streaming' : 'done' } : row
  )
  const focused = () => field.querySelector('.editor textarea')?.focus({ preventScroll: true })
  const restore = ref()
  const context = ref()
  const used = Math.ceil(rows.reduce((n, r) => n + r.text.length, 0) / 4)
  const snapshot = computed(() => {
    const config = active?.options || draft.options
    return {
      sessionId: session,
      phase: active ? 'active' : 'free',
      providerId: config.model.startsWith('GPT') ? 'codex' : 'claude',
      pending: [],
      config: { ...config, cwd },
      runId: active?.runId,
      contextUsage: { used, limit: 200000 }
    }
  })
  function send() {
    if (active || !canPrepare(draft, capabilities) || draft.text.length > maxLength) return
    const message = { ...capture(draft, draft.options), planning: !!draft.planning, review: !!draft.review }
    if (submit(message) === false) return
    consume(draft, message)
    delete draft.review
  }
  const actions = {
    unsaved: () => false,
    conflict: () => false,
    available: () => true,
    steer: async () => {
      if (!steer) return false
      const text = draft.text
      draft.text = ''
      steer(text)
      return true
    },
    send: () => {
      const item = draft.queue.items[0]
      if (item && !active && queueReady(item, draft.options)) {
        draft.queue.items.shift()
        submit(item, true)
      }
    }
  }
  mount(
    field,
    {
      setup() {
        watch(
          () => draft.text,
          (value) => {
            if (field.isConnected) change(value)
          },
          { flush: 'sync' }
        )
        const ready = computed(() => !active && canPrepare(draft, capabilities) && draft.text.length <= maxLength)
        return () => [
          h(NativePromptRestore, {
            draft,
            ref: restore,
            onRestoreText: (value) => (draft.text = value),
            onFocus: focused
          }),
          h(NativeComposer, {
            sessionId: session,
            cwd,
            activePane: true,
            snapshot: snapshot.value,
            capabilities,
            canSend: ready.value,
            busy: false,
            onSubmit: send,
            onInterrupt: stop,
            onContext: (el) => context.value.show(el)
          }),
          h(NativeContext, { ref: context, draft, cwd, snapshot: snapshot.value, capabilities })
        ]
      }
    },
    actions
  )
  const input = field.querySelector('.editor textarea')
  input.id = fieldId
  input.maxLength = maxLength
  input.name = 'body'
  if (placeholder && !draft.planning) input.placeholder = placeholder
  if (log) {
    mount(log, {
      setup() {
        const searching = ref(false)
        const scroll = log.closest('.profileScroll,.dialogScroll,.messageReading,#prompt .nativeHistory,.lab') || log
        const history = scroll.matches('.lab') ? scroll.closest('main') : scroll
        const find = () => {
          searching.value = true
          nextTick(() => log.querySelector('.find input')?.focus())
        }
        const shortcut = (e) => {
          if (!rows.length || !log.getClientRects().length || document.querySelector('dialog[open]')) return
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
            e.preventDefault()
            find()
          }
        }
        document.addEventListener('keydown', shortcut)
        onScopeDispose(() => document.removeEventListener('keydown', shortcut))
        return () => [
          rows.length
            ? h('div', { class: 'nativeSearch' }, [
                !searching.value
                  ? h('button', { class: 'button quiet', type: 'button', onClick: find }, 'Verlauf durchsuchen')
                  : null,
                searching.value
                  ? h(NativeFind, {
                      history,
                      rows: shown,
                      count: rows.length,
                      onClose: () => {
                        searching.value = false
                        focused()
                      }
                    })
                  : null
              ])
            : null,
          h(NativeTranscript, {
            rows: shown,
            cwd,
            provider,
            ready: !active,
            onQuote: (text) => {
              draft.quote = text
              focused()
            },
            onRestore: (value, retry, source) => restore.value.restore(value, retry, source),
            onFork: (id) => fork?.(id)
          })
        ]
      }
    })
  }
}
export function move(from, to) {
  const source = draftFor(from)
  const target = draftFor(to)
  target.options = { ...source.options }
  target.planning = source.planning
}
export function quote(session, text) {
  draftFor(session).quote = text
}
export function hasQuote(session) {
  return !!draftFor(session).quote
}
export function continued(session, run) {
  const queue = draftFor(session).queue
  if (queue.items[0]?.options.profile === 'read-only') queue.waiting = run.runId
}
export function takeNext(session, run, stopped) {
  const draft = draftFor(session),
    queue = draft.queue
  const auto = !stopped && queue.waiting === run.runId
  queue.waiting = null
  if (auto && queue.items.length && queueReady(queue.items[0], draft.options, true)) return queue.items.shift()
}
export function review(session, text) {
  const draft = draftFor(session)
  if (draft.text || draft.attachments.length || draft.references.length || draft.quote || draft.queue.items.length)
    return false
  draft.text = text
  draft.review = { state: 'ready', path: 'Scan bestätigen · A2' }
  return true
}
