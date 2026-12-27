/**
 * Das gebaute Hauptbündel im Server-Modus (Spec-Review P1-9): Mit dem Startschalter startet Electron ohne
 * `ELECTRON_RUN_AS_NODE` (im Paket verbietet es die Fuse `runAsNode`) und ohne Fenster nur den stdio-Server
 * „extensions“, antwortet auf JSON-RPC und endet mit seiner Eingabe. Unter Linux ohne Anzeige (`--ozone-platform`).
 * Ob das ausgelieferte Paket (Fuses, asar) ebenso startet, zeigt erst ein Paket-Lauf (`npm run check:full`).
 */
import { spawn, type ChildProcess } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import electron from 'electron'
import { build } from 'electron-vite'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { FOLDER_SERVER_NAME, FOLDER_SERVER_VARIABLE } from '@src/shared/mcp/folder-server'
import { mcpServerArguments } from '@src/shared/mcp/server-switch'
import { isRecord } from '@src/shared/util/as-object'

let directory: string
const projects: string[] = []
const children: ChildProcess[] = []

beforeAll(async () => {
  await mkdir('artifacts', { recursive: true })
  directory = await mkdtemp(resolve('artifacts/mcp-server-'))
  await build({
    configFile: resolve('tests/mcp-server/electron.vite.config.ts'),
    build: { outDir: directory },
    ignoreConfigWarning: true
  })
}, 240_000)

afterAll(async () => {
  // Scheitert ein Test, bevor die Eingabe endet, läuft Electron sonst weiter.
  for (const child of children) child.kill()
  for (const path of [directory, ...projects]) if (path) await rm(path, { recursive: true, force: true, maxRetries: 5 })
})

/** Wie lange eine Antwort höchstens braucht; danach scheitert die Anfrage mit stderr statt mit dem Zeitlimit des Tests. */
const ANSWER_LIMIT_MS = 20_000

/**
 * Electron schreibt unter Windows im Hauptprozess beim Start, vor jedem Code der App, eine Leerzeile auf stdout
 * (`std::wcout << std::endl` in `ElectronMainDelegate::BasicStartupComplete`,
 * https://github.com/electron/electron/blob/v45.7.0/shell/app/electron_main_delegate.cc#L183-L186, gemeldet in
 * https://github.com/electron/electron/issues/28072). Kein Schalter und kein `ELECTRON_NO_ATTACH_CONSOLE` verhindert
 * sie; nur `ELECTRON_RUN_AS_NODE` ließe sie aus, und das verbietet im Paket die Fuse `runAsNode`. Ein Client mit dem
 * SDK von MCP (`ReadBuffer`) meldet die Zeile als Fehler beim Lesen und liest weiter. Deshalb, und nur unter Windows,
 * darf die erste Zeile leer sein; jede weitere fremde Zeile bleibt ein Fehler.
 */
const startupBlankLine = process.platform === 'win32'

/** Wo eine fremde Zeile kam, damit ein Lauf der CI den Zeitpunkt nennt. */
type StrayPlace = 'vor der ersten Antwort' | 'zwischen den Antworten' | 'nach dem Ende der Eingabe'

/**
 * Liest stdout wie `claude`: eine JSON-RPC-Nachricht je Zeile. Der stdio-Transport von MCP verbietet auf stdout alles,
 * was keine gültige Nachricht ist, also auch Leerzeilen; nur das `\r` eines CRLF am Zeilenende gilt als Trenner (so
 * liest es auch das SDK von MCP). Jede andere Zeile ist ein Fehler des Servers und kommt mit ihrem Inhalt und ihrem
 * Ort an `stray`; `inputEnded` sagt, ob die Eingabe des Servers schon zu ist.
 */
function readMessages(
  stdout: NodeJS.ReadableStream,
  inputEnded: () => boolean,
  message: (answer: Record<string, unknown>) => void,
  stray: (line: string, place: StrayPlace) => void
) {
  let buffer = ''
  let answers = 0
  let first = true
  const placeNow = (): StrayPlace =>
    inputEnded() ? 'nach dem Ende der Eingabe' : answers === 0 ? 'vor der ersten Antwort' : 'zwischen den Antworten'
  stdout.setEncoding('utf8')
  stdout.on('data', (chunk: string) => {
    buffer += chunk
    for (let at = buffer.indexOf('\n'); at >= 0; at = buffer.indexOf('\n')) {
      const line = buffer.slice(0, at).replace(/\r$/, '')
      buffer = buffer.slice(at + 1)
      const startup = first && startupBlankLine && line === ''
      first = false
      if (startup) continue
      let parsed: unknown
      try {
        parsed = JSON.parse(line)
      } catch {
        parsed = undefined
      }
      if (isRecord(parsed) && parsed['jsonrpc'] === '2.0') {
        answers += 1
        message(parsed)
      } else stray(line, placeNow())
    }
  })
}

/** Startet das Bündel wie `claude` den Server aus `--mcp-config`; `request` schickt eine Zeile JSON-RPC. */
function started(folder: string, kind = 'extensions') {
  const env: Record<string, string | undefined> = {
    ...process.env,
    MINIMAP_EXTENSION_FOLDER: folder,
    [FOLDER_SERVER_VARIABLE]: folder,
    MINIMAP_EXTENSION_TEMPLATE: resolve('packages/extension-api/template')
  }
  delete env['ELECTRON_RUN_AS_NODE']
  const args = mcpServerArguments({
    kind: 'extensions',
    entry: join(directory, 'main', 'index.js'),
    profile: join(directory, 'profil'),
    system: process.platform
  }).map((arg) => arg.replace('=extensions', `=${kind}`))
  // Die Linux-Runner der CI beschränken Namensräume ohne Rechte (AppArmor); die Sandbox von Chromium startet dort
  // nicht. Der Server-Modus lädt keine Seite, die sie bräuchte; die App selbst läuft weiter mit Sandbox.
  if (process.platform === 'linux') args.push('--no-sandbox')
  const child = spawn(String(electron), args, { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true })
  children.push(child)
  let errors = ''
  child.stderr.on('data', (chunk: Buffer) => void (errors += chunk.toString('utf8')))
  // Jede Meldung trägt stderr des Prozesses: Nur so zeigt ein CI-Lauf unter Windows, was der Server sagte.
  const failure = (what: string) => new Error(`${what}\n--- stderr des Servers ---\n${errors || '(leer)'}`)
  const waiting = new Map<number, (answer: Record<string, unknown>) => void>()
  // Die erste fremde Zeile oder das Ende des Prozesses; jede offene und jede spätere Anfrage scheitert daran.
  let broken: Error | undefined
  const failed = new Set<(error: Error) => void>()
  const breakWith = (error: Error) => {
    broken ??= error
    for (const fail of failed) fail(broken)
  }
  let inputEnded = false
  readMessages(
    child.stdout,
    () => inputEnded,
    (answer) => waiting.get(answer['id'] as number)?.(answer),
    (line, place) =>
      breakWith(failure(`Zeile auf stdout ist keine JSON-RPC-Nachricht (${place}): ${JSON.stringify(line)}`))
  )
  child.once('close', (code, signal) => breakWith(failure(`Server endete (Code ${code}, Signal ${signal})`)))
  let next = 1
  const request = (method: string, params: object = {}) =>
    new Promise<Record<string, unknown>>((answered, fail) => {
      if (broken) return fail(broken)
      const id = next++
      const timer = setTimeout(
        () => fail(failure(`keine Antwort auf ${method} nach ${ANSWER_LIMIT_MS} ms`)),
        ANSWER_LIMIT_MS
      )
      const settle = () => {
        clearTimeout(timer)
        waiting.delete(id)
        failed.delete(fail)
      }
      failed.add(fail)
      waiting.set(id, (answer) => (settle(), answered(answer)))
      child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    })
  /** Schließt die Eingabe; danach endet der Server. */
  const endInput = () => {
    inputEnded = true
    child.stdin.end()
  }
  /** Fremde Zeilen nach der letzten Antwort, etwa beim Beenden, zeigt erst dieser Blick. */
  const strayAfterwards = () => (broken?.message.startsWith('Zeile auf stdout') ? broken.message : undefined)
  return { child, request, endInput, errors: () => errors, strayAfterwards }
}

describe('Hauptbündel als MCP-Server „extensions“ (Spec-Review P1-9)', () => {
  it('antwortet über stdio, legt das Gerüst an und endet mit seiner Eingabe', async () => {
    // Außerhalb des Repos: Ein Ordner unter `.claude/` (etwa einem Worktree) wäre `blocked`.
    const project = await realpath(await mkdtemp(join(tmpdir(), 'minimap-mcp-mode-')))
    projects.push(project)
    const folder = join(project, '.minimap', 'extensions', 'zaehler')
    const { child, request, endInput, errors, strayAfterwards } = started(folder)
    const exited = once(child, 'close')

    const hello = await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {} })
    expect(hello).toMatchObject({ result: { serverInfo: { name: 'minimap-extensions' } } })
    const listed = (await request('tools/list')) as { result: { tools: { name: string }[] } }
    expect(listed.result.tools.map((tool) => tool.name)).toContain('build_extension')
    const made = (await request('tools/call', { name: 'scaffold_extension', arguments: {} })) as {
      result: { isError?: boolean; content: { text: string }[] }
    }
    expect(made.result.isError, made.result.content[0]?.text).toBeFalsy()
    expect(JSON.parse(await readFile(join(folder, 'extension.json'), 'utf8'))).toMatchObject({ id: 'zaehler' })

    endInput()
    const [code] = await exited
    expect(code, errors()).toBe(0)
    expect(strayAfterwards()).toBeUndefined()
  }, 60_000)
})

describe('Hauptbündel mit einer Art, die es nicht mehr gibt (agenten-zugriff/28)', () => {
  it('ein alter Eintrag „interactions“ endet mit einem Fehler, statt die App zu starten', async () => {
    const project = await realpath(await mkdtemp(join(tmpdir(), 'minimap-mcp-mode-')))
    projects.push(project)
    const { child, errors } = started(project, 'interactions')
    const [code] = await once(child, 'close')
    expect(code, errors()).toBe(1)
    expect(errors()).toContain('minimap-mcp-server: unknown-kind')
  }, 60_000)
})

describe('Hauptbündel als MCP-Server „folder“ (agent-inbox/17)', () => {
  it('liest und sucht nur im genannten Ordner und endet mit seiner Eingabe', async () => {
    const project = await realpath(await mkdtemp(join(tmpdir(), 'minimap-mcp-mode-')))
    projects.push(project)
    await writeFile(join(project, 'a.txt'), 'eins\nNadel\n')
    const { child, request, endInput, errors, strayAfterwards } = started(project, 'folder')
    const exited = once(child, 'close')

    const hello = await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {} })
    expect(hello).toMatchObject({ result: { serverInfo: { name: FOLDER_SERVER_NAME } } })
    const found = await request('tools/call', { name: 'grep', arguments: { pattern: 'Nadel' } })
    expect(JSON.stringify(found)).toContain('a.txt')
    const outside = await request('tools/call', { name: 'read_file', arguments: { path: '../fremd.txt' } })
    expect(outside).toMatchObject({ result: { isError: true, structuredContent: { reason: 'outside' } } })

    endInput()
    const [code] = await exited
    expect(code, errors()).toBe(0)
    expect(strayAfterwards()).toBeUndefined()
  }, 60_000)
})
