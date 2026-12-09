import { describe, expect, it } from 'vitest'
import { createTextEdit, TEXT_COMMIT_MS } from '../../../../../src/renderer/src/composables/use-text-edit'

/** Ein Textfeld mit Uhr zum Weiterdrehen; `texts` ist, was im Dokument steht. */
function setup(texts: Record<string, string>) {
  const state = { canEdit: true }
  const log: string[] = []
  const commits: { id: string; text: string; group: string }[] = []
  const timers: { at: number; fn: () => void; live: boolean }[] = []
  let now = 0
  const edit = createTextEdit({
    textOf: (id) => texts[id],
    commit(id, text, group) {
      commits.push({ id, text, group })
      texts[id] = text
    },
    hold: (id) => log.push(`hold:${id}`),
    canEdit: () => state.canEdit,
    setTimer(fn, ms) {
      const timer = { at: now + ms, fn, live: true }
      timers.push(timer)
      return () => {
        timer.live = false
      }
    }
  })
  function advance(ms: number) {
    now += ms
    for (const t of timers) {
      if (t.live && t.at <= now) {
        t.live = false
        t.fn()
      }
    }
  }
  return { edit, commits, log, advance, state }
}

describe('Textfeld eines Knotens', () => {
  it('hält den Knoten beim Öffnen und lässt ihn beim Schließen los', () => {
    const { edit, log } = setup({ a: 'alt' })
    edit.begin('a')
    expect(edit.editing.value).toBe('a')
    expect(edit.draft.value).toBe('alt')
    edit.end()
    expect(log).toEqual(['hold:a', 'hold:undefined'])
    expect(edit.editing.value).toBeUndefined()
  })

  it('übernimmt nach 2 s ohne Tippen, nicht vorher', () => {
    const { edit, commits, advance } = setup({ a: 'alt' })
    edit.begin('a')
    edit.draft.value = 'neu'
    edit.typed()
    advance(TEXT_COMMIT_MS - 1)
    expect(commits).toEqual([])
    advance(1)
    expect(commits).toHaveLength(1)
    expect(commits[0]).toMatchObject({ id: 'a', text: 'neu' })
  })

  it('Weitertippen verschiebt die Übernahme', () => {
    const { edit, commits, advance } = setup({ a: '' })
    edit.begin('a')
    edit.draft.value = 'a'
    edit.typed()
    advance(1500)
    edit.draft.value = 'ab'
    edit.typed()
    advance(1500)
    expect(commits).toEqual([])
    advance(500)
    expect(commits.map((c) => c.text)).toEqual(['ab'])
  })

  it('übernimmt beim Schließen sofort', () => {
    const { edit, commits } = setup({ a: 'alt' })
    edit.begin('a')
    edit.draft.value = 'neu'
    edit.typed()
    edit.end()
    expect(commits.map((c) => c.text)).toEqual(['neu'])
  })

  it('übernimmt nichts, wenn der Text gleich geblieben ist', () => {
    const { edit, commits, advance } = setup({ a: 'alt' })
    edit.begin('a')
    edit.typed()
    advance(5000)
    edit.end()
    expect(commits).toEqual([])
  })

  it('eine Sitzung ist eine Gruppe fürs Rückgängigmachen, die nächste eine neue', () => {
    const { edit, commits, advance } = setup({ a: '' })
    edit.begin('a')
    edit.draft.value = 'x'
    edit.typed()
    advance(2000)
    edit.draft.value = 'xy'
    edit.typed()
    edit.end()
    edit.begin('a')
    edit.draft.value = 'xyz'
    edit.end()
    expect(commits[0]?.group).toBe(commits[1]?.group)
    expect(commits[2]?.group).not.toBe(commits[0]?.group)
  })

  it('ein Knoten, der inzwischen fehlt, bekommt nichts übernommen', () => {
    const texts: Record<string, string> = { a: 'alt' }
    const { edit, commits } = setup(texts)
    edit.begin('a')
    edit.draft.value = 'neu'
    delete texts['a']
    edit.end()
    expect(commits).toEqual([])
  })

  it('ein zweiter Knoten schließt das Feld des ersten', () => {
    const { edit, commits, log } = setup({ a: 'a', b: 'b' })
    edit.begin('a')
    edit.draft.value = 'a2'
    edit.begin('b')
    expect(commits.map((c) => c.id)).toEqual(['a'])
    expect(edit.editing.value).toBe('b')
    expect(log).toEqual(['hold:a', 'hold:undefined', 'hold:b'])
  })

  describe('solange die Datei ruht', () => {
    it('der Text überlebt das Schließen und kommt, sobald es wieder geht', () => {
      const { edit, commits, state } = setup({ a: 'alt' })
      edit.begin('a')
      edit.draft.value = 'neu'
      state.canEdit = false
      edit.end()
      expect(commits).toEqual([])
      expect(edit.editing.value).toBeUndefined()
      expect(edit.hasUnsaved()).toBe(true)
      state.canEdit = true
      edit.resume()
      expect(commits.map((c) => c.text)).toEqual(['neu'])
      expect(edit.hasUnsaved()).toBe(false)
    })

    it('die Übernahme nach 2 s verwirft nichts, das offene Feld behält den Text', () => {
      const { edit, commits, advance, state } = setup({ a: 'alt' })
      edit.begin('a')
      edit.draft.value = 'neu'
      edit.typed()
      state.canEdit = false
      advance(5000)
      expect(commits).toEqual([])
      expect(edit.draft.value).toBe('neu')
      expect(edit.hasUnsaved()).toBe(true)
      state.canEdit = true
      edit.resume()
      expect(commits.map((c) => c.text)).toEqual(['neu'])
    })

    it('ein erneut geöffnetes Feld zeigt den vorgemerkten Text', () => {
      const { edit, state } = setup({ a: 'alt' })
      edit.begin('a')
      edit.draft.value = 'neu'
      state.canEdit = false
      edit.end()
      edit.begin('a')
      expect(edit.draft.value).toBe('neu')
    })

    it('ohne Änderung am Text gibt es nichts Ungespeichertes', () => {
      const { edit, state } = setup({ a: 'alt' })
      edit.begin('a')
      state.canEdit = false
      edit.end()
      expect(edit.hasUnsaved()).toBe(false)
    })
  })
})
