import { describe, expect, it } from 'vitest'
import { afterMarker, outputBatcher, passThrough, type BatchTimers } from '../../../src/shared/terminal-output'

/** Zeitgeber von Hand: `advance` lässt die Zeit laufen. */
function manualTimers() {
  let now = 0
  let next = 0
  const due = new Map<number, { at: number; run: () => void }>()
  const timers: BatchTimers = {
    set(run, milliseconds) {
      const handle = ++next
      due.set(handle, { at: now + milliseconds, run })
      return handle
    },
    clear: (handle) => void due.delete(handle as number)
  }
  function advance(milliseconds: number): void {
    const until = now + milliseconds
    for (;;) {
      const [handle, timer] = [...due].sort(([, a], [, b]) => a.at - b.at)[0] ?? []
      if (handle === undefined || !timer || timer.at > until) break
      due.delete(handle)
      now = timer.at
      timer.run()
    }
    now = until
  }
  return { timers, advance, pending: () => due.size }
}

type Step = { push: string } | { advance: number } | { end: true }

const HIGH = '\ud83d'
const LOW = '\ude00'

describe('Bündeln der Terminal-Ausgabe', () => {
  it.each<{ name: string; steps: Step[]; sent: string[] }>([
    {
      name: 'erster Block nach einer Pause sofort',
      steps: [{ push: 'a' }],
      sent: ['a']
    },
    {
      name: 'was danach kommt, nach 5 ms als ein Bündel, in der Reihenfolge',
      steps: [{ push: 'a' }, { push: 'b' }, { advance: 4 }, { push: 'c' }, { advance: 1 }],
      sent: ['a', 'bc']
    },
    {
      name: 'solange Ausgabe kommt, alle 5 ms ein Bündel',
      steps: [{ push: 'a' }, { push: 'b' }, { advance: 5 }, { push: 'c' }, { advance: 5 }, { push: 'd' }],
      sent: ['a', 'b', 'c']
    },
    {
      name: 'nach einer Pause wieder sofort',
      steps: [{ push: 'a' }, { advance: 5 }, { advance: 5 }, { push: 'b' }],
      sent: ['a', 'b']
    },
    {
      name: 'der letzte Block geht vor dem Ende, ohne zu warten',
      steps: [{ push: 'a' }, { push: 'Tschüss' }, { end: true }, { advance: 10 }],
      sent: ['a', 'Tschüss']
    },
    {
      name: 'eine Zeichenhälfte am Ende des Bündels wartet auf das nächste Stück',
      steps: [{ push: 'a' }, { push: `b${HIGH}` }, { advance: 5 }, { push: `${LOW}c` }, { advance: 5 }],
      sent: ['a', 'b', `${HIGH}${LOW}c`]
    },
    {
      name: 'auch im ersten Stück: die Hälfte geht mit dem nächsten',
      steps: [{ push: `x${HIGH}` }, { push: LOW }, { advance: 5 }],
      sent: ['x', `${HIGH}${LOW}`]
    },
    {
      name: 'eine wartende Hälfte allein stellt keinen Timer; das nächste Stück geht sofort mit ihr',
      steps: [{ push: HIGH }, { advance: 5 }, { advance: 50 }, { push: LOW }],
      sent: [`${HIGH}${LOW}`]
    },
    {
      name: 'am Ende geht auch eine Zeichenhälfte',
      steps: [{ push: `a${HIGH}` }, { end: true }],
      sent: ['a', HIGH]
    }
  ])('$name', ({ steps, sent }) => {
    const clock = manualTimers()
    const out: string[] = []
    const batcher = outputBatcher((data) => out.push(data), 5, clock.timers)
    for (const step of steps) {
      if ('push' in step) batcher.push(step.push)
      else if ('advance' in step) clock.advance(step.advance)
      else batcher.end()
    }
    expect(out).toEqual(sent)
  })

  it('nach dem Ende wartet kein Timer mehr', () => {
    const clock = manualTimers()
    const batcher = outputBatcher(() => {}, 5, clock.timers)
    batcher.push('a')
    batcher.push('b')
    batcher.end()
    expect(clock.pending()).toBe(0)
  })
})

describe('Filter vor der Startmarke', () => {
  it.each<{ name: string; chunks: string[]; release?: boolean; forwarded: string[] }>([
    { name: 'verwirft alles bis zur Marke, auch über Stücke hinweg', chunks: ['Login-Text', 'MA', 'RKE', 'Hallo'], forwarded: ['Hallo'] },
    { name: 'reicht den Rest nach der Marke im selben Stück weiter', chunks: ['vorherMARKEnachher', 'weiter'], forwarded: ['nachher', 'weiter'] },
    { name: 'ohne Marke: nichts, bis release alles zeigt', chunks: ['Fehler der Shell'], release: true, forwarded: ['Fehler der Shell'] },
    { name: 'release nach der Marke zeigt nichts doppelt', chunks: ['MARKEda'], release: true, forwarded: ['da'] }
  ])('$name', ({ chunks, release, forwarded }) => {
    const out: string[] = []
    const filter = afterMarker('MARKE', (data) => out.push(data))
    for (const chunk of chunks) filter.receive(chunk)
    if (release) filter.release()
    expect(out).toEqual(forwarded)
  })

  it('ohne Shell geht alles durch', () => {
    const out: string[] = []
    const filter = passThrough((data) => out.push(data))
    filter.receive('a')
    filter.release()
    expect(out).toEqual(['a'])
  })
})
