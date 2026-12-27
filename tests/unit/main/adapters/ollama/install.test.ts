import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { installCandidates, ollamaInstalled } from '@src/main/adapters/ollama/install'

describe('Installation von Ollama', () => {
  it('prüft unter macOS feste Orte vor dem PATH, weil eine Finder-App den Shell-PATH nicht erbt', () => {
    expect(installCandidates('darwin', { PATH: '/usr/bin:/usr/local/bin' }, '/Users/ich')).toEqual([
      '/Applications/Ollama.app',
      '/Users/ich/Applications/Ollama.app',
      '/usr/local/bin/ollama',
      '/opt/homebrew/bin/ollama',
      '/usr/bin/ollama'
    ])
  })

  it('prüft unter Windows den Ordner des Installers und ollama.exe im PATH', () => {
    const variables = { LOCALAPPDATA: 'C:\\Users\\ich\\AppData\\Local', Path: 'C:\\Werkzeuge; ;C:\\Windows' }
    expect(installCandidates('win32', variables, 'C:\\Users\\ich')).toEqual([
      'C:\\Users\\ich\\AppData\\Local\\Programs\\Ollama\\ollama.exe',
      'C:\\Werkzeuge\\ollama.exe',
      'C:\\Windows\\ollama.exe'
    ])
    expect(installCandidates('win32', {}, 'C:\\Users\\ich')).toEqual([])
  })

  it('prüft unter Linux /usr/local/bin des Installationsskripts und den PATH', () => {
    expect(installCandidates('linux', { PATH: '/home/ich/bin' }, '/home/ich')).toEqual([
      '/usr/local/bin/ollama',
      '/usr/bin/ollama',
      '/home/ich/bin/ollama'
    ])
  })

  it('meldet installiert, sobald ein Ort existiert, und sonst nicht', async () => {
    const seen: string[] = []
    const found = async (file: string) => {
      seen.push(file)
      return file === '/opt/homebrew/bin/ollama'
    }
    expect(await ollamaInstalled('darwin', {}, '/Users/ich', found)).toBe(true)
    expect(seen.at(-1)).toBe('/opt/homebrew/bin/ollama')
    expect(await ollamaInstalled('linux', {}, '/home/ich', async () => false)).toBe(false)
  })

  it('findet eine echte Datei im PATH auf der Platte', async () => {
    // Nach dem System, auf dem der Test läuft: Unter Windows trennt `;` den PATH (ein `C:\…` zerfiele an `:`), und
    // gesucht wird `ollama.exe`.
    const windows = process.platform === 'win32'
    const folder = await mkdtemp(join(tmpdir(), 'ollama-'))
    try {
      await writeFile(join(folder, windows ? 'ollama.exe' : 'ollama'), '')
      expect(await ollamaInstalled(windows ? 'win32' : 'linux', { PATH: folder }, folder)).toBe(true)
    } finally {
      await rm(folder, { recursive: true, force: true })
    }
  })
})
