/** Kommt ein Push an, aber seine Bestätigung nicht, schreibt der Kanal nichts doppelt (delivery-system/34). */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BRANCH, closeShop, enter, env, git, lostPush, openShop, repo, setUp } from './session-channel.testutil'

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 })

beforeEach(openShop)
afterEach(closeShop)

const dokumente = [{ name: 'IDEEN.md', besitzer: 'alle', zweck: 'Verbesserungen.' }]

async function whileLosing<T>(how: Parameters<typeof lostPush>[0], work: () => Promise<T>) {
  const path = env['PATH']
  env['PATH'] = lostPush(how)
  return work().finally(() => (env['PATH'] = path))
}

// Gestellt mit einem Shell-Skript wie bei den Sperren in `session-channel.platform.test.ts`.
describe.skipIf(process.platform === 'win32')('die Verbindung reißt nach dem Push ab', () => {
  it.each([
    ['und niemand schrieb danach', {}],
    ['und jemand schrieb gleich danach', { followed: true }],
    ['und Git ist beim Nachsehen kurz gesperrt', { followed: true, locked: true }]
  ])('%s: Ein Eintrag steht einmal im Dokument', async (_, how) => {
    await setUp(undefined, { dokumente })
    const one = await enter('codex-1')
    const add = () => one.call('dokument', '--name', 'IDEEN.md', '--anhaengen', '--text', 'Regal')
    expect(await whileLosing(how, add)).toMatchObject({ code: 0, err: '' })
    git(one.cwd, 'fetch', '-q', repo, BRANCH)
    expect(git(one.cwd, 'show', 'FETCH_HEAD:kanal/dokumente/IDEEN.md').match(/Regal/g)).toHaveLength(1)
  })

  it('die eigene Pause gilt als gesetzt', async () => {
    await setUp()
    const lead = await enter('leitung')
    const ran = await whileLosing({}, () => lead.call('pausieren', '--text', 'Der Nutzer sagt Pause.'))
    expect(ran).toMatchObject({ code: 0, err: '' })
    expect((await lead.call('lesen')).out).toContain('PAUSE')
  })

  it('bleibt auch das Netz weg, nennt der Befehl den Weg zur eigenen Nachricht', async () => {
    await setUp()
    const one = await enter('codex-1')
    const ran = await whileLosing({ offline: true }, () => one.send('leitung', 'info', 'Hallo'))
    expect(ran).toMatchObject({ code: 2, err: expect.stringContaining('Ungewiss, ob es ankam') })
    const [, id = 'fehlt'] = /zeigen --id ([\w-]+)/.exec(ran.err) ?? []
    expect((await one.call('zeigen', '--id', id)).out).toContain('Text zu Hallo')
  })

  it('ungewiss ist es auch, wenn der Push noch unterwegs sein kann', async () => {
    await setUp(undefined, { dokumente })
    const one = await enter('codex-1')
    const add = () => one.call('dokument', '--name', 'IDEEN.md', '--anhaengen', '--text', 'Regal')
    const ran = await whileLosing({ arrives: false }, add)
    expect(ran).toMatchObject({ code: 2, err: expect.stringContaining('Ungewiss, ob es ankam') })
    expect(ran.err).toContain('dokument --name IDEEN.md')
  })

  it.each([
    ['403', 'Nicht gesendet', 'error: RPC failed; HTTP 403 send-pack: unexpected disconnect'],
    ['413', 'Nicht gesendet', 'error: RPC failed; HTTP 413 fatal: the remote end hung up unexpectedly'],
    ['429', 'Nicht gesendet', 'error: RPC failed; HTTP 429 fatal: the remote end hung up unexpectedly'],
    ['408', 'Ungewiss', 'error: RPC failed; HTTP 408 fatal: the remote end hung up unexpectedly'],
    ['ein Name', 'Ungewiss', 'fatal: https://example.com/kim/access-denied/: the remote end hung up unexpectedly']
  ])('unterscheidet Ablehnung und Abbruch: %s', async (_, verdict, message) => {
    await setUp()
    const one = await enter('codex-1')
    const ran = await whileLosing({ arrives: false, message }, () => one.send('leitung', 'info', 'Hallo'))
    expect(ran).toMatchObject({ code: 2, err: expect.stringContaining(verdict) })
  })

  it('fragt Git immer auf Englisch, denn an den Meldungen hängt der neue Versuch', async () => {
    await setUp()
    const one = await enter('codex-1')
    const before = { lang: env['LANGUAGE'], all: env['LC_ALL'] }
    Object.assign(env, { LANGUAGE: 'de', LC_ALL: 'de_DE.UTF-8' })
    const ran = await whileLosing({ arrives: false, message: 'Sprache: $LC_ALL' }, () =>
      one.send('leitung', 'info', 'Hallo')
    ).finally(() => Object.assign(env, { LANGUAGE: before.lang ?? '', LC_ALL: before.all ?? '' }))
    expect(ran.err).toContain('Sprache: C')
  })
})
