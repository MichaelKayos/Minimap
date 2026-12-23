/**
 * Die Tokens je Session (`src/main/agent-api/callers-session-tokens.ts`, agenten-zugriff/15): Bindung, Wechsel und
 * Ende einer Session, die begrenzte Menge der beendeten Tokens.
 */
import { describe, expect, it } from 'vitest'
import { createSessionTokens } from '@src/main/agent-api/callers-session-tokens'
import type { AgentId } from '@src/shared/agent-api/caller'
import type { AbsolutePath, SessionId } from '@src/shared/brands'

const agentId = 'minimap' as AgentId
const environment = '/u/projekt' as AbsolutePath
const session = (id: string) => id as SessionId

/** Je Aufruf ein anderer gültiger Rumpf aus 43 Zeichen. */
function counter() {
  let next = 0
  return () => String(next++).padStart(43, '0')
}

describe('createSessionTokens', () => {
  it('erkennt ein vergebenes Token mit seiner Bindung, ein falsch geformtes nicht', () => {
    const tokens = createSessionTokens(counter())
    const issued = tokens.issue({ agentId, environment, sessionId: session('s-1') })
    expect(tokens.recognize(issued.token)).toEqual({ agentId, environment, sessionId: 's-1' })
    expect(tokens.recognize('mma_kurz')).toBeUndefined()
    expect(tokens.ended('mma_kurz')).toBe(false)
  })

  it('ein neues Token derselben Session beendet das alte; ein zweites end schadet nicht', () => {
    const tokens = createSessionTokens(counter())
    const first = tokens.issue({ agentId, environment, sessionId: session('s-1') })
    const second = tokens.issue({ agentId, environment, sessionId: session('s-1') })
    expect(tokens.recognize(first.token)).toBeUndefined()
    expect(tokens.ended(first.token)).toBe(true)
    first.end()
    expect(tokens.recognize(second.token)).toBeDefined()
    second.end()
    second.end()
    expect(tokens.ended(second.token)).toBe(true)
  })

  it('nach 4096 beendeten Tokens fällt das älteste heraus und gilt als unbekannt', () => {
    const tokens = createSessionTokens(counter())
    const oldest = tokens.issue({ agentId, environment })
    oldest.end()
    for (let index = 0; index < 4096; index += 1) tokens.issue({ agentId, environment }).end()
    expect(tokens.ended(oldest.token)).toBe(false)
    expect(tokens.recognize(oldest.token)).toBeUndefined()
  })

  it('dispose: kein Token gilt mehr', () => {
    const tokens = createSessionTokens(counter())
    const issued = tokens.issue({ agentId, environment })
    tokens.dispose()
    expect(tokens.recognize(issued.token)).toBeUndefined()
  })
})
