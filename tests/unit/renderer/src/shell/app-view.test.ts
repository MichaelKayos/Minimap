import { describe, expect, it } from 'vitest'
import { appView } from '../../../../../src/renderer/src/shell/app-view'

const folder = { name: 'a', path: '/a' }

describe('appView', () => {
  it('lädt nur, bis die Umgebung des Fensters bekannt ist', () => {
    expect(appView(undefined)).toBe('loading')
  })

  it('zeigt die Umgebung oder, bei `null`, die Startseite, ohne auf Claude Code zu warten (app-rahmen/32)', () => {
    expect(appView(folder)).toBe('environment')
    expect(appView(null)).toBe('start')
  })
})
