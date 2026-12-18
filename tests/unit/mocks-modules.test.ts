import { describe, expect, it } from 'vitest'
import { mocksModules } from './mocks-modules'

// Ohne Isolation (infrastructure/27) braucht eine Datei frische Module, wenn sie oder eine ihrer Hilfen `vi.mock` ruft.
// Sonst hingen schon geladene Module noch am echten Modul: `EnvironmentTerminals.test.ts` bekam nach einer Datei, die
// das Terminal geladen hatte, das echte xterm samt Schriftladen und scheiterte („FontFace is not defined“).
const here = (expect.getState().testPath ?? '').replace(/mocks-modules\.test\.ts$/, '')
const testFile = (path: string) => here + path

describe('mocksModules', () => {
  it('findet `vi.mock` in einer Hilfe, die eine Datei nur für ihre Wirkung lädt (`import`)', () => {
    expect(mocksModules(testFile('renderer/src/components/frame/EnvironmentTerminals.test.ts'))).toBe(true)
  })

  it('findet `vi.mock` in einer Hilfe, die eine Datei mit `from` lädt', () => {
    expect(mocksModules(testFile('renderer/src/components/terminal/TerminalPane.test.ts'))).toBe(true)
  })

  it('meldet eine Datei ohne Attrappen', () => {
    expect(mocksModules(testFile('renderer/setup-dom.test.ts'))).toBe(false)
  })
})
