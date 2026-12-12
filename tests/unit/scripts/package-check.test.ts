// Die Auswahl des Programmpfads je System (technik/184) und der Stand von node-pty, ohne Paket.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { macProgramPath, nodePtyVersionProblem } from '../../../scripts/lib/package-check.mjs'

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
