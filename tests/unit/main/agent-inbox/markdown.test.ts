import { describe, expect, it } from 'vitest'
import { readMessage, readThread } from '@src/main/agent-inbox/markdown'
import { readProfile } from '@src/shared/agent-profiles/read'

const timestamp = '2026-12-11T10:00:00Z'
const threadId = 'ce5e6404-bd3a-49fd-ae35-140fc9919d6c'
const messageId = '5c4eedad-4d24-42b7-a205-d609c7c24b78'
const source = (head: string, body = 'Test') => `---\n${head}\n---\n${body}\n`
const thread = `schema_version: 1
id: ${threadId}
title: Review
created_at: ${timestamp}
created_by: human:owner
participants: [human:owner, agent:reviewer]
references:
  - kind: epic
    id: agentic-development
  - kind: feature
    path: .scratch/sessions/spec.md
  - kind: ticket
    path: .scratch/sessions/issues/01-sessions.md`
const message = `schema_version: 1
id: ${messageId}
thread_id: ${threadId}
created_at: ${timestamp}
from: human:owner
to: [agent:reviewer]
kind: question
correlation_id: ${messageId}
expects_response: true`

describe('Dateivertrag der Inbox', () => {
  it('liest YAML-Referenzen und verwendet sichere Vorgaben für optionale Chat-Felder', () => {
    expect(readThread(source(thread + '\nmode: falsch\nlifecycle: falsch'))).toMatchObject({
      id: threadId,
      mode: 'addressed',
      lifecycle: 'open',
      references: [
        { kind: 'epic', id: 'agentic-development' },
        { kind: 'feature', path: '.scratch/sessions/spec.md' },
        { kind: 'ticket', path: '.scratch/sessions/issues/01-sessions.md' }
      ]
    })
  })

  it('erkennt eine neue Schemaversion sowie mehrdeutiges YAML', () => {
    expect(readMessage(source(message.replace('schema_version: 1', 'schema_version: 3')))).toEqual({
      reason: 'unsupported-version'
    })
    expect(readMessage(source(message + '\nexpects_response: false'))).toEqual({ reason: 'invalid-frontmatter' })
    expect(readThread(source(thread + '\na: &anchor [eins]\nb: *anchor'))).toEqual({ reason: 'invalid-frontmatter' })
  })

  // `id` allein las schon die Fassung vor diesem Feld: Eine ältere Version der App behält die Nachricht.
  it('liest eine dringende Nachricht und eine mit unbekannter Priorität', () => {
    expect(readMessage(source(message + '\npriority: urgent'))).toMatchObject({ id: messageId, priority: 'urgent' })
    const unknown = readMessage(source(message + '\npriority: sofort'))
    expect(unknown).toMatchObject({ id: messageId })
    expect(unknown).toHaveProperty('priority', undefined)
  })

  it('liest einen explizit adressierten Empfänger und weist Systemabsender zurück', () => {
    expect(readMessage(source(message))).toMatchObject({
      id: messageId,
      threadId,
      from: 'human:owner',
      to: ['agent:reviewer'],
      expectsResponse: true
    })
    expect(readMessage(source(message.replace('from: human:owner', 'from: system:owner')))).toEqual({
      reason: 'invalid-fields'
    })
    expect(readMessage(source(message.replace('to: [agent:reviewer]', 'to: ["@all"]')))).toEqual({
      reason: 'invalid-fields'
    })
  })

  it('prüft Abschnitte und Quelle der Übergabe und ignoriert Überschriften in Codeblöcken', () => {
    const handoff = message.replace('kind: question', 'kind: handoff')
    const body = [
      '## Ziel',
      'Prüfung',
      '## Kontext und getroffene Entscheidungen',
      'Keine',
      '## Geänderte Artefakte',
      'Keine',
      '## Offene Fragen',
      'Keine',
      '## Nächster Schritt',
      'Antworten'
    ].join('\n')
    expect(
      readMessage(source(handoff + '\nreferences: [{ kind: ticket, path: .scratch/beispiel.md }]', body))
    ).toMatchObject({ kind: 'handoff' })
    expect(readMessage(source(handoff, body))).toEqual({ reason: 'invalid-fields' })
    const sourced = body + '\n## Quelle\nAuftrag aus dem Projekt'
    expect(readMessage(source(handoff, sourced))).toMatchObject({ kind: 'handoff' })
    expect(readMessage(source(handoff, sourced.replace('## Offene Fragen\nKeine\n', '')))).toEqual({
      reason: 'invalid-fields'
    })
    expect(readMessage(source(handoff, '~~~markdown\n' + sourced + '\n~~~'))).toEqual({ reason: 'invalid-fields' })
    expect(readMessage(source(handoff, sourced + '\n## Goal\nDoppelt'))).toEqual({ reason: 'invalid-fields' })
  })

  it('weist unsichere Referenzen zurück und begrenzt Profile mit ungültigen Rechten', () => {
    expect(readThread(source(thread.replace('.scratch/sessions/spec.md', '../spec.md')))).toEqual({
      reason: 'unsafe-reference'
    })
    expect(readThread(source(thread.replace('.scratch/sessions/spec.md', 'C:/outside/spec.md')))).toEqual({
      reason: 'unsafe-reference'
    })
    expect(
      readProfile(source('schema_version: 1\nid: reviewer\nname: Prüfung\ncapability_profile: all'))
    ).toMatchObject({
      id: 'reviewer',
      capabilityProfile: 'read-only',
      activation: 'manual'
    })
  })
})
