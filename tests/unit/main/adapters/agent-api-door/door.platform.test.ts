/**
 * Die lokale Tür mit Pipe oder Socket (agenten-zugriff/16): Konformität, die Datei der Tür, Zeilen in der Reihenfolge
 * einer Verbindung, Rechte unter macOS und Linux, eine alte Datei ohne App.
 */
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises'
import { connect } from 'node:net'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { agentDoorClient, defaultDoorFile, doorAddressOf } from '@src/main/adapters/agent-api-door/client'
import { agentDoorHost } from '@src/main/adapters/agent-api-door/host'
import type { AgentDoorAnswer, AgentDoorListener } from '@src/main/ports/agent-api-door'
import { agentDoorConformance } from '@tests/agent-door/conformance'
import type { PlatformId } from '@src/main/ports/host-platform'

const system: PlatformId = process.platform === 'win32' ? 'win32' : process.platform === 'darwin' ? 'darwin' : 'linux'
const platform = { id: system }
let root: string
const doorFile = () => join(root, 'agent-api', 'door.json')
const listeners: AgentDoorListener[] = []

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'agent-door-'))
})

afterEach(async () => {
  for (const listener of listeners.splice(0)) listener.dispose()
  await rm(root, { recursive: true, force: true })
})

agentDoorConformance('agentDoorHost', () => ({
  host: agentDoorHost({ file: doorFile(), system: platform.id }),
  client: agentDoorClient({ file: doorFile() })
}))

async function openDoor(answer: AgentDoorAnswer) {
  const listener = await agentDoorHost({ file: doorFile(), system: platform.id }).open(answer)
  if ('reason' in listener) throw new Error('Tür nicht offen')
  listeners.push(listener)
  return listener
}

/** Schickt rohe Zeilen über eine Verbindung und sammelt `count` Antwortzeilen. */
function rawLines(address: string, lines: string, count: number): Promise<string[]> {
  return new Promise((done, fail) => {
    let buffer = ''
    const socket = connect(address, () => socket.write(lines))
    socket.setEncoding('utf8')
    socket.on('error', fail)
    socket.on('data', (chunk: string) => {
      buffer += chunk
      const replies = buffer.split('\n').filter(Boolean)
      if (replies.length >= count) {
        socket.destroy()
        done(replies)
      }
    })
  })
}

describe('agentDoorHost', () => {
  it('schreibt die Adresse in die Datei der Tür und löscht sie beim Schließen', async () => {
    const listener = await openDoor(async () => ({}))
    expect(await doorAddressOf(doorFile())).toBe(listener.address)
    listener.dispose()
    expect(await doorAddressOf(doorFile())).toBeUndefined()
  })

  it('nennt die Adresse schon vor dem Öffnen und lauscht dann genau dort (P2-8)', async () => {
    const host = agentDoorHost({ file: doorFile(), system: platform.id })
    const early = host.address
    expect(early).not.toBe('')
    const listener = await host.open(async () => ({ da: true }))
    if ('reason' in listener) throw new Error('Tür nicht offen')
    listeners.push(listener)
    expect(listener.address).toBe(early)
    expect(await agentDoorClient({ address: early }).ask({})).toEqual({ reply: { da: true } })
  })

  it('wählt je Start eine neue Adresse', async () => {
    const first = await openDoor(async () => ({}))
    first.dispose()
    const second = await openDoor(async () => ({}))
    expect(second.address).not.toBe(first.address)
    if (platform.id === 'win32') expect(second.address).toMatch(/^\\\\\.\\pipe\\minimap-agent-api-[0-9a-f-]{36}$/)
  })

  it('beantwortet die Zeilen einer Verbindung in ihrer Reihenfolge, auch wenn eine früher fertig wäre', async () => {
    const listener = await openDoor(async (frame) => {
      const wait = (frame as { wait?: number } | undefined)?.wait ?? 0
      await new Promise((resolve) => setTimeout(resolve, wait))
      return { echo: frame }
    })
    const replies = await rawLines(listener.address, '{"wait":30,"n":1}\n{"n":2}\n', 2)
    expect(replies.map((line) => JSON.parse(line))).toEqual([{ echo: { wait: 30, n: 1 } }, { echo: { n: 2 } }])
  })

  it('mit id nebeneinander auf einer Verbindung, und cancel kommt an, während der Aufruf läuft (agenten-zugriff/30)', async () => {
    const listener = await openDoor(async (frame, signal) => {
      const { wait } = frame as { wait?: true }
      if (wait) await new Promise((done) => signal.addEventListener('abort', done, { once: true }))
      return { aborted: signal.aborted }
    })
    const replies = await rawLines(listener.address, '{"id":1,"wait":true}\n{"id":2}\n{"cancel":1}\n', 2)
    expect(
      replies
        .map((line) => JSON.parse(line) as object)
        .toSorted((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)))
    ).toEqual([
      { aborted: false, id: 2 },
      { aborted: true, id: 1 }
    ])
  })

  it('gibt eine Zeile, die kein JSON ist, als undefined an die Tür', async () => {
    const seen: unknown[] = []
    const listener = await openDoor(async (frame) => {
      seen.push(frame)
      return { ok: false }
    })
    await rawLines(listener.address, 'kein json\n', 1)
    expect(seen).toEqual([undefined])
  })

  it.skipIf(platform.id === 'win32')('legt Ordner 0700 und Datei 0600 an, den Socket 0600', async () => {
    const listener = await openDoor(async () => ({}))
    expect((await stat(dirname(doorFile()))).mode & 0o777).toBe(0o700)
    expect((await stat(doorFile())).mode & 0o777).toBe(0o600)
    expect((await stat(listener.address)).mode & 0o777).toBe(0o600)
  })

  it('löscht beim Schließen keine Datei, die ein späterer Start neu geschrieben hat', async () => {
    const listener = await openDoor(async () => ({}))
    await writeFile(doorFile(), JSON.stringify({ address: 'später' }))
    listener.dispose()
    expect(await readFile(doorFile(), 'utf8')).toBe(JSON.stringify({ address: 'später' }))
  })
})

describe('agentDoorClient', () => {
  it('eine alte Datei ohne App ergibt app-not-running', async () => {
    await mkdir(dirname(doorFile()), { recursive: true })
    const gone = platform.id === 'win32' ? '\\\\.\\pipe\\minimap-agent-api-gone' : join(root, 'nicht-da.sock')
    await writeFile(doorFile(), JSON.stringify({ address: gone }))
    expect(await agentDoorClient({ file: doorFile() }).ask({})).toEqual({ reason: 'app-not-running' })
  })

  it('eine kaputte Datei ergibt app-not-running', async () => {
    await mkdir(dirname(doorFile()), { recursive: true })
    await writeFile(doorFile(), '{"adresse":1')
    expect(await agentDoorClient({ file: doorFile() }).ask({})).toEqual({ reason: 'app-not-running' })
  })

  it('die Adresse aus MINIMAP_AGENT_DOOR geht vor der Datei', async () => {
    const listener = await openDoor(async () => ({ via: 'adresse' }))
    const client = agentDoorClient({ address: listener.address, file: join(root, 'keine.json') })
    expect(await client.ask({})).toEqual({ reply: { via: 'adresse' } })
  })

  it('antwortet die App nicht in der Frist, heißt es no-answer', async () => {
    const listener = await openDoor(() => new Promise(() => {}))
    const client = agentDoorClient({ address: listener.address, answerWithinMs: 50 })
    expect(await client.ask({})).toEqual({ reason: 'no-answer' })
  })

  it('wartet über die längste Wartezeit der Operation hinaus (agenten-zugriff/30)', async () => {
    const listener = await openDoor(async () => {
      await new Promise((done) => setTimeout(done, 400))
      return { waited: true }
    })
    const client = agentDoorClient({ address: listener.address, answerWithinMs: 100 })
    expect(await client.ask({})).toEqual({ reason: 'no-answer' })
    expect(await client.ask({}, { longestWaitMs: 5_000 })).toEqual({ reply: { waited: true } })
  })

  it('lässt sich die Datei der Tür nicht schreiben, bleibt sie mit file-failed zu', async () => {
    // Ein Ordner, wo die Datei hin soll: Die Zwischendatei lässt sich anlegen, das Umbenennen nicht.
    await mkdir(doorFile(), { recursive: true })
    const host = agentDoorHost({ file: doorFile(), system: platform.id })
    expect(await host.open(async () => ({}))).toEqual({ reason: 'file-failed' })
    expect(await agentDoorClient({ address: host.address }).ask({})).toEqual({ reason: 'app-not-running' })
  })

  it('findet die Datei der ausgelieferten App unter den Nutzerdaten', () => {
    expect(defaultDoorFile('win32', { APPDATA: root })).toBe(join(root, 'Minimap', 'agent-api', 'door.json'))
    expect(defaultDoorFile('win32', {})).toBeUndefined()
    expect(defaultDoorFile('linux', { XDG_CONFIG_HOME: 'relativ' })).toBe(
      join(homedir(), '.config', 'Minimap', 'agent-api', 'door.json')
    )
  })
})
