// Die Auswahl des Programmpfads je System (security/08) und der Stand von node-pty, ohne Paket.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  jobObjectProblem,
  macProgramPath,
  nodePtyVersionProblem,
  phonePageProblem,
  ripgrepProblem,
  ripgrepProgram,
  ripgrepRunProblem
} from '../../../scripts/lib/package-check.mjs'
import { asarHeader, withPhonePage } from './asar-header.testutil'

describe('Job-Objekt im Windows-Paket (terminal/58)', () => {
  it('akzeptiert nur dieselben Bytes, auch bei gleicher Größe', ({ onTestFinished }) => {
    const dir = mkdtempSync(join(tmpdir(), 'minimap-package-'))
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
    const built = join(dir, 'build.node')
    const packed = join(dir, 'packed.node')
    expect(jobObjectProblem(packed, built)).toContain('Im Paket fehlt')
    writeFileSync(packed, Buffer.from([0xfe, 0x00]))
    expect(jobObjectProblem(packed, built)).toContain('Vergleich fehlt')
    writeFileSync(built, Buffer.from([0xff, 0x00]))
    expect(jobObjectProblem(packed, built)).toContain('weicht')
    writeFileSync(packed, Buffer.from([0xff, 0x00]))
    expect(jobObjectProblem(packed, built)).toBeUndefined()
  })
})

describe('macProgramPath', () => {
  it('liegt in Contents/MacOS der App', () => {
    expect(macProgramPath('/x/Minimap.app')).toBe('/x/Minimap.app/Contents/MacOS/Minimap')
  })
})

describe('nodePtyVersionProblem', () => {
  const folders: string[] = []
  const folder = (version?: string): string => {
    const made = mkdtempSync(join(tmpdir(), 'minimap-node-pty-'))
    folders.push(made)
    if (version) writeFileSync(join(made, 'package.json'), JSON.stringify({ version }))
    return made
  }
  afterEach(() => folders.splice(0).forEach((made) => rmSync(made, { recursive: true, force: true })))

  it('meldet nichts bei derselben Version', () => {
    expect(nodePtyVersionProblem(folder('1.2.0'), '1.2.0')).toBeUndefined()
  })

  it('nennt eine andere Version', () => {
    expect(nodePtyVersionProblem(folder('1.1.0'), '1.2.0')).toBe(
      'node-pty im Paket ist 1.1.0, package.json legt 1.2.0 fest'
    )
  })

  it('nennt ein fehlendes node-pty', () => {
    expect(nodePtyVersionProblem(folder(), '1.2.0')).toBe(
      'node-pty im Paket ist nicht vorhanden, package.json legt 1.2.0 fest'
    )
  })
})

describe('ripgrepProblem (suche/06)', () => {
  const folders: string[] = []
  afterEach(() => folders.splice(0).forEach((made) => rmSync(made, { recursive: true, force: true })))

  it('findet rg.exe unter Windows und rg sonst außerhalb des asar-Archivs, nennt ein fehlendes', () => {
    const resources = mkdtempSync(join(tmpdir(), 'minimap-ripgrep-'))
    folders.push(resources)
    expect(ripgrepProgram(resources, 'win32-x64')).toBe(
      join(resources, 'app.asar.unpacked', 'node_modules', '@vscode', 'ripgrep-win32-x64', 'bin', 'rg.exe')
    )
    expect(ripgrepProblem(resources, 'linux-x64')).toBe(
      `Im Paket fehlt ripgrep: ${ripgrepProgram(resources, 'linux-x64')}`
    )
    const program = ripgrepProgram(resources, 'linux-x64')
    mkdirSync(join(program, '..'), { recursive: true })
    writeFileSync(program, '')
    expect(ripgrepProblem(resources, 'linux-x64')).toBeUndefined()
  })
})

describe('ripgrepRunProblem (suche/06)', () => {
  it('startet rg nur auf dem System des Pakets und verlangt eine Versionszeile', ({ onTestFinished }) => {
    const dir = mkdtempSync(join(tmpdir(), 'minimap-ripgrep-'))
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
    const program = join(dir, 'rg')
    const run = vi.fn(() => 'ripgrep 15.0.0 (rev abc)\n')
    expect(ripgrepRunProblem(program, 'linux-x64', run, 'linux-x64')).toBeUndefined()
    expect(run).not.toHaveBeenCalled()
    writeFileSync(program, '')
    expect(ripgrepRunProblem(program, 'darwin-arm64', run, 'linux-x64')).toBeUndefined()
    expect(run).not.toHaveBeenCalled()
    expect(ripgrepRunProblem(program, 'linux-x64', run, 'linux-x64')).toBeUndefined()
    expect(run).toHaveBeenCalledWith(program)
    expect(ripgrepRunProblem(program, 'linux-x64', () => 'Hallo', 'linux-x64')).toBe(
      'ripgrep im Paket meldet keine Version: Hallo'
    )
    const broken = () => {
      throw new Error('spawn EACCES')
    }
    expect(ripgrepRunProblem(program, 'linux-x64', broken, 'linux-x64')).toBe(
      `ripgrep im Paket startet nicht: ${program} (spawn EACCES)`
    )
  })

  it('startet das ripgrep aus node_modules wirklich', () => {
    const target = `${process.platform}-${process.arch}`
    const binary = process.platform === 'win32' ? 'rg.exe' : 'rg'
    const program = join('node_modules', '@vscode', `ripgrep-${target}`, 'bin', binary)
    expect(ripgrepRunProblem(program, target)).toBeUndefined()
  })
})

describe('phonePageProblem (remote-control)', () => {
  const archive = (folder: string, files: object) => writeFileSync(join(folder, 'app.asar'), asarHeader(files))

  it('verlangt im Archiv die Handyseite mit Skript und Stil', ({ onTestFinished }) => {
    const resources = mkdtempSync(join(tmpdir(), 'minimap-phone-page-'))
    onTestFinished(() => rmSync(resources, { recursive: true, force: true }))
    expect(phonePageProblem(resources)).toContain('nicht lesbar')
    archive(resources, { out: { files: { main: { files: {} } } } })
    expect(phonePageProblem(resources)).toContain('out/phone')
    archive(resources, withPhonePage({ 'index-1.js': {} }))
    expect(phonePageProblem(resources)).toContain('out/phone')
    archive(resources, withPhonePage({ 'index-1.js': {}, 'index-1.css': {} }))
    expect(phonePageProblem(resources)).toBeUndefined()
  })
})
