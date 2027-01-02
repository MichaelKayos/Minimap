import { readInTime } from '../util/timer'
import { api } from '../app/api'
import { prPromptQueue } from './pr-prompt-queue'

export interface PrPrompt {
  prompt: string
  busy: boolean
  error?:
    | 'context'
    | 'create'
    | 'session'
    | 'checkout'
    | 'unknown'
    | 'conflict'
    | 'agent'
    | 'draftRead'
    | 'draftUnreadable'
    | 'preparedBusy'
    | 'promptChanged'
    | 'draftConflict'
    | 'alreadySent'
    | 'dispatchUnclear'
    | undefined
  composer: string
  revision?: string
  savedPrompt?: string
  unclearPrompt?: string
}

/** Nach einem Schreibfehler gehört die geladene Fassung nicht zur neuen Eingabe. */
export function savedRevision(draft: PrPrompt) {
  return draft.savedPrompt?.trim() === draft.prompt.trim() ? draft.revision : undefined
}

function combine(saved: string, input: string) {
  // Die Leerzeilen an beiden Enden begrenzen auch Folgen ganzer Absätze.
  const blocks = (text: string) => '\n\n' + text.trim().replace(/\r?\n[ \t]*\r?\n/g, '\n\n') + '\n\n'
  const original = blocks(saved)
  const entered = blocks(input)
  if (!saved.trim() || entered.includes(original)) return input
  if (!input.trim() || original.includes(entered)) return saved
  return saved + '\n\n' + input
}

export function prPrompts() {
  const { restorePrompt, savePrompt } = prPromptQueue(readPrompt, writePrompt)
  async function readSaved(draft: PrPrompt, initial = false) {
    const saved = await readInTime(async () => {
      try {
        return await api.native.composerDraft({ composer: draft.composer })
      } catch {
        return { reason: 'storage' as const }
      }
    }, 10_000)
    if (!saved || 'reason' in saved) {
      draft.error = initial && saved?.reason === 'storage' ? 'draftUnreadable' : 'draftRead'
      return
    }
    if (draft.error === 'draftRead' || draft.error === 'draftUnreadable') draft.error = undefined
    return saved
  }
  async function readPrompt(draft: PrPrompt) {
    if (draft.revision) return true
    const saved = await readSaved(draft, true)
    if (!saved) return draft.error === 'draftUnreadable' ? ('storage' as const) : false
    if (saved.value) {
      const text = saved.value.text
      if (saved.value.dispatchUnclear) warnUnclear(draft, text)
      draft.savedPrompt = text
      if (!saved.value.dispatchUnclear || !draft.prompt.trim()) draft.prompt = combine(text, draft.prompt)
      draft.revision = saved.value.revision
    }
    return true
  }
  function warnUnclear(draft: PrPrompt, text: string) {
    draft.unclearPrompt = text
    draft.error = 'dispatchUnclear'
    return false
  }
  async function stillPresent(draft: PrPrompt, text: string) {
    // Ein zuvor gescheitertes Löschen holt der Kern erst bei der nächsten Abfrage nach.
    const current = await readSaved(draft)
    if (!current || draft.prompt !== text) return false
    if (!current.value) draft.error = 'alreadySent'
    else if (current.value.revision !== draft.revision) draft.error = 'draftConflict'
    else if (current.value.dispatchUnclear) return warnUnclear(draft, text)
    else return true
    return false
  }
  async function storePrompt(draft: PrPrompt, text: string, revision: string) {
    const { composer, revision: previous } = draft
    const value = { revision, text, quote: '', items: [], references: [] }
    const write = (base: string | null) =>
      api.native.composerDraft({ composer, change: { previous: base, draft: value } })
    const saved = await write(previous ?? null)
    if ('reason' in saved && saved.reason === 'busy' && previous) {
      // Der Kern kann beim Start die geladene Fassung entfernt haben. Nur neue
      // Eingabe einmal sichern, und nur solange der Platz wirklich leer ist.
      const current = await readSaved(draft)
      if (!current) return
      if (current.value || draft.prompt !== text) return saved
      return write(null)
    }
    return saved
  }
  async function writePrompt(draft: PrPrompt, submitting: boolean) {
    const text = draft.prompt
    if (draft.error === 'draftUnreadable') draft.error = undefined
    if (draft.unclearPrompt?.trim() === text.trim()) return warnUnclear(draft, text)
    // Ein unveränderter Auftrag behält seine Kennung bis zum Öffnen. Nur so erkennt
    // der Kern dieselbe Übergabe auch zwischen der letzten Abfrage und dem Start.
    if (draft.savedPrompt?.trim() === text.trim()) return !submitting || stillPresent(draft, text)
    const revision = crypto.randomUUID()
    const saved = await storePrompt(draft, text, revision)
    if (!saved) return false
    // Der Start hat einen eigenen dauerhaften Beleg. Eine konkurrierende Fassung bleibt gesperrt.
    if ('reason' in saved) {
      if (saved.reason === 'busy') draft.error = 'draftConflict'
      return submitting && saved.reason === 'storage' && draft.prompt === text
    }
    if (draft.error === 'draftConflict' || draft.error === 'alreadySent' || draft.error === 'dispatchUnclear')
      draft.error = undefined
    draft.revision = revision
    draft.savedPrompt = text
    return draft.prompt === text
  }
  return { restorePrompt, savePrompt, warnUnclear }
}
