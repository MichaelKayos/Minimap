import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/git/worktree-agent.json'
import type { Language } from '../../../../src/shared/i18n'
import {
  FIRST_PORT_BASE,
  LAST_PORT_BASE,
  PORT_BLOCK_SIZE,
  fillWorktreePlaceholders,
  freePortBase,
  isPortBase,
  placeWorktreeParagraph,
  worktreeEnvironment,
  worktreeParagraph,
  type ParagraphState
} from '../../../../src/shared/git/worktree-agent'

/** Alle Blöcke des Bereichs. */
const allBlocks = (): number[] => {
  const blocks: number[] = []
  for (let base = FIRST_PORT_BASE; base <= LAST_PORT_BASE; base += PORT_BLOCK_SIZE) blocks.push(base)
  return blocks
}

const takenOf = (taken: number[] | string): number[] =>
  taken === 'all' ? allBlocks() : taken === 'all-but-last' ? allBlocks().slice(0, -1) : (taken as number[])

describe('Port-Block je Worktree (fixtures/git/worktree-agent.json)', () => {
  it.each(table.portBlocks)('$name', ({ taken, expected }) => {
    expect(freePortBase(takenOf(taken)) ?? null).toBe(expected)
  })

  it.each(table.validPortBases)('gültiger Block: $name', ({ value, expected }) => {
    expect(isPortBase(value)).toBe(expected)
  })

  it('zehn Ports je Block, alle unter dem Bereich, den Windows und macOS für kurze Verbindungen nehmen', () => {
    expect(PORT_BLOCK_SIZE).toBe(10)
    expect(LAST_PORT_BASE + PORT_BLOCK_SIZE - 1).toBeLessThan(49152)
  })

  it('nacheinander vergeben, überschneidet sich kein Block mit einem anderen', () => {
    const taken: number[] = []
    for (let i = 0; i < 50; i++) {
      const base = freePortBase(taken)
      expect(base).toBeDefined()
      taken.push(base as number)
    }
    const ports = taken.flatMap((base) => Array.from({ length: PORT_BLOCK_SIZE }, (_, i) => base + i))
    expect(new Set(ports).size).toBe(ports.length)
  })

  it('ein frei gewordener Block geht an den nächsten, die anderen bleiben, wo sie sind', () => {
    expect(freePortBase([41000, 41020])).toBe(41010)
  })
})

describe('Umgebungsvariablen (fixtures/git/worktree-agent.json)', () => {
  it.each(table.environment)('$name', ({ worktree, expected }) => {
    expect(worktreeEnvironment(worktree)).toEqual(expected)
  })
})

describe('Platzhalter {{worktree}}, {{branch}}, {{base}} (fixtures/git/worktree-agent.json)', () => {
  it.each(table.placeholders)('$name', ({ text, worktree, expected }) => {
    expect(fillWorktreePlaceholders(text, worktree ?? undefined)).toBe(expected)
  })
})

describe('Absatz am Ende der ersten Nachricht (fixtures/git/worktree-agent.json)', () => {
  it.each(table.paragraph)('$name', ({ language, worktree, ticket, expected }) => {
    expect(worktreeParagraph(worktree, ticket ?? undefined, language as Language)).toBe(expected)
  })
})

describe('Der Absatz im Auftrag der Vorschau (fixtures/git/worktree-agent.json)', () => {
  /** In der Tabelle: `null` kein Absatz, `"edited"` der Nutzer hat ihn übernommen, sonst der eingefügte. */
  const stateOf = (inserted: string | null): ParagraphState =>
    inserted === null
      ? { kind: 'none' }
      : inserted === 'edited'
        ? { kind: 'edited' }
        : { kind: 'inserted', paragraph: inserted }
  const tableOf = (state: ParagraphState): string | null =>
    state.kind === 'none' ? null : state.kind === 'edited' ? 'edited' : state.paragraph

  it.each(table.placement)('$name', ({ text, inserted, next, expected }) => {
    const placed = placeWorktreeParagraph(text, stateOf(inserted), next ?? undefined)
    expect({ text: placed.text, inserted: tableOf(placed.state) }).toEqual(expected)
  })
})
