/**
 * Die Eingabe des MCP-Prozesses (Spec-Review P1-9): Unter Windows liest die App den Griff 0 selbst, weil Electron dort
 * `process.stdin` durch einen leeren Strom ersetzt. Ob eine echte Pipe unter Windows ankommt, zeigt erst der Lauf von
 * `tests/unit/main/app/mcp-server-mode.platform.test.ts` in der CI.
 */
import { closeSync, mkdtempSync, openSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { inputKind, openInput } from '@src/main/adapters/process-input'

const handle =
  (fifo: boolean, socket = false) =>
  () => ({ isFIFO: () => fifo, isSocket: () => socket })

async function text(stream: Readable): Promise<string> {
  let all = ''
  for await (const chunk of stream) all += String(chunk)
  return all
}

describe('Art der Eingabe', () => {
  it('nimmt unter macOS und Linux den Strom von Node und fragt den Griff nicht', () => {
    const asked = () => {
      throw new Error('nicht gefragt')
    }
    expect(inputKind('linux', asked)).toBe('process')
    expect(inputKind('darwin', asked)).toBe('process')
  })

  it('liest unter Windows eine Pipe als Pipe, alles andere als Datei', () => {
    expect(inputKind('win32', handle(true))).toBe('pipe')
    expect(inputKind('win32', handle(false, true))).toBe('pipe')
    expect(inputKind('win32', handle(false))).toBe('file')
  })

  it('liest unter Windows ohne gültigen Griff nichts', () => {
    expect(inputKind('win32', () => undefined)).toBe('none')
  })
})

describe('Griff öffnen', () => {
  let folder: string
  let fd: number | undefined

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'minimap-input-'))
  })

  afterEach(() => {
    if (fd !== undefined) closeSync(fd)
    fd = undefined
    rmSync(folder, { recursive: true, force: true })
  })

  function fileWith(content: string): number {
    const path = join(folder, 'eingabe.txt')
    writeFileSync(path, content)
    fd = openSync(path, 'r')
    return fd
  }

  it('liest eine Datei bis zu ihrem Ende', async () => {
    expect(await text(openInput('file', fileWith('{"a":1}\n')))).toBe('{"a":1}\n')
  })

  it('liest einen Griff, der keine Pipe ist, als Datei, statt zu scheitern', async () => {
    expect(await text(openInput('pipe', fileWith('zeile\n')))).toBe('zeile\n')
  })

  it('endet ohne gültigen Griff sofort', async () => {
    expect(await text(openInput('none', -1))).toBe('')
  })
})
