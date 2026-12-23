/**
 * `dev_refresh` und die Übernahme einer neuen Fassung (agent-driven-interactions/63) am echten Gateway mit echten
 * Prüftab-Freigaben und dem Fake-Host: Prüftab `c1`, Nutzeransicht `u1`. Die Nutzeransicht lädt nie mit; eine
 * ungültige Fassung, ein Ladefehler, ein Versionswechsel und ein Widerruf lassen die letzte gültige Fassung stehen.
 * Nur isolierte Testdaten.
 */
import { describe, expect, it, vi } from 'vitest'
import { sourceStamp } from '@src/main/studio/dev-refresh'
import type { AbsolutePath } from '@src/shared/brands'
import { checkStack, PROTO } from '@tests/fakes/check-stack'
import { sid } from '../../../fakes/session-id'

const env = 'C:\\projekt' as AbsolutePath
const session = sid('11111111-1111-4111-8111-111111111111')
const task = 'ho-01m9j8wh4r6m9wcn36'

/** Was die Nutzeransicht vom Host bekam: nichts außer Öffnen und Platzieren. */
const userCalls = (calls: readonly string[]) => calls.filter((call) => / u1\b/.test(call) && !call.startsWith('open'))

describe('dev_refresh: neue Fassung nur im Prüftab (agent-driven-interactions/63)', () => {
  it('Nur beobachten lädt nicht neu; Lesen und testen zeigt die neue Fassung im Prüftab, die Nutzeransicht bleibt', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('observe')
    expect(await call('dev_refresh')).toEqual({ id: 1, reason: 'outside-scope' })
    stack.approve('test')
    await call('check_snapshot')
    stack.setStamp('sha-2')
    expect(await call('dev_refresh')).toEqual({
      id: 1,
      ok: true,
      result: {
        version: 2,
        previous: 1,
        shown: 1,
        stamp: 'sha-2',
        check: 'loaded',
        limits: ['entry-file-only', 'no-evidence-yet']
      }
    })
    expect(stack.host.calls).toContain('navigate c1 reload')
    expect(userCalls(stack.host.calls)).toEqual([])
    expect(stack.announced).toEqual([{ pageId: 1, prototypeId: PROTO, version: 2 }])
    // Ein neuer Stand entwertet die alten Verweise, ohne Eingabe in die Seite.
    expect(await call('check_click', { ref: '1:1' })).toMatchObject({ result: { failed: 'stale-document' } })
    expect(stack.inputs()).toEqual([])
  })

  it('Belege tragen die Fassung, in der sie entstanden', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('test')
    await call('check_expect', { kind: 'visible', name: 'Speichern', task })
    stack.setStamp('sha-2')
    await call('dev_refresh')
    await call('check_expect', { kind: 'visible', name: 'Speichern', task })
    const versions = stack.recordCheck.mock.calls.map(([, , , at]) => (at as { version: number }).version)
    expect(versions).toEqual([1, 2])
  })

  it('eine Dev-URL hat keinen festhaltbaren Stand: Das Ergebnis nennt die fehlende Versionsbindung', async () => {
    const stack = await checkStack(session, env)
    const { call } = await stack.start()
    stack.approve('test')
    expect(await call('dev_refresh')).toMatchObject({
      result: { version: 2, stamp: null, limits: ['unpinned-source', 'no-evidence-yet'] }
    })
  })

  it('gleiche Einstiegsdatei: trotzdem eine neue Fassung, denn CSS und Skripte haben keinen Stand', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    await call('dev_refresh')
    expect(await call('dev_refresh')).toMatchObject({ result: { version: 3, previous: 2, sameEntry: true } })
    expect(stack.announced.map(({ version }) => version)).toEqual([2, 3])
  })
})

describe('dev_refresh: die letzte gültige Fassung bleibt (agent-driven-interactions/63)', () => {
  it('ungültige Fassung (Quelle nicht lesbar): kein Neuladen, Ergebnis nennt die geprüfte Fassung und die Grenzen', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('test')
    stack.setStamp(undefined)
    expect(await call('dev_refresh')).toEqual({
      id: 1,
      ok: true,
      result: { failed: 'invalid-version', version: 1, check: 'kept', limits: ['entry-file-only', 'no-evidence-yet'] }
    })
    expect(stack.host.calls).not.toContain('navigate c1 reload')
    expect(stack.announced).toEqual([])
    expect(userCalls(stack.host.calls)).toEqual([])
  })

  it('Ladefehler: Fassung bleibt, die Nutzeransicht ebenso', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call, grant } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    stack.host.reject((address) => address.isolation === 'c1', 'failed')
    expect(await call('dev_refresh')).toMatchObject({
      result: { failed: 'load-failed', version: 1, check: 'unsettled' }
    })
    expect(stack.versions.checked(`${grant.id}\u0000${PROTO}`).version).toBe(1)
    expect(stack.announced).toEqual([])
    expect(userCalls(stack.host.calls)).toEqual([])
  })

  it('konkurrierender Versionswechsel: gegen die Erwartung und während des Ladens', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    expect(await call('dev_refresh', { expect: 3 })).toMatchObject({
      result: { failed: 'version-changed', version: 1, check: 'kept' }
    })
    expect(stack.host.calls).not.toContain('navigate c1 reload')
    stack.onReload(() => stack.setStamp('sha-3'))
    // Der Prüftab lud schon neu: Er zeigt nicht mehr sicher die geprüfte Fassung (A8).
    expect(await call('dev_refresh', { expect: 1 })).toMatchObject({
      result: { failed: 'version-changed', version: 1, check: 'unsettled' }
    })
    expect(stack.announced).toEqual([])
  })

  it('Widerruf während des Ladens: kein Ergebnis, keine neue Fassung, die Nutzeransicht bleibt', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    stack.onReload(() => stack.approvals.revoke(stack.owner))
    expect(await call('dev_refresh')).toEqual({ id: 1, reason: 'approval-revoked' })
    expect(stack.announced).toEqual([])
    expect(userCalls(stack.host.calls)).toEqual([])
  })
})

describe('Belege nach gescheitertem Neuladen (agent-driven-interactions/63)', () => {
  const versionsOf = (stack: Awaited<ReturnType<typeof checkStack>>) =>
    stack.recordCheck.mock.calls.map(([, , , at]) => (at as { version?: number } | undefined)?.version)

  it('nach Ladefehler, Wechsel während des Ladens oder Widerruf trägt kein Beleg die alte Fassung, bis eine gültige kommt', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    stack.onReload(() => stack.setStamp('sha-3'))
    expect(await call('dev_refresh')).toMatchObject({ result: { failed: 'version-changed', version: 1 } })
    await call('check_expect', { kind: 'visible', name: 'Speichern', task })
    expect(versionsOf(stack)).toEqual([undefined])
    stack.onReload(() => {})
    expect(await call('dev_refresh')).toMatchObject({ result: { version: 2 } })
    await call('check_expect', { kind: 'visible', name: 'Speichern', task })
    expect(versionsOf(stack)).toEqual([undefined, 2])
    stack.host.reject((address) => address.isolation === 'c1', 'failed')
    expect(await call('dev_refresh')).toMatchObject({ result: { failed: 'load-failed', version: 2 } })
    await call('check_expect', { kind: 'visible', name: 'Speichern', task })
    expect(versionsOf(stack)).toEqual([undefined, 2, undefined])
  })

  it('Widerruf nach dem Laden: Die neue Freigabe belegt die alte Fassung nicht', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    stack.onReload(() => stack.approvals.revoke(stack.owner))
    await call('dev_refresh')
    stack.onReload(() => {})
    stack.approve('test')
    await call('check_expect', { kind: 'visible', name: 'Speichern', task })
    expect(versionsOf(stack)).toEqual([undefined])
  })
})

describe('Übernahme in die Nutzeransicht (agent-driven-interactions/63)', () => {
  it('nur die geprüfte Fassung mit unverändertem Stand; danach gilt sie für die Nutzeransicht', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call, grant } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    await call('dev_refresh')
    const key = `${grant.id}\u0000${PROTO}`
    expect(await stack.approvals.adopt(stack.owner, PROTO, 1)).toEqual({ reason: 'changed' })
    stack.setStamp('sha-3')
    expect(await stack.approvals.adopt(stack.owner, PROTO, 2)).toEqual({ reason: 'changed' })
    expect(stack.versions.shown(key)).toBe(1)
    stack.setStamp('sha-2')
    expect(await stack.approvals.adopt(stack.owner, PROTO, 2)).toEqual({ ok: true })
    expect(stack.versions.shown(key)).toBe(2)
    expect(await stack.approvals.adopt(stack.owner, 'pr-01m9fht620fjwa6c2w', 2)).toEqual({ reason: 'unknown' })
  })

  it('eine neue Fassung während der Standprüfung der Übernahme: changed, nicht übernommen (A10)', async () => {
    const stack = await checkStack(session, env, { source: 'file' })
    const { call, grant } = await stack.start()
    stack.approve('test')
    stack.setStamp('sha-2')
    await call('dev_refresh')
    let open!: () => void
    stack.holdNextStamp(new Promise<void>((resolve) => (open = resolve)))
    const adopting = stack.approvals.adopt(stack.owner, PROTO, 2)
    // Nur ein Stil änderte sich: gleiche Einstiegsdatei, trotzdem Fassung 3.
    expect(await call('dev_refresh')).toMatchObject({ result: { version: 3, sameEntry: true } })
    open()
    expect(await adopting).toEqual({ reason: 'changed' })
    expect(stack.versions.shown(`${grant.id}\u0000${PROTO}`)).toBe(1)
  })
})

describe('Stand der Quelle (agent-driven-interactions/63)', () => {
  it('Datei: Stand der Einstiegsdatei unter der geladenen Wurzel; Dev-URL: keiner; nicht lesbar: undefined', async () => {
    const readText = vi.fn(async (_root: AbsolutePath, entry: string) =>
      entry === 'proto/index.html' ? { text: '<h1>', version: 'sha-a' } : { reason: 'missing' as const }
    )
    const files = { readText } as never
    const file = { kind: 'file', path: 'proto/index.html' } as const
    expect(await sourceStamp(files, { tabId: 'c1', source: file, root: env })).toBe('sha-a')
    expect(readText).toHaveBeenCalledWith(env, 'proto/index.html')
    expect(await sourceStamp(files, { tabId: 'c1', source: { kind: 'file', path: 'weg.html' }, root: env })).toBe(
      undefined
    )
    expect(await sourceStamp(files, { tabId: 'c1', source: file, root: undefined })).toBe(undefined)
    expect(
      await sourceStamp(files, {
        tabId: 'c1',
        source: { kind: 'url', origin: 'http://localhost:5173', route: '/' },
        root: undefined
      })
    ).toBe(null)
    expect(await sourceStamp(files, { tabId: 'c1', source: undefined, root: env })).toBe(undefined)
  })
})
