/**
 * Die Einzelheit einer Ablehnung auf dem Draht (agenten-zugriff/30): Hülle, Tür, MCP und CLI reichen sie durch, und
 * jede Seite bleibt mit einer Gegenseite von 1.1 (ohne `detail`) und mit einer neueren lesbar.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { cliOutput, cliWordsOf } from '@src/shared/agent-api/cli-face'
import {
  answerOfDoorReply,
  doorReplyOf,
  doorReplyOfAsked,
  envelopeOfReply,
  refusedReply
} from '@src/shared/agent-api/door-frames'
import { AGENT_API_VERSION } from '@src/shared/agent-api/define-operation'
import { agentApiReply, envelopeOf } from '@src/shared/agent-api/mcp-face'
import type { RefusalDetail } from '@src/shared/agent-api/refusal-detail'
import { MCP_REPLY_MAX_BYTES } from '@src/shared/mcp/tool-content'
import { peek } from '@tests/support/agent-api-example'

const detail: RefusalDetail = {
  path: '/content/title',
  rule: 'too_long',
  docs: 'quick/report',
  check: { checks: [{ check: 'paths', status: 'failed' }], findings: [] }
}
const refused = { reason: 'invalid-input', detail }
const words = cliWordsOf('de')
const overTheWire = (value: unknown): unknown => JSON.parse(JSON.stringify(value))

/** Das Antwortschema der Fassung 1.1, eingefroren: So liest eine ältere CLI. */
const refusalOf11 = v.object({
  apiVersion: v.string(),
  ok: v.literal(false),
  reason: v.pipe(v.string(), v.maxLength(128))
})

describe('Einzelheit einer Ablehnung (agenten-zugriff/30)', () => {
  it('MCP: in der Hülle und im Text, und das Schema der Hülle nimmt sie an', () => {
    const reply = agentApiReply(refused)
    expect(reply.structured).toEqual({ apiVersion: AGENT_API_VERSION, ok: false, ...refused })
    expect(reply.text).toBe(`refused: invalid-input ${JSON.stringify(detail)}`)
    const read = v.parse(envelopeOf(peek), reply.structured)
    expect(read).toEqual(reply.structured)
  })

  it('Tür: hin und zurück unverändert, auch in der Hülle für --json', () => {
    const reply = doorReplyOfAsked({ reply: overTheWire(doorReplyOf(refused)) })
    expect(answerOfDoorReply(reply)).toEqual(refused)
    expect(envelopeOfReply(reply)).toEqual({ apiVersion: AGENT_API_VERSION, ok: false, ...refused })
  })

  it('CLI: mit --json die Hülle, sonst je Feld eine Zeile nach dem Wort', () => {
    const reply = doorReplyOf(refused)
    expect(JSON.parse(String(cliOutput(reply, true, words).stdout))).toMatchObject(refused)
    expect(cliOutput(reply, false, words).stderr.split('\n').slice(1)).toEqual([
      '  path: /content/title',
      '  rule: too_long',
      '  docs: quick/report',
      `  check: ${JSON.stringify(detail.check)}`,
      ''
    ])
  })

  it('ohne Einzelheit bleibt jede Form wie bisher', () => {
    expect(doorReplyOf({ reason: 'no-window' })).toEqual(refusedReply('no-window'))
    expect(refusedReply('no-window')).not.toHaveProperty('detail')
    expect(agentApiReply({ reason: 'no-window' }).text).toBe('refused: no-window')
  })

  it('eine CLI der Fassung 1.1 liest die neue Antwort', () => {
    expect(v.parse(refusalOf11, overTheWire(doorReplyOf(refused)))).toMatchObject({ reason: 'invalid-input' })
  })

  it('die Antwort einer App der Fassung 1.1 bleibt lesbar', () => {
    const old = { apiVersion: '1.1', ok: false, reason: 'no-window' }
    expect(doorReplyOfAsked({ reply: old })).toEqual(old)
  })

  it('was eine neuere App anders nennt, fällt einzeln weg; der Grund bleibt', () => {
    const newer = (given: unknown) =>
      doorReplyOfAsked({ reply: { apiVersion: '1.9', ok: false, reason: 'invalid-input', detail: given } })
    expect(newer({ path: '/a', rule: 'ganz_neu', extra: 1 })).toMatchObject({
      reason: 'invalid-input',
      detail: { path: '/a' }
    })
    for (const unreadable of ['text', 7, null, [], { rule: 'ganz_neu' }, { path: 'x'.repeat(5000) }]) {
      const read = newer(unreadable)
      expect(read).toMatchObject({ ok: false, reason: 'invalid-input' })
      expect(read).not.toHaveProperty('detail')
    }
  })

  it('macht die Einzelheit die Antwort zu groß, bleibt der Grund allein', () => {
    const big = { ...detail, path: 'x'.repeat(MCP_REPLY_MAX_BYTES) }
    expect(agentApiReply({ reason: 'invalid-input', detail: big }).structured).toEqual({
      apiVersion: AGENT_API_VERSION,
      ok: false,
      reason: 'invalid-input'
    })
  })
})
