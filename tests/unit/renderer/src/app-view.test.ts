import { describe, expect, it } from 'vitest'
import { appView, loadingLabel } from '../../../../src/renderer/src/app-view'

const ok = { ok: true } as const
const missing = { ok: false, missing: 'claude fehlt', fix: { kind: 'install', command: 'npm i' }, details: '' } as const
const folder = { name: 'a', path: '/a' }

describe('appView', () => {
  it('lädt, bis Umgebung und Prüfung da sind', () => {
    expect(appView(undefined, undefined)).toBe('loading')
    expect(appView(ok, undefined)).toBe('loading')
    expect(appView(undefined, null)).toBe('loading')
    expect(appView(undefined, folder)).toBe('loading')
  })

  it('zeigt den Hinweis, wenn claude fehlt, vor Umgebung und Startseite', () => {
    expect(appView(missing, null)).toBe('startup-hint')
    expect(appView(missing, folder)).toBe('startup-hint')
  })

  it('zeigt die Umgebung oder, bei `null`, die Startseite', () => {
    expect(appView(ok, folder)).toBe('environment')
    expect(appView(ok, null)).toBe('start')
  })
})

describe('loadingLabel', () => {
  it('wartet erst auf die Umgebung, dann auf die Prüfung', () => {
    expect(loadingLabel(undefined)).toBe('opening')
    expect(loadingLabel(null)).toBe('checking')
    expect(loadingLabel(folder)).toBe('checking')
  })
})
