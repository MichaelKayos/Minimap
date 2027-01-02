/** Der Kanal meldet nie „nichts da“, wenn er nur nicht lesen konnte oder im falschen Ordner sucht (delivery-system/24). */
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import {
  BRANCH,
  closeShop,
  enter,
  env,
  failingGit,
  git,
  openShop,
  repo,
  root,
  run,
  setUp
} from './session-channel.testutil'

vi.setConfig({ testTimeout: 120_000, hookTimeout: 60_000 })

beforeEach(openShop)
afterEach(closeShop)

const LOCKED = 'error: unable to open object: Permission denied'
const dokumente = [{ name: 'IDEEN.md', besitzer: 'alle', zweck: 'Verbesserungen.' }]

/** Eine Session, die ihren Befehl aus einem Unterordner des Klons aufruft. */
async function deepInside(role: string) {
  const session = await enter(role)
  const folder = join(session.cwd, 'tief', 'unten')
  mkdirSync(folder, { recursive: true })
  const script = join(git(session.cwd, 'rev-parse', '--absolute-git-dir'), 'kanal.mjs')
  const call = (command: string, ...args: string[]) => run(folder, script, command, '--rolle', role, ...args)
  return { ...session, call }
}

/** Führt `work` mit einem `git` aus, bei dem der Aufruf `pattern` scheitert, einmal oder immer. */
async function whileFailing<T>(pattern: string, once: boolean, work: () => Promise<T>, message = LOCKED) {
  const path = env['PATH']
  env['PATH'] = failingGit(pattern, message, once)
  return work().finally(() => (env['PATH'] = path))
}

it('zeigt auch aus einem Unterordner jede Nachricht und nur neue als neu', async () => {
  await setUp()
  const lead = await enter('leitung')
  const one = await deepInside('codex-1')
  await lead.send('codex-1', 'auftrag', 'Lager bauen')
  expect((await one.call('lesen')).out).toContain('Neu für codex-1: 1')
  const again = await one.call('lesen')
  expect(again.out).toContain('Neu für codex-1: 0')
  expect(again.out).toContain('Wartet auf deine Antwort: 1')
})

// Gestellt mit einem Shell-Skript wie bei den Sperren in `session-channel.platform.test.ts`.
it.skipIf(process.platform === 'win32')('überschreibt auch aus einem Unterordner kein Dokument', async () => {
  await setUp(undefined, { dokumente })
  const one = await deepInside('codex-1')
  const add = (text: string) => one.call('dokument', '--name', 'IDEEN.md', '--anhaengen', '--text', text)
  expect((await add('Erste')).code).toBe(0)
  expect((await whileFailing('*" show "*IDEEN.md*', true, () => add('Zweite'))).code).toBe(0)
  git(one.cwd, 'fetch', '-q', repo, BRANCH)
  const text = git(one.cwd, 'show', 'FETCH_HEAD:kanal/dokumente/IDEEN.md')
  expect(text).toContain('Erste')
  expect(text).toContain('Zweite')
})

it.skipIf(process.platform === 'win32').each([
  ['eine Pause', 'pause.json', 'fortschritt'],
  ['einen Stand', 'stand/codex-1.md', 'fortschritt'],
  ['eine Ruhemarke', 'ruht/codex-1', 'fortschritt'],
  ['ein Lesezeichen', 'gelesen/leitung', 'lesen'],
  ['eine Nachricht', 'nachrichten/', 'lesen']
])('bricht ab, statt %s für nicht vorhanden zu halten', async (_, path, command) => {
  await setUp()
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  await one.send('leitung', 'info', 'Hallo')
  await lead.call('pausieren', '--text', 'Der Nutzer sagt Pause.')
  await one.call('stand', '--ruht', '--text', 'ruht: Lager halb fertig')
  const ran = await whileFailing(`*" show "*kanal/${path}*`, false, () => lead.call(command))
  expect(ran).toMatchObject({ code: 2, err: expect.stringContaining('unable to open object') })
})

/** Ein Abruf, der mittendrin steht oder abbrach: Im Klon liegt der neue Kopf, aber nur mit Objekten dieser Arten. */
function halfFetched(cwd: string, kinds: string[]) {
  const bare = join(root, 'laden.git')
  const head = git(bare, 'rev-parse', BRANCH)
  const ids = git(bare, 'rev-list', '--objects', '-1', head)
    .split('\n')
    .map((line) => line.slice(0, 40))
  for (const id of ids.filter((one) => kinds.includes(git(bare, 'cat-file', '-t', one)))) {
    mkdirSync(join(cwd, '.git', 'objects', id.slice(0, 2)), { recursive: true })
    const place = join('objects', id.slice(0, 2), id.slice(2))
    // Git legt Objekte schreibgeschützt ab; was schon da ist, bleibt.
    if (!existsSync(join(cwd, '.git', place))) copyFileSync(join(bare, place), join(cwd, '.git', place))
  }
}

it.each([
  ['nur der Commit', ['commit']],
  ['Commit und Verzeichnisse', ['commit', 'tree']],
  ['der ganze Stand ohne seinen Vorgänger', ['commit', 'tree', 'blob']]
])('liest und sendet auch, wenn im Klon erst %s liegt', async (_, kinds) => {
  await setUp()
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  await lead.send('codex-1', 'info', 'Regal')
  await lead.send('codex-1', 'info', 'Kasse')
  halfFetched(one.cwd, kinds)
  const read = await one.call('lesen')
  expect(read).toMatchObject({ code: 0, err: '', out: expect.stringContaining('Neu für codex-1: 2') })
  expect(await one.send('leitung', 'info', 'Danke')).toMatchObject({ code: 0, err: '' })
  expect((await lead.call('lesen')).out).toContain('Danke')
})

it.skipIf(process.platform === 'win32').each([
  ['read-tree', '*" read-tree "*', `fatal: unable to read tree (${'a'.repeat(40)})`],
  ['read-tree mit anderem Wortlaut', '*" read-tree "*', 'fatal: irgendetwas anderes'],
  ['commit-tree', '*" commit-tree "*', `fatal: not a tree object: ${'a'.repeat(40)}`],
  ['push', '*" push "*', `fatal: unable to read ${'a'.repeat(40)}`]
])('sendet, wenn %s ein Objekt nur kurz nicht lesen kann, und genau einmal', async (_, pattern, message) => {
  await setUp()
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  const send = () => one.send('leitung', 'info', 'Hallo')
  expect(await whileFailing(pattern, true, send, message)).toMatchObject({ code: 0, err: '' })
  expect((await lead.call('lesen')).out).toContain('Neu für leitung: 1')
})

it.skipIf(process.platform === 'win32')('meldet ein dauerhaft unlesbares Objekt, statt zu senden', async () => {
  await setUp()
  const lead = await enter('leitung')
  const one = await enter('codex-1')
  const message = `fatal: unable to read tree (${'a'.repeat(40)})`
  const ran = await whileFailing('*" read-tree "*', false, () => one.send('leitung', 'info', 'Hallo'), message)
  expect(ran).toMatchObject({ code: 2, err: expect.stringContaining('unable to read tree') })
  expect((await lead.call('lesen')).out).toContain('Neu für leitung: 0')
})

it.skipIf(process.platform === 'win32')(
  'zeigt Altes nicht als neu, wenn das Lesezeichen kurz nicht lesbar ist',
  async () => {
    await setUp()
    const lead = await enter('leitung')
    const one = await enter('codex-1')
    await one.send('leitung', 'info', 'Hallo')
    expect((await lead.call('lesen')).out).toContain('Neu für leitung: 1')
    git(lead.cwd, 'fetch', '-q', repo, BRANCH)
    const mark = git(lead.cwd, 'show', 'FETCH_HEAD:kanal/gelesen/leitung')
    const ran = await whileFailing(`*" ls-tree "*${mark}*`, true, () => lead.call('lesen'))
    expect(ran.out).toContain('Neu für leitung: 0')
  }
)
