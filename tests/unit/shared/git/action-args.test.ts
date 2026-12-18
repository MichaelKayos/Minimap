import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/action-args.json'
import { MAX_ACTION_PATHS, MAX_MESSAGE_CHARS, visibleArgs, writeArgs } from '@src/shared/git/action-args'
import type { VisibleAction } from '@src/shared/git/git-actions'

type Command = keyof typeof writeArgs

describe('Argumente der schreibenden Befehle (fixtures/git/action-args.json)', () => {
  it.each(table.write)('$name', ({ command, args, expected }) => {
    const build = writeArgs[command as Command] as (...values: unknown[]) => string[] | undefined
    expect(build(...args) ?? null).toEqual(expected)
  })

  it.each(table.visible)('sichtbar: $name', ({ action, expected }) => {
    expect(visibleArgs(action as VisibleAction) ?? null).toEqual(expected)
  })

  it('jeder Name aus writeArgs hat mindestens einen Fall', () => {
    const covered = new Set(table.write.map(({ command }) => command))
    expect(Object.keys(writeArgs).filter((name) => !covered.has(name))).toEqual([])
  })

  it('auch mit einem später aufgelösten Upstream ist kein Force Push möglich', () => {
    expect(visibleArgs({ kind: 'force-push' }, { remote: 'origin', branch: 'main' })).toBeUndefined()
  })

  it('nie blankes --force', () => {
    const all = [...table.write, ...table.visible].flatMap(({ expected }) => expected ?? [])
    expect(all).not.toContain('--force')
  })

  it('zu viele Pfade starten nicht', () => {
    const files = (count: number) => Array.from({ length: count }, (_, index) => `f${index}`)
    expect(writeArgs.stage(files(MAX_ACTION_PATHS + 1))).toBeUndefined()
    expect(writeArgs.stage(files(MAX_ACTION_PATHS))).toHaveLength(MAX_ACTION_PATHS + 3)
  })

  it('eine zu lange, leere oder NUL enthaltende Nachricht startet nicht', () => {
    expect(writeArgs.stashPush('x'.repeat(MAX_MESSAGE_CHARS + 1))).toBeUndefined()
    expect(writeArgs.stashPush('a\0b')).toBeUndefined()
    expect(writeArgs.stashPush('')).toBeUndefined()
    expect(writeArgs.stashPush(' ')).toBeUndefined()
  })
})
