import type { FakeTransport } from '../support/fake-transport'
import { sid } from '../fakes/session-id'
import { contract } from '../../src/shared/contract'
import type { HistoryAction, HistoryReply, LocalVersion } from '../../src/shared/markdown-history'
import type { ReviewChange, ReviewSaved } from '../../src/shared/review-notes'
import type { Session } from '../../src/shared/session'
import type { PaneId } from '../../src/shared/pane'

/** Eine ausdrücklich gewählte Browser-Fixture. Weder Dateizugriffe noch CLI oder Netz. */
export function sampleHandoff(
  fake: FakeTransport,
  saveNote: (change: ReviewChange) => ReviewSaved,
  started: (session: Session) => void
) {
  const { preview, newSession } = contract
  const versions = new Map<string, { entry: LocalVersion; text: string }>()
  const slots = new Map<PaneId, string>()
  const updated = new Map<string, string>()
  const name = 'Simulierte Überarbeitung'
  const hash = 'simulated-v2'
  let pending = false

  fake.answer(newSession.start, ({ request }) => {
    if (!request?.prompt)
      return { ok: false as const, failure: { kind: 'cli-failed' as const, message: 'Testauftrag fehlt' } }
    pending = true
    const sessionId = sid('review-simulation')
    started({
      id: sessionId,
      title: name,
      status: 'free',
      cwd: '/beispiel/nordlicht',
      lastActivity: Date.now(),
      archived: false,
      location: 'background',
      origin: 'app'
    })
    return { ok: true as const, sessionId }
  })

  function revise(entry: LocalVersion, base: string) {
    if (!pending) return
    pending = false
    const text = base.replace('jede Probe lokal', 'jede Probe mit Uhrzeit lokal')
    updated.set(entry.path, text)
    for (const item of entry.notes ?? [])
      saveNote({ action: 'status', id: item.id, version: item.version, status: 'review' })
    notifySlots(entry.path, text)
  }

  function notifySlots(revised: string, text: string) {
    for (const [slot, path] of slots) {
      if (path !== revised) continue
      fake.emit(preview.update, { slot, path, preview: { kind: 'text', text, hash, truncated: false } })
    }
  }

  type Checkpoint = Extract<HistoryAction, { action: 'checkpoint' }>

  function entries(path: string) {
    return [...versions.values()].map((item) => item.entry).filter((entry) => entry.path === path)
  }

  function openVersion(path: string, id: string): HistoryReply {
    const stored = versions.get(id)
    return stored?.entry.path === path ? { entries: entries(path), text: stored.text } : { reason: 'missing' }
  }

  function versionOf({ path, kind, text, notes }: Checkpoint): LocalVersion {
    return {
      path,
      id: crypto.randomUUID(),
      kind,
      at: Date.now(),
      bytes: new TextEncoder().encode(text).length,
      name: null,
      ...(notes ? { notes } : {})
    }
  }

  function canReplace(expected: Checkpoint['expected'], old: LocalVersion | undefined) {
    return expected === undefined || expected === (old?.id ?? null)
  }

  function checkpoint(input: Checkpoint): HistoryReply {
    const { path, kind, text } = input
    const old = entries(path).find((item) => item.kind === kind)
    if (!canReplace(input.expected, old)) return { reason: 'missing' }
    if (old) versions.delete(old.id)
    const entry = versionOf(input)
    versions.set(entry.id, { entry, text })
    if (kind === 'handoff') revise(entry, text)
    return { entries: entries(path) }
  }

  function history(input: HistoryAction): HistoryReply {
    if (input.action === 'list') return { entries: entries(input.path) }
    if (input.action === 'open') return openVersion(input.path, input.id)
    if (input.action === 'checkpoint') return checkpoint(input)
    return { reason: 'unavailable' }
  }
  fake.answer(preview.markdownHistory, history)
  fake.answer(preview.markdownCurrent, ({ path, expectedHash }) => updated.has(path) && expectedHash === hash)
  function previewFor(slot: PaneId, path: string | undefined) {
    if (!path) {
      slots.delete(slot)
      return
    }
    slots.set(slot, path)
    const text = updated.get(path)
    return text === undefined ? undefined : { kind: 'text' as const, text, hash, truncated: false }
  }
  return {
    previewFor,
    nativeReviewSent() {
      pending = true
    }
  }
}
