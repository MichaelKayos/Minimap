import { afterEach, describe, expect, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { environments } from '@src/shared/contract/environments'
import { createDraftHandoff } from '@src/main/environment/draft-handoff'
import { createWindowScopes } from '@src/main/page/window-scope'
import { createFakeWebContents } from '../../fake-window'

function setup() {
  const source = createFakeWebContents()
  const target = createFakeWebContents()
  const other = createFakeWebContents()
  const project = { path: absolutePath('/projekt'), name: 'Projekt' }
  const registry = {
    startPage: () => source,
    environmentOf: vi.fn(() => project),
    closePage: vi.fn()
  }
  const scopes = createWindowScopes(vi.fn())
  const open = vi.fn(async () => ({ page: target, path: project.path }))
  const handoff = createDraftHandoff(open, registry, scopes.scopeOf)
  const input = { path: project.path, text: 'Auftrag' }
  const send = () => handoff.transferDraft(input, source)
  return { source, target, other, registry, scopes, open, handoff, input, send }
}

afterEach(() => {
  vi.useRealTimers()
})

describe('Übergabe des Auftrags', () => {
  it('lässt nur die Startseite senden und nur das gewählte Projekt einmal lesen und bestätigen', async () => {
    const { source, target, other, registry, open, handoff, input, send } = setup()
    expect(await handoff.transferDraft(input, other)).toBe('unavailable')
    expect(open).not.toHaveBeenCalled()
    const result = send()
    expect(await send()).toBe('busy')
    expect(target.send).toHaveBeenCalledWith(environments.draftAvailable.channel, undefined)
    expect(handoff.takeDraft(undefined, other)).toBeNull()
    registry.environmentOf.mockReturnValueOnce({ path: absolutePath('/falsch'), name: 'Falsch' })
    expect(handoff.takeDraft(undefined, target)).toBeNull()
    const draft = handoff.takeDraft(undefined, target)!
    expect(draft.text).toBe(input.text)
    expect(handoff.takeDraft(undefined, target)).toBeNull()
    const answer = { requestId: draft.requestId, accepted: true }
    expect(handoff.answerDraft(answer, other)).toBe(false)
    expect(registry.closePage).not.toHaveBeenCalled()
    expect(handoff.answerDraft(answer, target)).toBe(true)
    expect(handoff.answerDraft(answer, target)).toBe(false)
    expect(await result).toBe('accepted')
    expect(registry.closePage).toHaveBeenCalledExactlyOnceWith(source.id)
  })
  it('behält bei weiteren Entwürfen die Startseite auch nach erfolgreicher Übergabe', async () => {
    const { source, target, registry, handoff, input } = setup()
    const result = handoff.transferDraft({ ...input, keepOpen: true }, source)
    await Promise.resolve()
    const draft = handoff.takeDraft(undefined, target)!
    handoff.answerDraft({ requestId: draft.requestId, accepted: true }, target)
    expect(await result).toBe('accepted')
    expect(registry.closePage).not.toHaveBeenCalled()
  })
  it('erlaubt die erste Navigation vor der Abholung und lässt bei belegtem Entwurf die Startseite offen', async () => {
    const { target, registry, scopes, handoff, send } = setup()
    const result = send()
    await Promise.resolve()
    scopes.endScopeOf(target, 'reload')
    const draft = handoff.takeDraft(undefined, target)!
    handoff.answerDraft({ requestId: draft.requestId, accepted: false }, target)
    expect(await result).toBe('busy')
    expect(registry.closePage).not.toHaveBeenCalled()
  })
  it('verwirft eine beim Neuladen abgebrochene oder unbeantwortete Übergabe', async () => {
    vi.useFakeTimers()
    const { source, target, registry, scopes, handoff, send } = setup()
    const result = send()
    await Promise.resolve()
    const draft = handoff.takeDraft(undefined, target)!
    scopes.endScopeOf(target, 'reload')
    expect(await result).toBe('unavailable')
    const next = send()
    await Promise.resolve()
    expect(handoff.answerDraft({ requestId: draft.requestId, accepted: true }, target)).toBe(false)
    await vi.runAllTimersAsync()
    expect(await next).toBe('unavailable')
    expect(handoff.takeDraft(undefined, target)).toBeNull()
    const last = send()
    scopes.endScopeOf(source, 'reload')
    expect(await last).toBe('unavailable')
    expect(registry.closePage).not.toHaveBeenCalled()
  })
})
