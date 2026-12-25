import { readFileSync, writeFileSync } from 'node:fs'
import { toJsonSchema } from '@valibot/to-json-schema'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { readMessage, readThread, readDocument } from '@src/main/agent-inbox/markdown'
import { readProfile } from '@src/shared/agent-profiles/read'
import { inboxProtocolV2 } from '@src/shared/agent-inbox/protocol'

const fixture = (name: string) => readFileSync(`fixtures/agent-inbox/${name}`, 'utf8')
const source = fixture('v2/message.md')
const profile = fixture('v2/profile.md')

describe('Dateivertrag V2', () => {
  it('liest die ursprünglichen Dokumente und die Beispiele aus dem Vertrag', () => {
    const base = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
    expect(readThread(fixture(base + '/thread.md'))).toMatchObject({ id: base })
    expect(readMessage(fixture(base + '/f5163bae-6909-43bd-bcd1-b8d667981722.md'))).toMatchObject({ threadId: base })
    expect(readThread(fixture('v2/thread.md'))).toMatchObject({ schemaVersion: 2, lifecycle: 'open' })
    expect(readMessage(source)).toMatchObject({ schemaVersion: 2, context: { branch: 'feature/recovery' } })
    expect(readProfile(profile)).toMatchObject({ schemaVersion: 2, capabilities: ['review', 'architecture'] })
  })
  it('erhält fremde Felder und bewahrt die Trennung von Postfach und ausführbarem Profil', () => {
    expect(readDocument('message', source.replace('context:', 'extension: Wert\ncontext:'))).toMatchObject({
      data: { extension: 'Wert' }
    })
    expect(readProfile(profile.replace('claude-code', 'mailbox'))).toMatchObject({
      provider: 'mailbox',
      activation: 'disabled'
    })
    expect(readProfile(profile.replace('addressed', 'unknown'))).toEqual({ reason: 'invalid-fields' })
    expect(readProfile(profile.replace('schema_version: 2', 'schema_version: 3'))).toEqual({
      reason: 'unsupported-version'
    })
    expect(readMessage(source + 'ä'.repeat(33000))).toEqual({ reason: 'too-large' })
    expect(readMessage(source.replace('branch: feature/recovery', 'artifacts: [../außen]'))).toHaveProperty('reason')
  })
  it('erlaubt für ask_human nur gültige Aktionskennungen im strikten Beleg', () => {
    const id = 'c7214167-1c9a-4203-8f5c-f945d169af2d'
    const value = { thread_id: id, message_id: id, action_id: id, published: true, deliveries: [] }
    expect(v.is(inboxProtocolV2.receipt, { value })).toBe(true)
    expect(v.is(inboxProtocolV2.receipt, { value: { ...value, action_id: '?' } })).toBe(false)
    expect(v.is(inboxProtocolV2.receipt, { value: { ...value, extension: '?' } })).toBe(false)
  })
  it('prüft Belege und Ergebnisse mit den Schemas, die den JSON-Vertrag erzeugen', () => {
    for (const name of ['receipt', 'result'] as const) {
      const sample: unknown = JSON.parse(fixture('v2/' + name + '.json'))
      expect(v.is(inboxProtocolV2[name], sample)).toBe(true)
      expect(v.is(inboxProtocolV2[name], { reason: 'conflict' })).toBe(true)
      expect(v.is(inboxProtocolV2[name], { reason: 'Freitext' })).toBe(false)
    }
    for (const [key, schema] of Object.entries(inboxProtocolV2)) {
      const json = toJsonSchema(schema, { typeMode: 'input', errorMode: 'throw', ignoreActions: ['trim', 'check'] })
      const name = 'v2/' + key + '.schema.json'
      if (process.env['INBOX_SCHEMAS'] === '1')
        writeFileSync('fixtures/agent-inbox/' + name, JSON.stringify(json, null, 2) + '\n')
      expect(JSON.parse(fixture(name))).toEqual(json)
    }
  })
})
