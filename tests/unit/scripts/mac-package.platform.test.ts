// Ein minimales App-Bündel reicht für die Paketprüfung, auch ohne Mac (infrastructure/11).
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import manifest from '../../../package.json'
import { asarHeader } from './asar-header.testutil'

describe('Paket für Apple Silicon', () => {
  let app: string
  const pty = 'Resources/app.asar.unpacked/node_modules/node-pty'
  const native = `${pty}/prebuilds/darwin-arm64`
  const ripgrep = 'Resources/app.asar.unpacked/node_modules/@vscode/ripgrep-darwin-arm64/bin/rg'
  const framework = 'Frameworks/Electron Framework.framework/Electron Framework'
  const file = (name: string) => join(app, 'Contents', name)
  const add = (name: string, value: string | Buffer = 'Test') => {
    mkdirSync(dirname(file(name)), { recursive: true })
    writeFileSync(file(name), value, { mode: 0o755 })
  }
  const check = () =>
    spawnSync(process.execPath, ['scripts/package/check-mac-package.mjs', app], {
      encoding: 'utf8',
      env: { ...process.env, FORCE_COLOR: '0', MINIMAP_RELEASE_BUILD: '' }
    })

  beforeEach(() => {
    app = join(mkdtempSync(join(tmpdir(), 'minimap-package-')), 'Minimap.app')
    add('MacOS/Minimap')
    // @electron/fuses liest im Framework die Kennung, Version 1 und acht Schalter.
    add(framework, 'dL7pKGdnNz796PbbjQWNKmHXBZaB9tsX\x01\x08' + '00001100')
    const metadata = Buffer.from('{}')
    const empty = { size: 0, offset: '0' }
    const assets = { files: { 'index-1.js': empty, 'index-1.css': empty } }
    const header = asarHeader({
      'package.json': { offset: '0', size: metadata.length },
      out: { files: { phone: { files: { 'index.html': empty, assets } } } }
    })
    add('Resources/app.asar', Buffer.concat([header, metadata]))
    add('Resources/bin/minimap-inbox')
    add('Resources/bin/minimap')
    add('Resources/licenses/Node-26.15.0.txt')
    add('Resources/licenses/THIRD-PARTY-LICENSES.txt')
    add('Resources/licenses/CascadiaMono-OFL.txt')
    add(`${pty}/package.json`, JSON.stringify({ version: manifest.dependencies['node-pty'] }))
    add(`${native}/pty.node`)
    add('Resources/app.asar.unpacked/node_modules/@koromix/koffi-darwin-arm64/darwin_arm64/koffi.node')
    add(`${native}/spawn-helper`)
    // Auf einem Mac startet die Prüfung ripgrep (`--version`).
    add(ripgrep, "#!/bin/sh\necho 'ripgrep 15.0.0'\n")
  })

  afterEach(() => rmSync(dirname(app), { recursive: true, force: true }))

  it('akzeptiert das vollständige Paket mit den vorgesehenen Fuses', () => {
    const result = check()
    expect(result.status, result.stderr).toBe(0)
  })

  it('weist ein Paket ohne die Handyseite zurück', () => {
    add('Resources/app.asar', asarHeader({ out: { files: { main: { files: {} } } } }))
    const result = check()
    expect(result.status).toBe(1)
    expect(result.stderr).toContain('out/phone')
  })

  it('meldet alle fehlenden Dateien, auch den Helfer neben dem nativen Modul', () => {
    rmSync(file('Resources'), { recursive: true })
    const result = check()
    expect(result.status).toBe(1)
    for (const name of [
      'app.asar',
      'minimap-inbox',
      'Node-26.15.0.txt',
      'node-pty',
      'pty.node',
      'koffi.node',
      'spawn-helper',
      'THIRD-PARTY-LICENSES.txt',
      'CascadiaMono-OFL.txt',
      'ripgrep-darwin-arm64'
    ])
      expect(result.stderr).toContain(name)
  })

  it('weist fremde Binärdateien, falsche Version und unlesbare Fuses zurück', () => {
    add(`${pty}/prebuilds/darwin-x64/pty.node`)
    add(`${pty}/prebuilds/linux-arm64/pty.node`)
    add(`${pty}/package.json`, '{"version":"0.0.1"}')
    add(framework)
    const result = check()
    expect(result.status).toBe(1)
    for (const problem of ['darwin-x64', 'linux-arm64', '0.0.1', 'Fuses']) expect(result.stderr).toContain(problem)
  })

  it('braucht das Ausführrecht für Programm, Helfer und ripgrep', ({ skip }) => {
    if (process.platform === 'win32') skip('Windows wertet das Unix-Ausführrecht nicht aus.')
    chmodSync(file('MacOS/Minimap'), 0o644)
    chmodSync(file(`${native}/spawn-helper`), 0o644)
    chmodSync(file(ripgrep), 0o644)
    const result = check()
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/Minimap .*ausführbar/)
    expect(result.stderr).toMatch(/spawn-helper .*ausführbar/)
    expect(result.stderr).toMatch(/rg .*ausführbar/)
  })
})
