/** Das Dashboard aus dem Kanal (delivery-system/21): gleicher Commit, gleiche Seite, und fremder Text bleibt Text. */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Window } from 'happy-dom'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  BRANCH,
  SCRIPT,
  closeShop,
  enter,
  env,
  git,
  idOf,
  openShop,
  roles,
  root,
  run,
  setUp
} from './session-channel.testutil'

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 })

beforeEach(openShop)
afterEach(closeShop)

const team = [...roles, { id: 'inbox', name: 'Inbox', aufgabe: 'Spricht mit dem Nutzer.', anlaufstelle: true }]
const decisions = {
  dokumente: [{ name: 'ENTSCHEIDUNGEN.md', besitzer: 'inbox', zweck: 'Was der Nutzer entschieden hat.' }]
}
type Session = Awaited<ReturnType<typeof enter>>

async function build(one: Session, ...args: string[]) {
  const file = join(root, 'seite.html')
  const ran = await run(one.cwd, join(dirname(SCRIPT), 'dashboard.mjs'), '--aus', file, ...args)
  expect(ran).toMatchObject({ code: 0, err: '' })
  const html = readFileSync(file, 'utf8')
  const window = new Window()
  const page = new window.DOMParser().parseFromString(html, 'text/html')
  const text = (selector: string) =>
    [...page.querySelectorAll(selector)].map((found) => found.textContent.replaceAll(/\s+/g, ' ').trim())
  return { html, page, text, commit: /Commit (\w{40})/.exec(ran.out)?.[1] ?? '' }
}

it('derselbe Commit ergibt dieselbe Seite, auch nachdem der Kanal weitergegangen ist', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  await lead.send('codex-1', 'auftrag', 'Lager bauen')
  const first = await build(lead)
  await lead.send('codex-1', 'auftrag', 'Bon bauen')
  expect((await build(lead)).html).toContain('Bon bauen')
  expect((await build(lead, '--commit', first.commit)).html).toBe(first.html)
})

it('zeigt, was auf den Nutzer wartet, und jeden Auftrag mit seinem Faden und Zustand', async () => {
  await setUp(team, decisions)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  const inbox = await enter('inbox')
  const store = idOf((await lead.send('codex-1', 'auftrag', 'Lager bauen')).out)
  const receipt = idOf((await lead.send('codex-1', 'auftrag', 'Bon bauen')).out)
  await lead.send('codex-1', 'auftrag', 'Kasse bauen')
  const taken = idOf((await one.send('leitung', 'antwort', 'Übernommen', '--zu', store)).out)
  await one.send('leitung', 'antwort', 'Bon übernommen', '--zu', receipt)
  await one.send('leitung', 'lieferung', 'Lager fertig', '--zu', store)
  await lead.send('codex-1', 'info', 'Danke', '--zu', taken)
  await one.send('inbox', 'frage', 'Welches Holz')
  await inbox.call(
    'dokument',
    '--name',
    'ENTSCHEIDUNGEN.md',
    '--text',
    '# E\n\n| Datum | Wortlaut |\n| --- | --- |\n| 1.1. | „Buche“ |'
  )

  const { text } = await build(lead)
  expect(text('h1')).toEqual(['1 Frage wartet auf dich'])
  expect(text('#wartet article h3')).toEqual(['Welches Holz'])
  expect(text('#fragen .task')).toEqual([])
  expect(text('#arbeit .task > summary .what')).toEqual(['Bon bauen', 'Kasse bauen', 'Lager bauen'])
  expect(text('#arbeit .task > summary .state')).toEqual(['angenommen', 'offen', 'geliefert'])
  expect(text('#arbeit .task:last-of-type .ref b')).toEqual(['auftrag', 'antwort', 'lieferung', 'info'])
  expect(text('#entscheidungen td')).toEqual(['1.1.', '„Buche“'])
  expect(text('#verlauf .entry')).toHaveLength(8)
})

it('eine Antwort fehlt auch dann nicht, wenn die Uhr der anderen Session nachgeht', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  const task = idOf((await lead.send('codex-1', 'auftrag', 'Lager bauen')).out)
  const taken = idOf((await one.send('leitung', 'antwort', 'Übernommen', '--zu', task)).out)
  const slow =
    'const D = Date; globalThis.Date = class extends D { constructor(...a) { super(...(a.length ? a : [D.now() - 6e5])) } }'
  env['NODE_OPTIONS'] = `--import=data:text/javascript,${encodeURIComponent(slow)}`
  const note = await lead.send('codex-1', 'info', 'Danke', '--zu', taken).finally(() => delete env['NODE_OPTIONS'])
  expect(idOf(note.out) < taken).toBe(true)
  const { text } = await build(lead)
  expect(text('#arbeit .task .ref b').toSorted()).toEqual(['antwort', 'auftrag', 'info'])
})

it('ein Zwischenstand der Anlaufstelle beantwortet keine Frage, erst ihre Antwort', async () => {
  await setUp(team)
  const one = await enter('codex-1')
  const inbox = await enter('inbox')
  const question = idOf((await one.send('inbox', 'frage', 'Welches Holz')).out)
  await inbox.send('codex-1', 'info', 'Liegt beim Nutzer', '--zu', question)
  expect((await build(one)).text('h1')).toEqual(['1 Frage wartet auf dich'])
  await inbox.send('codex-1', 'antwort', 'Buche', '--zu', question)
  await one.send('leitung', 'frage', 'Welcher Leim')
  const { text } = await build(one)
  expect(text('h1')).toEqual(['Keine unbeantwortete Frage an dich im Kanal'])
  expect(text('#fragen > .task > summary .what')).toEqual(['Welcher Leim'])
})

it('verschluckt nichts: Tabellenzellen, Code, gleiche Namen und Nachrichten von Hand', async () => {
  await setUp([
    ...team,
    { id: 'bau-1', name: 'Bau (Claude)', aufgabe: 'Baut.' },
    { id: 'bau-2', name: 'Bau (Codex)', aufgabe: 'Baut.' }
  ])
  const lead = await enter('leitung')
  await lead.call(
    'stand',
    '--text',
    'Stand:\n\n| A | B |\n| --- | --- |\n| eins | `x | y` |\n\n```\n# kein Titel\n```\nDanach'
  )
  const byHand = (id: string, zeit: string) => {
    const head = `von: leitung\nan: alle\nart: frage\nbetreff: ${id}\nzeit: ${zeit}`
    mkdirSync(join(lead.cwd, 'kanal', 'nachrichten'), { recursive: true })
    writeFileSync(join(lead.cwd, 'kanal', 'nachrichten', `${id}.md`), `---\n${head}\n---\n\nText\n`)
  }
  git(lead.cwd, 'fetch', '-q', 'origin', BRANCH)
  git(lead.cwd, 'switch', '-q', '--detach', 'FETCH_HEAD')
  byHand('an-alle', new Date().toISOString())
  byHand('ohne-zeit', 'gestern')
  git(lead.cwd, 'add', 'kanal')
  git(lead.cwd, 'commit', '-q', '-m', 'von Hand')
  git(lead.cwd, 'push', '-q', 'origin', `HEAD:refs/heads/${BRANCH}`)

  const { page, text } = await build(lead)
  expect(text('#r-leitung td')).toEqual(['eins', 'x | y'])
  expect(text('#r-leitung pre')).toEqual(['# kein Titel'])
  expect(page.querySelectorAll('#r-leitung h4')).toHaveLength(0)
  expect(text('#team h3')).toEqual(expect.arrayContaining(['Bau (Claude)', 'Bau (Codex)']))
  expect(text('#wartet article h3')).toEqual(['an-alle'])
  expect(text('#verlauf .note')[0]).toContain('1 Nachricht ohne gültige Zeit fehlt hier')
})

it('ein leerer Kanal ohne Anlaufstelle und Entscheidungen sagt, was fehlt', async () => {
  await setUp()
  const { text } = await build(await enter('leitung'))
  expect(text('h1')).toEqual(['Stand des Teams'])
  expect(text('#wartet .empty')[0]).toContain('Keine Rolle ist als deine Anlaufstelle eingetragen')
  expect(text('#entscheidungen .empty')[0]).toContain('noch kein Dokument ENTSCHEIDUNGEN.md')
  expect(text('header')[0]).toContain('keine geprüften Ergebnisse')
})

it('eine Pause steht über allem, mit Grund', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  await lead.call('pausieren', '--text', 'Der Nutzer sagt Pause.')
  const { page, text } = await build(lead)
  expect(page.querySelector('header')?.firstElementChild?.className).toBe('pause')
  expect(text('.pause')[0]).toContain('Der Nutzer sagt Pause.')
  await lead.call('fortsetzen')
  expect((await build(lead)).text('.pause')).toEqual([])
})

it('bösartiger Text bleibt Text: kein Element, kein Skript und nur Verweise mit https', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const plain = await build(lead)
  const evil = [
    '</script><script>alert(1)</script><img src=x onerror=alert(1)>',
    '[a](javascript:alert(1)) [b](https://example.com/"onmouseover="alert(1)) [c](https://example.com/c)',
    '`<svg onload=alert(1)>` **<iframe src=//example.com>**',
    '| <b onclick=alert(1)>k</b> |',
    '| --- |',
    '| "><script>alert(1)</script> |'
  ].join('\n')
  await lead.call(
    'senden',
    '--an',
    'inbox,codex-1',
    '--art',
    'frage',
    '--betreff',
    '"><img src=x onerror=alert(1)>',
    '--text',
    evil
  )
  await lead.call('stand', '--text', evil)
  const { page, text } = await build(lead)
  expect(page.querySelectorAll('script')).toHaveLength(plain.page.querySelectorAll('script').length)
  expect(page.querySelectorAll('img, iframe, svg, object, embed, link')).toHaveLength(0)
  const attributes = [...page.querySelectorAll('*')].flatMap((element) => [...element.attributes])
  expect(attributes.filter(({ name }) => name.startsWith('on'))).toEqual([])
  const targets = [...page.querySelectorAll('a')].map((link) => link.getAttribute('href') ?? '')
  expect(targets.filter((target) => !/^(?:#|https:\/\/)/.test(target))).toEqual([])
  expect(text('#wartet article h3')).toEqual(['"><img src=x onerror=alert(1)>'])
  expect(page.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content')).toContain(
    "default-src 'none'"
  )
})

it('ein Commit außerhalb des Kanals und ein Aufruf ohne Ziel werden abgelehnt', async () => {
  await setUp(team)
  const lead = await enter('leitung')
  const script = join(dirname(SCRIPT), 'dashboard.mjs')
  const other = git(lead.cwd, 'rev-parse', 'HEAD')
  const ran = await run(lead.cwd, script, '--aus', join(root, 'x.html'), '--commit', other)
  expect(ran).toMatchObject({ code: 2, err: expect.stringContaining('--commit braucht') })
  expect(await run(lead.cwd, script)).toMatchObject({ code: 2, err: expect.stringContaining('Aufruf:') })
})
