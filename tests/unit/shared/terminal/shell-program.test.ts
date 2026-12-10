import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/shell-program/cases.json'
import { PROGRAM_COMMAND_MAX, shellProgram } from '../../../../src/shared/terminal/shell-program'

describe('Läuft in der Shell ein Programm? (fixtures/shell-program, terminal/49)', () => {
  it.each(table.cases)('$system: $note', ({ processes, expected }) => {
    expect(shellProgram(processes ?? undefined)).toEqual(expected)
  })

  it('kürzt einen langen Befehl', () => {
    const program = shellProgram([{ command: `node ${'x'.repeat(500)}` }])
    expect(program).toEqual({ running: true, command: expect.any(String) })
    expect(program.running && program.command?.length).toBe(PROGRAM_COMMAND_MAX)
  })
})
