/**
 * Zeilen über eine lokale Pipe (`src/main/adapters/pipe-lines.ts`): Antworten in der Reihenfolge der Anfragen, eine
 * Zeile ohne JSON kommt als `undefined` an, eine zu lange Zeile beendet die Verbindung, `close` räumt auf.
 */
import { existsSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { dirname } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { listenForLines, reserveLineAddress } from '@src/main/adapters/pipe-lines'

const system = process.platform === 'win32' ? 'win32' : process.platform
const names = { system, pipeName: 'minimap-test-lines', folderPrefix: 'mm-lines', socketName: 'l.sock' }
const closers: (() => void)[] = []

afterEach(() => {
  for (const close of closers.splice(0)) close()
})

async function open(receive: (message: unknown) => unknown, maxLine = 1_000) {
  const listening = await listenForLines({
    system,
    pipeName: 'minimap-test-lines',
    folderPrefix: 'mm-lines',
    socketName: 'l.sock',
    maxLine,
    accept: () => ({ receive })
  })
  if (!listening) throw new Error('Pipe nicht offen')
  closers.push(listening.close)
  return listening
}

function client(address: string): Promise<Socket> {
  return new Promise((done) => {
    const socket = connect(address, () => done(socket))
    socket.setEncoding('utf8')
    closers.push(() => socket.destroy())
  })
}

function lines(socket: Socket, count: number): Promise<string[]> {
  let text = ''
  return new Promise((done) => {
    socket.on('data', (chunk: string) => {
      text += chunk
      const got = text.split('\n').filter(Boolean)
      if (got.length >= count) done(got)
    })
  })
}

describe('listenForLines', () => {
  it('beantwortet jede Zeile als Zeile, in der Reihenfolge der Anfragen, auch wenn eine länger braucht', async () => {
    const pipe = await open(async (message) => {
      if (message === 'langsam') await new Promise((resolve) => setTimeout(resolve, 30))
      return { echo: message }
    })
    const socket = await client(pipe.address)
    const answers = lines(socket, 3)
    socket.write('"langsam"\nkein json\n"schnell"\n')
    expect((await answers).map((line) => JSON.parse(line) as unknown)).toEqual([
      { echo: 'langsam' },
      {},
      { echo: 'schnell' }
    ])
  })

  it('eine Zeile über der Grenze beendet die Verbindung', async () => {
    const pipe = await open((message) => message, 16)
    const socket = await client(pipe.address)
    const closed = new Promise((done) => socket.on('close', done))
    socket.write(`"${'x'.repeat(40)}"\n`)
    await closed
    expect(socket.destroyed).toBe(true)
  })

  it('mit secure beantwortet die Pipe erst, wenn die Zugriffsliste steht (agenten-zugriff/16.4)', async () => {
    let secured!: (ok: boolean) => void
    const seen: unknown[] = []
    const at = reserveLineAddress(names)
    const listening = listenForLines({
      ...names,
      maxLine: 1_000,
      at,
      secure: () => new Promise<boolean>((done) => (secured = done)),
      accept: () => ({ receive: (message) => seen.push(message) })
    })
    await vi.waitFor(() => expect(secured).toBeDefined())
    const socket = await client(at.address)
    const answers = lines(socket, 1)
    socket.write('"früh"\n')
    await new Promise((resolve) => setTimeout(resolve, 30))
    expect(seen).toEqual([])
    secured(true)
    const pipe = await listening
    if (!pipe) throw new Error('Pipe nicht offen')
    closers.push(pipe.close)
    expect(await answers).toEqual(['1'])
    expect(seen).toEqual(['früh'])
  })

  it('scheitert secure, ist die Pipe zu, und keine Zeile kommt an', async () => {
    const seen: unknown[] = []
    const at = reserveLineAddress(names)
    const listening = await listenForLines({
      ...names,
      maxLine: 1_000,
      at,
      secure: async () => false,
      accept: () => ({ receive: (message) => seen.push(message) })
    })
    expect(listening).toBeUndefined()
    const refused = await new Promise((done) => {
      const socket = connect(at.address)
      socket.on('error', () => done(true))
      socket.on('connect', () => {
        socket.write('"spät"\n')
        socket.on('close', () => done(false))
      })
    })
    expect(refused).toBe(true)
    expect(seen).toEqual([])
  })

  it('eine stille Verbindung während secure endet geschlossen, ohne verworfenes Versprechen', async () => {
    const rejections: unknown[] = []
    const record = (reason: unknown) => rejections.push(reason)
    process.on('unhandledRejection', record)
    try {
      const at = reserveLineAddress(names)
      let silent: Socket | undefined
      const listening = await listenForLines({
        ...names,
        maxLine: 1_000,
        at,
        secure: async (address) => {
          silent = await client(address)
          // Die Pipe soll die Verbindung angenommen haben, bevor `secure` scheitert.
          await new Promise((resolve) => setTimeout(resolve, 50))
          return false
        },
        accept: () => ({ receive: (message) => message })
      })
      expect(listening).toBeUndefined()
      await vi.waitFor(() => expect(silent?.destroyed || silent?.readableEnded).toBe(true))
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(rejections).toEqual([])
    } finally {
      process.off('unhandledRejection', record)
    }
  })

  it.skipIf(system === 'win32')('close löscht den eigenen Ordner des Sockets', async () => {
    const pipe = await open((message) => message)
    expect(existsSync(dirname(pipe.address))).toBe(true)
    pipe.close()
    await expect.poll(() => existsSync(dirname(pipe.address))).toBe(false)
  })
})
