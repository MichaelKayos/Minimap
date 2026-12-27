/**
 * Eingabe von `turn/start` (cli-aufrufe/19): `codexInputs` weist ab, bevor es `skills/list` fragt, und prüft gewählte
 * Skills gegen die bekannten Pfade. Den Wortlaut prüfen die Aufzeichnungen unter `tests/unit/main/prompts/recordings/`.
 */
import { describe, expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { codexInputs } from '@src/main/adapters/codex/context'
import type { Rpc } from '@src/main/adapters/codex/rpc'
import { nativeStart } from '@src/shared/sessions/native-provider'

const cwd = 'C:/code'
const skillPath = 'C:/code/.agents/skills/review/SKILL.md'
const listed = { value: { data: [{ cwd, skills: [{ enabled: true, name: 'review', path: skillPath }] }] } }

function run(patch: object, known = new Map([['review', skillPath]])) {
  const call = vi.fn(async () => listed)
  const input = parse(nativeStart, {
    sessionId: '8205d849-41ed-46ae-b51c-d64d21359215',
    runId: 'lauf',
    config: { cwd, model: 'default', effort: null, profile: 'read-only' },
    references: [{ kind: 'skill', id: 'review' }],
    ...patch
  })
  return { call, result: codexInputs(input, { call } as unknown as Rpc, known) }
}

describe('codexInputs', () => {
  it('entfernt NUL und ESC im Text, statt abzulehnen', async () => {
    const { call, result } = run({ prompt: 'Prüfe\u0000 \u001b[1mdas.', references: [] })
    expect(await result).toEqual({ value: [{ type: 'text', text: 'Prüfe [1mdas.' }] })
    expect(call).not.toHaveBeenCalled()
  })

  it('lehnt einen Verweis ohne Inhalt ab, ohne skills/list zu fragen', async () => {
    const { call, result } = run({
      prompt: 'x',
      references: [
        { kind: 'file', entry: 'a.md' },
        { kind: 'skill', id: 'review' }
      ]
    })
    expect(await result).toEqual({ reason: 'invalid-input' })
    expect(call).not.toHaveBeenCalled()
  })

  it('weist einen Skill ab, dessen Pfad nicht der bekannte ist oder der unbekannt ist', async () => {
    expect(await run({ prompt: 'x' }, new Map([['review', 'C:/anders/SKILL.md']])).result).toEqual({
      reason: 'unsupported'
    })
    expect(await run({ prompt: 'x' }, new Map()).result).toEqual({ reason: 'unsupported' })
  })

  it('fragt skills/list nur mit gewähltem Skill', async () => {
    const { call, result } = run({ prompt: 'x', references: [] })
    expect(await result).toEqual({ value: [{ type: 'text', text: 'x' }] })
    expect(call).not.toHaveBeenCalled()
  })
})
