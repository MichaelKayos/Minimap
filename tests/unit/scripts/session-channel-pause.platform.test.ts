/** Pause und Fortschritt des Teams über den Kanal (delivery-system/12), wo immer seine Sessions laufen. */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BRANCH, closeShop, enter, git, idOf, openShop, repo, roles, setUp } from './session-channel.testutil'

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 })

beforeEach(openShop)
afterEach(closeShop)

const team = [...roles, { id: 'inbox', name: 'Inbox', aufgabe: 'Spricht mit dem Nutzer.', anlaufstelle: true }]

interface Progress {
  pause: { von: string; grund: string } | null
  rollen: {
    id: string
    zustand: string
    anlaufstelle: boolean
    offen: { betreff: string }[]
    angenommen: { betreff: string }[]
    lieferungen: unknown[]
  }[]
}
const progressOf = async (one: Awaited<ReturnType<typeof enter>>) => {
  const found = JSON.parse((await one.call('fortschritt', '--json')).out) as Progress
  return { ...found, role: (id: string) => found.rollen.find((role) => role.id === id) }
}

it('eine Pause weckt jede wartende Rolle und steht beim Lesen zuerst; die Fortsetzung weckt wieder', async () => {
  await setUp(team)
  const inbox = await enter('inbox')
  const both = [await enter('codex-1'), await enter('codex-2')]
  const wait = () => both.map((one) => one.call('warten', '--minuten', '1', '--takt', '0.2'))
  const waiting = wait()
  expect(await inbox.call('pausieren', '--text', 'Der Nutzer sagt Pause.')).toMatchObject({ code: 0, err: '' })
  for (const { code, out } of await Promise.all(waiting)) {
    expect(code).toBe(0)
    expect(out).toMatch(/== PAUSE seit .* von inbox\n│ Der Nutzer sagt Pause\./)
    expect(out.indexOf('== PAUSE')).toBeLessThan(out.indexOf('== Neu für'))
  }
  const resting = wait()
  expect(await inbox.call('fortsetzen')).toMatchObject({ code: 0, err: '' })
  for (const { code, out } of await Promise.all(resting)) {
    expect(code).toBe(0)
    expect(out).toContain('Die Pause ist vorbei')
    expect(out).not.toContain('== PAUSE')
  }
})

it('in der Pause gibt es keine neuen Aufträge; Frage, Antwort, Lieferung und Info gehen weiter', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  const task = idOf((await lead.send('codex-1', 'auftrag', 'Lager bauen')).out)
  await lead.call('pausieren', '--text', 'Umzug')
  expect(await lead.send('codex-1', 'auftrag', 'Bon bauen')).toMatchObject({
    code: 2,
    err: expect.stringContaining('Kein neuer Auftrag in der Pause')
  })
  expect((await one.send('leitung', 'lieferung', 'Lager fertig', '--zu', task)).code).toBe(0)
  const asked = idOf((await one.send('leitung', 'frage', 'Welches Holz')).out)
  expect((await lead.send('codex-1', 'antwort', 'Buche', '--zu', asked)).code).toBe(0)
  expect((await lead.send('alle', 'info', 'Regal')).code).toBe(0)
  await lead.call('fortsetzen')
  expect((await lead.send('codex-1', 'auftrag', 'Bon bauen')).code).toBe(0)
})

it('nur Leitung und Anlaufstelle halten an und setzen fort, und nur, wenn es etwas ändert', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  expect(await one.call('pausieren', '--text', 'Ich mag nicht')).toMatchObject({
    code: 2,
    err: expect.stringContaining('nur die Leitung')
  })
  expect((await lead.call('fortsetzen')).err).toContain('pausiert nicht')
  expect((await lead.call('pausieren', '--text', 'Umzug')).code).toBe(0)
  expect((await lead.call('pausieren', '--text', 'Umzug')).err).toContain('pausiert schon')
  expect((await one.call('fortsetzen')).code).toBe(2)
  // Eine Nachricht allein hält niemanden an und hebt nichts auf.
  expect((await one.send('alle', 'weiter', 'Weiter')).err).toContain('Unbekannte Art')
})

it('der Fortschritt nennt je Rolle, ob sie arbeitet, ruht, schweigt, was offen ist und was auf den Nutzer wartet', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  await lead.send('codex-1', 'auftrag', 'Lager bauen')
  expect((await progressOf(lead)).role('codex-2')).toMatchObject({ zustand: 'schweigt, nichts offen', offen: [] })
  await lead.send('codex-2', 'auftrag', 'Bon bauen')
  await lead.send('inbox', 'frage', 'Welche Farbe')
  await one.send('leitung', 'lieferung', 'Regal fertig')
  await lead.call('pausieren', '--text', 'Umzug')
  expect((await progressOf(lead)).role('codex-1')).toMatchObject({ zustand: 'arbeitet', lieferungen: [{}] })

  await one.call('stand', '--ruht', '--text', 'Lager gesichert.')
  const found = await progressOf(lead)
  expect(found.pause).toMatchObject({ von: 'leitung', grund: 'Umzug' })
  expect(found.role('codex-1')).toMatchObject({ zustand: 'ruht', offen: [{ betreff: 'Lager bauen' }] })
  expect(found.role('codex-2')).toMatchObject({ zustand: 'kein Zeichen', offen: [{ betreff: 'Bon bauen' }] })
  expect(found.role('inbox')).toMatchObject({ zustand: 'kein Zeichen', anlaufstelle: true })
  const { out } = await lead.call('fortschritt')
  expect(out).toMatch(/Codex 1 \(codex-1\): ruht seit /)
  expect(out).toContain('- wartet auf den Nutzer: frage von leitung · Welche Farbe')
  expect(out).toContain('│ ')
})

it('wer einen Auftrag annimmt und verstummt, gibt kein Zeichen; erst eine Lieferung beendet ihn', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  /** Schiebt alles, was die Rolle gesagt hat, um einen Tag zurück. */
  const age = () => {
    git(one.cwd, 'fetch', '-q', repo, BRANCH)
    git(one.cwd, 'checkout', '-q', '--detach', 'FETCH_HEAD')
    const folder = join(one.cwd, 'kanal', 'nachrichten')
    for (const name of readdirSync(folder)) {
      const text = readFileSync(join(folder, name), 'utf8')
      if (text.includes('von: codex-1'))
        writeFileSync(join(folder, name), text.replace(/^zeit: .*$/m, 'zeit: 2026-01-01T00:00:00.000Z'))
    }
    git(one.cwd, 'commit', '-q', '-am', 'älter')
    git(one.cwd, 'push', '-q', repo, `HEAD:refs/heads/${BRANCH}`)
  }
  const task = idOf((await lead.send('codex-1', 'auftrag', 'Lager bauen')).out)
  await one.send('leitung', 'antwort', 'Übernommen', '--zu', task)
  age()
  const silent = { zustand: 'kein Zeichen', offen: [], angenommen: [{ betreff: 'Lager bauen' }] }
  expect((await progressOf(lead)).role('codex-1')).toMatchObject(silent)
  expect((await lead.call('fortschritt')).out).toContain(
    '- beantwortet, nicht geliefert: auftrag von leitung · Lager bauen'
  )
  await one.send('leitung', 'lieferung', 'Lager fertig', '--zu', task)
  age()
  expect((await progressOf(lead)).role('codex-1')).toMatchObject({ zustand: 'schweigt, nichts offen', angenommen: [] })
})

it('„ruht“ gilt nur in der Pause, in der es gemeldet wurde', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  const rest = () => one.call('stand', '--ruht', '--text', 'Gesichert.')
  const state = async () => (await progressOf(lead)).role('codex-1')?.zustand
  expect((await rest()).err).toContain('pausiert nicht')
  await lead.call('pausieren', '--text', 'Erste')
  expect((await rest()).code).toBe(0)
  expect(await state()).toBe('ruht')
  await lead.call('fortsetzen')
  expect(await state()).toBe('arbeitet')
  await lead.call('pausieren', '--text', 'Zweite')
  expect(await state()).toBe('arbeitet')
  await rest()
  expect(await state()).toBe('ruht')
  await one.call('stand', '--text', 'ruht nicht mehr, baut')
  expect(await state()).toBe('arbeitet')
})

it('zeigt keine Steuerzeichen vom Branch, zählt keine Zeit aus der Zukunft und verlangt ein klares Recht', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  git(one.cwd, 'fetch', '-q', repo, BRANCH)
  git(one.cwd, 'checkout', '-q', '--detach', 'FETCH_HEAD')
  const head = 'von: codex-2\nan: leitung\nart: frage\nbetreff: Holz\r\u001B[2KPause\nzeit: 9999-01-01T00:00:00.000Z'
  const file = join(one.cwd, 'kanal', 'nachrichten', '20261228T000000-codex-2-holz-abcdef.md')
  writeFileSync(file, `---\n${head}\n---\n\nText\r\u001B[2Kanders\n`)
  git(one.cwd, 'add', '-A')
  git(one.cwd, 'commit', '-q', '-m', 'fremd')
  git(one.cwd, 'push', '-q', repo, `HEAD:refs/heads/${BRANCH}`)
  const { out } = await lead.call('lesen')
  expect(out).toContain('Holz')
  for (const sign of ['\r', '\u001B']) expect(out).not.toContain(sign)
  expect((await progressOf(lead)).role('codex-2')).toMatchObject({ zustand: 'schweigt, nichts offen' })
  expect((await setUp([...roles, { ...team[3], anlaufstelle: 'false' }])).err).toContain('anlaufstelle')
})

it('ein beschädigter Eintrag gilt als Pause; ohne Eintrag läuft ein Kanal wie bisher', async () => {
  await setUp(roles)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  expect((await one.call('lesen')).out).not.toContain('PAUSE')
  expect((await progressOf(lead)).pause).toBeNull()

  git(one.cwd, 'fetch', '-q', repo, BRANCH)
  git(one.cwd, 'checkout', '-q', '--detach', 'FETCH_HEAD')
  writeFileSync(join(one.cwd, 'kanal', 'pause.json'), '{"pausiert": tr')
  git(one.cwd, 'add', '-A')
  git(one.cwd, 'commit', '-q', '-m', 'fremd')
  git(one.cwd, 'push', '-q', repo, `HEAD:refs/heads/${BRANCH}`)
  expect((await one.call('lesen')).out).toContain('== PAUSE, von unbekannt')
  expect((await lead.send('codex-1', 'auftrag', 'Lager bauen')).code).toBe(2)
  expect(await lead.call('fortsetzen')).toMatchObject({ code: 0, err: '' })
  expect((await lead.send('codex-1', 'auftrag', 'Lager bauen')).code).toBe(0)
})
