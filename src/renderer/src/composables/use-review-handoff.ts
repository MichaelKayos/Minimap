import { computed, ref, watch } from 'vue'
import type { SessionId } from '../../../shared/brands'
import { handoffLocked, handoffTarget, handoffWords, promptUnsafe, type HandoffStatus } from '../preview/review-handoff'
import type { ReviewPromptSnapshot } from '../preview/review-prompt'
import type { PromptInsertion } from '../stores/entry-menu'
import type { useEditingStore } from '../stores/editing'
import type { useMarkdownHandoffStore } from '../stores/markdown-handoff'
import { useMessages } from './use-i18n'

type Editing = ReturnType<typeof useEditingStore>

/** Was die Weitergabe prüft, schreibt und startet; die Komponente reicht Stores, API und `close` herein. */
export interface HandoffServices {
  currentReviews: Editing['currentReviews']
  history: Editing['history']
  writeText: (text: string) => Promise<{ ok: boolean } | undefined>
  stage: ReturnType<typeof useMarkdownHandoffStore>['stage']
  startHandoff: (prompt: string, started: () => void) => boolean
  insertPrompt: (id: SessionId, prompt: string) => PromptInsertion
  notice: (text: string) => void
  close: () => void
}

interface HandoffInputs {
  snapshot: () => ReviewPromptSnapshot
  prompt: () => string
  stale: () => boolean
  nativeTargets: () => readonly { id: SessionId }[]
  sessionTargets: () => readonly { id: SessionId }[]
}

/** Auch Änderungen außerhalb dieses Fensters vor jeder Weitergabe berücksichtigen. */
function references(snapshot: ReviewPromptSnapshot) {
  return snapshot.items.map(({ note, version }) => ({ id: note.id, version }))
}

/**
 * Weitergabe der Review-Fragen an eine Session (infrastructure/24): kopieren, in eine neue oder
 * laufende Terminal-Session einfügen oder als Entwurf in einer nativen Session ablegen. Vor
 * jedem Schritt prüft sie, ob die Notizen noch gelten (`outdated`). Ein Prüfpunkt im Verlauf
 * der Datei merkt sich, welche Notizen weitergegeben sind: bei einer neuen Session nach ihrem
 * Start, beim Einfügen erst nach „Merken“ (`inserted`). Ohne Notizen gibt es keinen Prüfpunkt
 * (`pasted`). Wechselt Ziel, Prompt oder Stand während einer Antwort, zählt sie nicht.
 */
export function useReviewHandoff(inputs: HandoffInputs, services: HandoffServices) {
  const messages = useMessages()
  const labels = computed(() => messages.value.reviewHandoff)
  const target = ref('')
  const status = ref<HandoffStatus>()
  const busy = ref(false)
  let active = true
  let confirm: (() => Promise<void>) | undefined

  const chosen = computed(() => handoffTarget(target.value, inputs.nativeTargets(), inputs.sessionTargets()))
  const locked = computed(() => handoffLocked(busy.value, status.value))
  const unsafe = computed(() => promptUnsafe(inputs.prompt()))
  const available = computed(() => chosen.value.available)
  const ready = computed(() => !locked.value && !inputs.stale() && !unsafe.value && available.value)
  const words = computed(() => handoffWords(chosen.value.kind, labels.value))
  const hint = computed(() => words.value.hint)
  const action = computed(() => words.value.action)
  watch([target, inputs.prompt], () => {
    if (!locked.value) status.value = undefined
  })

  /** Ob Stand und Prompt noch die von `snapshot` und `prompt` sind. */
  const unchanged = (snapshot: ReviewPromptSnapshot, prompt: string) =>
    active && !inputs.stale() && inputs.snapshot() === snapshot && inputs.prompt() === prompt

  async function current(snapshot: ReviewPromptSnapshot, prompt: string): Promise<boolean> {
    const valid = await services.currentReviews(snapshot.path, references(snapshot))
    if (!unchanged(snapshot, prompt)) return false
    if (!valid) status.value = 'outdated'
    return valid
  }

  async function copy(): Promise<void> {
    if (locked.value || inputs.stale()) return
    busy.value = true
    const prompt = inputs.prompt()
    const snapshot = inputs.snapshot()
    try {
      if (!(await current(snapshot, prompt))) return
      const result = await services.writeText(prompt)
      status.value = inputs.prompt() === prompt && result?.ok ? 'copied' : 'failed'
    } finally {
      busy.value = false
    }
  }

  function checkpoint(snapshot: ReviewPromptSnapshot, expected: string | null) {
    const { path, source } = snapshot
    const notes = references(snapshot)
    return async () => {
      const result = await services
        .history({ action: 'checkpoint', kind: 'handoff', path, text: source, notes, expected })
        .catch(() => undefined)
      status.value = result && !('reason' in result) ? 'saved' : 'unsaved'
      if (!active && status.value === 'unsaved') services.notice(labels.value.unsaved)
    }
  }

  /** „Merken“ nach dem Einfügen: legt den Prüfpunkt an, wenn die Notizen noch gelten. */
  function remember(): void {
    if (!confirm || inputs.stale()) return
    const save = confirm
    confirm = undefined
    busy.value = true
    void save().finally(() => {
      busy.value = false
    })
  }

  /** Der letzte Prüfpunkt der Weitergabe; `null` ohne einen, `false`, wenn der Verlauf nicht lesbar ist. */
  async function previous(snapshot: ReviewPromptSnapshot): Promise<string | null | false> {
    if (!snapshot.items.length) return null
    const list = await services.history({ action: 'list', path: snapshot.path }).catch(() => undefined)
    if (!list || 'reason' in list) return false
    return list.entries.find((entry) => entry.kind === 'handoff')?.id ?? null
  }

  async function stage(snapshot: ReviewPromptSnapshot, prompt: string, expected: string | null): Promise<void> {
    const { path, source, version } = snapshot
    const destination = target.value
    const id = chosen.value.native?.id
    if (destination !== 'native:new' && !id) return
    const valid = () => unchanged(snapshot, prompt) && target.value === destination
    busy.value = true
    const notes = references(snapshot)
    const result = await services.stage(id, prompt, { path, source, version, notes }, expected, valid)
    if (result === 'prepared') services.close()
    else {
      busy.value = false
      status.value = result
    }
  }

  function start(prompt: string, save: (() => Promise<void>) | undefined): void {
    if (!services.startHandoff(prompt, () => void save?.())) {
      status.value = 'blocked'
      return
    }
    busy.value = true
    services.close()
  }

  function insert(snapshot: ReviewPromptSnapshot, prompt: string, save: (() => Promise<void>) | undefined): void {
    const selected = chosen.value.session
    const inserted = !!selected && services.insertPrompt(selected.id, prompt)
    if (inserted !== true) {
      status.value = inserted || 'blocked'
      return
    }
    status.value = save ? 'inserted' : 'pasted'
    if (save)
      confirm = async () => {
        if (await current(snapshot, prompt)) await save()
        else status.value = 'outdated'
      }
  }

  /** Liest den letzten Prüfpunkt und prüft die Notizen; ohne Ergebnis, wenn nichts weitergehen soll. */
  async function check(snapshot: ReviewPromptSnapshot, prompt: string, destination: string) {
    busy.value = true
    status.value = undefined
    const expected = await previous(snapshot)
    if (expected === false) {
      busy.value = false
      status.value = 'failed'
      return undefined
    }
    const fresh = await current(snapshot, prompt)
    busy.value = false
    return fresh && target.value === destination ? { expected } : undefined
  }

  async function submit(): Promise<void> {
    if (!ready.value) return
    const prompt = inputs.prompt()
    const snapshot = inputs.snapshot()
    const destination = target.value
    const checked = await check(snapshot, prompt, destination)
    if (!checked) return
    if (chosen.value.codex) return stage(snapshot, prompt, checked.expected)
    const save = snapshot.items.length ? checkpoint(snapshot, checked.expected) : undefined
    if (destination === 'new') start(prompt, save)
    else insert(snapshot, prompt, save)
  }

  /** Beim Abbau: Antworten danach ändern nichts mehr, ein misslungener Prüfpunkt meldet sich als Hinweis. */
  function dispose(): void {
    active = false
  }

  return { target, status, busy, locked, unsafe, available, hint, action, copy, remember, submit, dispose }
}
