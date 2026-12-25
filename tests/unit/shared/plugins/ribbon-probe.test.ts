/**
 * Probe „Entfernen“ für Ribbon-Bereiche (erweiterungen/18): Die Probe-Erweiterung steht hier in der Liste der
 * Kern-Erweiterungen. Ihr Bereich kommt im Ribbon, unter „Gehe zu“ und in den gemerkten Einstellungen an, ohne dass
 * eine Datei des Kerns sie nennt. Ohne sie (`ribbon-areas.test.ts`, `settings.test.ts`) fällt ein gemerkter Wert
 * still auf die Vorgabe zurück.
 */
import { describe, expect, it, vi } from 'vitest'
import { appMenuCommands, type AppMenuCommand } from '@src/shared/app-menu-commands'
import type { Messages } from '@src/shared/i18n'
import { messages } from '@src/shared/i18n/current'
import { isRibbonArea, ribbonAreas, RIBBON_AREAS, STORED_RIBBON_AREAS } from '@src/shared/ribbon-areas'
import { readSettings } from '@src/shared/settings'

vi.mock('@src/shared/plugins', async () => (await import('@tests/support/ribbon-probe')).withRibbonProbe())
vi.mock('@src/shared/plugins/messages', async () => (await import('@tests/support/ribbon-probe')).withProbeTexts())

describe('Probe-Erweiterung mit Ribbon-Bereich in der Liste (erweiterungen/18)', () => {
  it('steht im Ribbon an ihrem Platz, mit Übersicht; die Bereiche des Kerns behalten ihre Folge', () => {
    // Nur die Probe steht in der Liste; die Inbox (erweiterungen/08) und das Studio (erweiterungen/36) fehlen darum hier.
    expect(RIBBON_AREAS).toEqual([
      'workspace',
      'features',
      'probe',
      'workflows',
      'explorer',
      'workContexts',
      'projectMap'
    ])
    expect(isRibbonArea('probe')).toBe(true)
    expect(ribbonAreas.find(({ id }) => id === ('probe' as string))).toEqual({
      id: 'probe',
      overview: true,
      command: 'go-probe'
    })
  })

  it('hat „Gehe zu“ ohne Kürzel unter den Bereichen, vor Workflows, mit dem Namen aus ihrem Katalog', () => {
    const go = (appMenuCommands as Readonly<Record<string, AppMenuCommand & { title(m: Messages): string }>>)[
      'go-probe'
    ]
    expect(go).toMatchObject({ menu: 'go', section: 'areas', window: true })
    expect(go).not.toHaveProperty('keys')
    expect(go?.title(messages())).toBe('Probe')
    const ids = Object.keys(appMenuCommands)
    expect(ids.indexOf('go-probe')).toBe(ids.indexOf('go-workflows') - 1)
    expect(ids.indexOf('go-probe')).toBeGreaterThan(ids.indexOf('go-inbox'))
  })

  it('wird in `sidebarTabs`, Reihenfolge und Ausgeblendeten gemerkt', () => {
    expect(STORED_RIBBON_AREAS).toContain('probe')
    const { values, invalid } = readSettings({
      sidebarTabs: { '/a': 'probe' },
      ribbonOrder: ['probe', 'explorer'],
      ribbonHidden: ['probe']
    })
    expect(invalid).toEqual([])
    expect(values).toMatchObject({
      sidebarTabs: { '/a': 'probe' },
      ribbonOrder: ['probe', 'explorer'],
      ribbonHidden: ['probe']
    })
  })
})
