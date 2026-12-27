/**
 * Korpus aus Spike 05 gegen die Fakten der Electron-View (design-studio/19, Q-04):
 * `electron-facts.json` hält je Fassung, was `scanPage`/`pageFactsOf` aus den
 * Antworten von CDP rechnen (Rolle und Name aus dem AX-Baum), und die Sollziele
 * aus `expected.json` als backendNodeIds. Die Ziele der Basis stehen wie in einer
 * Rückmeldung. Der Lauf in der App selbst ist `tests/e2e/real/studio-reanchor.e2e.mjs`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import type { NoteTarget } from '@src/shared/studio/note'
import {
  THRESHOLDS,
  anchorFactsOf,
  reanchor,
  scoreCandidates,
  type PageFacts,
  type TargetMatch
} from '@src/shared/studio/reanchor'

const folder = join(import.meta.dirname, '..', '..', '..', '..', '..', 'fixtures', 'design-studio', 'kundenportal')
const read = (file: string) => JSON.parse(readFileSync(join(folder, file), 'utf8'))

interface Expect {
  found?: string
  ambiguous?: string[]
  missing?: boolean
  unsupported?: boolean
}
interface Change {
  file: string
  control?: boolean
  expect?: Record<string, Expect>
}
interface FactsPage {
  file: string
  facts: PageFacts
  targets: Record<string, number[]>
}
interface Facts {
  base: {
    route: string
    viewport: { width: number; height: number }
    pageKeys: string[]
    targets: Record<string, NoteTarget>
  }
  pages: FactsPage[]
}

type Kind = 'found' | 'ambiguous' | 'missing'
interface Cell {
  file: string
  anchor: string
  control: boolean
  kind: Kind
  unsupported: boolean
  match: TargetMatch
  onTarget: boolean
  keyStable: boolean
  top: number
  gap: number
  /** Der beste Kandidat wird nie automatisch: doppelter, artfremder oder widersprüchlicher Schlüssel (S11). */
  blocked: boolean
}

const expected: { anchors: Record<string, unknown>; changes: Change[] } = read('expected.json')
const facts: Facts = read('electron-facts.json')
const ids = Object.keys(expected.anchors)
const cells: Cell[] = []

type Anchor = ReturnType<typeof anchorFactsOf>

const kindOf = (want: Expect): Kind => (want.ambiguous ? 'ambiguous' : want.missing ? 'missing' : 'found')

/** Wert, Abstand zum zweiten und Sperre des besten Kandidaten (S11). */
function scoreOf(anchor: Anchor, facts: PageFacts): Pick<Cell, 'top' | 'gap' | 'blocked'> {
  const [top, second] = facts.route === anchor.route ? scoreCandidates(anchor, facts) : []
  const best = top?.score ?? 0
  return {
    top: best,
    gap: best - (second?.score ?? 0),
    blocked: !!top?.flags.some((flag) => flag !== 'conflict')
  }
}

/** Ob die Test-ID genau ein Element trägt und dieses das Sollziel ist. */
function keyStableOf(kind: Kind, anchor: Anchor, facts: PageFacts, targets: number[]): boolean {
  if (kind !== 'found' || !anchor.testId) return false
  const holders = facts.elements.filter((element) => element.testId === anchor.testId)
  return holders.length === 1 && targets[0] === holders[0]?.backendNodeId
}

beforeAll(() => {
  const anchors = ids.map((id) => anchorFactsOf(facts.base, facts.base.targets[id] as NoteTarget))
  expect(facts.pages.map((page) => page.file)).toEqual(expected.changes.map((change) => change.file))
  for (const [index, change] of expected.changes.entries()) {
    const page = facts.pages[index] as FactsPage
    const matches = reanchor(anchors, page.facts)
    ids.forEach((id, at) => {
      const want = change.expect?.[id] ?? {}
      const kind = kindOf(want)
      const targets = page.targets[id] ?? []
      const anchor = anchors[at]!
      const match = matches[at]!
      cells.push({
        file: change.file,
        anchor: id,
        control: !!change.control,
        kind,
        unsupported: !!want.unsupported,
        match,
        onTarget: targets.includes(match.candidates[0]?.backendNodeId ?? -1),
        keyStable: keyStableOf(kind, anchor, page.facts, targets),
        ...scoreOf(anchor, page.facts)
      })
    })
  }
})

const corpus = () => cells.filter((cell) => !cell.control)
const auto = (cell: Cell) => cell.match.state === 'attached'
const gone = (cell: Cell) => cell.match.state === 'missing' || cell.match.state === 'unsupported'

describe('Korpus aus Spike 05 gegen die Electron-View (Q-04)', () => {
  it('umfasst 39 Fassungen und 468 Zellen', () => {
    expect(corpus()).toHaveLength(468)
    expect(new Set(corpus().map((cell) => cell.file)).size).toBe(39)
  })

  it('0 falsche automatische Treffer', () => {
    const wrong = cells.filter((cell) => auto(cell) && (cell.kind !== 'found' || !cell.onTarget))
    expect(wrong.map((cell) => `${cell.file} ${cell.anchor}`)).toEqual([])
  })

  it('Q-04-Teilkorpus (eindeutiger Schlüssel auf dem Ziel) ≥ 90 % automatisch', () => {
    const subset = corpus().filter((cell) => cell.keyStable)
    const attached = subset.filter((cell) => auto(cell) && cell.onTarget)
    expect(subset.length).toBeGreaterThan(150)
    expect(attached.length / subset.length).toBeGreaterThanOrEqual(0.9)
  })

  it('Soll „mehrdeutig“ 3 / 3 und Soll „fehlt“ 21 / 21', () => {
    const ambiguous = corpus().filter((cell) => cell.kind === 'ambiguous')
    const missing = corpus().filter((cell) => cell.kind === 'missing')
    expect(ambiguous.filter((cell) => cell.match.state === 'ambiguous')).toHaveLength(3)
    expect(ambiguous).toHaveLength(3)
    expect(missing.filter(gone)).toHaveLength(21)
    expect(missing).toHaveLength(21)
  })

  it('geschlossener Shadow Root und Canvas ergeben unsupported, sonst fehlt', () => {
    const missing = corpus().filter((cell) => cell.kind === 'missing')
    const states = missing.map((cell) => [cell.unsupported, cell.match.state])
    expect(states.filter(([flag, state]) => (flag ? state !== 'unsupported' : state !== 'missing'))).toEqual([])
  })

  it('0 falsche Vorschläge', () => {
    const wrong = cells.filter((cell) => cell.match.state === 'suggested' && (cell.kind !== 'found' || !cell.onTarget))
    expect(wrong.map((cell) => `${cell.file} ${cell.anchor}`)).toEqual([])
  })

  /**
   * Rand wie im Spike: kleinster Abstand eines Falls, der nicht automatisch werden
   * darf, zur Auto-Zone (Punkte oder Abstand), und umgekehrt für den Q-04-Teilkorpus.
   * In der Electron-View haben Zeilen keinen Namen im AX-Baum; in Fassung 21 (Zeile →
   * Karte) liegen A05 und A11 darum bei 98,4 statt 100, der Q-04-Rand bei 8,4.
   */
  it('Sicherheitsrand: falsche Treffer ≥ 10 Punkte vor der Auto-Zone, Q-04-Fälle ≥ 8 darüber', () => {
    const { auto: limit, gap } = THRESHOLDS
    const mustNot = cells.filter((cell) => !cell.blocked && (cell.kind !== 'found' || !cell.onTarget))
    const negative = Math.min(...mustNot.map((cell) => Math.max(limit - cell.top, gap - cell.gap)))
    const subset = corpus().filter((cell) => cell.keyStable)
    const positive = Math.min(...subset.map((cell) => Math.min(cell.top - limit, cell.gap - gap)))
    expect(negative).toBeGreaterThanOrEqual(10)
    expect(positive).toBeGreaterThanOrEqual(8)
  })

  it('bestätigte Ziele ohne Schlüssel: auf der unveränderten Seite gefunden, nie ein falscher Treffer (S3)', () => {
    const keyless = ids.filter((id) => !facts.base.targets[id]?.testId)
    const anchors = keyless.map((id) => ({
      ...anchorFactsOf(facts.base, facts.base.targets[id] as NoteTarget),
      confirmed: true
    }))
    const results = expected.changes.flatMap((change, index) => {
      const page = facts.pages[index] as FactsPage
      return reanchor(anchors, page.facts).map((match, at) => confirmedResult(change, page, keyless[at]!, match))
    })
    expect(keyless).toHaveLength(6)
    expect(results.filter((result) => result.attached && !result.right).map((result) => result.where)).toEqual([])
    expect(results.filter((result) => result.control && !result.attached).map((result) => result.where)).toEqual([])
  })

  it('verborgenes Ziel in den Fassungen 20 und 21 gilt als gefunden, ohne Box (S13)', () => {
    const hidden = cells.filter((cell) => /\/2[01]-/u.test(cell.file) && cell.anchor === 'A06')
    for (const cell of hidden) {
      expect(cell.match).toMatchObject({ hidden: true })
      expect(['attached', 'suggested']).toContain(cell.match.state)
      expect(cell.onTarget).toBe(true)
    }
  })
})

/** Ergebnis eines bestätigten Ziels ohne Schlüssel in einer Fassung: angehängt, am richtigen Element, Kontrollfassung. */
function confirmedResult(change: Change, page: FactsPage, id: string, match: TargetMatch) {
  const onTarget = (page.targets[id] ?? []).includes(match.candidates[0]?.backendNodeId ?? -1)
  return {
    where: `${change.file} ${id} ${match.state}`,
    attached: match.state === 'attached',
    right: kindOf(change.expect?.[id] ?? {}) === 'found' && onTarget,
    control: change.control === true
  }
}
