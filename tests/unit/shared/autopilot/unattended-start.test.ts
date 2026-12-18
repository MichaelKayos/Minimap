import { describe, expect, it } from 'vitest'
import {
  autopilotEntryOf,
  autopilotPermissionMode,
  autopilotTemplate,
  keptAffected,
  keptOutput
} from '@src/shared/autopilot/unattended-start'
import { targets } from '@src/shared/provider-settings'
import { autoModeHidden } from '@src/shared/claude/claude-settings'
import { builtinTemplates } from '@src/shared/workflow/builtin-templates'
import { defaultConfig } from '@src/shared/workflow/config'
import type { SessionTemplate } from '@src/shared/workflow/templates'

const config = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)
const builtin = builtinTemplates('de', config)

/** Eine Datei-Vorlage für die Einstiege `entries`. */
const file = (id: string, entries: SessionTemplate['entries'], defaults: SessionTemplate['defaults'] = []) =>
  ({ id, origin: 'repo', name: id, description: '', prompt: id, entries, defaults }) satisfies SessionTemplate

describe('Einstieg der Vorlage nach dem Typ (always-on-agents/03, Q2, Q25)', () => {
  it('task nimmt auto-ticket, bug nimmt auto-bug-ticket', () => {
    expect(autopilotEntryOf('task')).toBe('auto-ticket')
    expect(autopilotEntryOf('Bug')).toBe('auto-bug-ticket')
  })

  it('Wayfinding und Review haben keinen Einstieg', () => {
    for (const type of ['research', 'prototype', 'grilling', 'review', ''])
      expect(autopilotEntryOf(type)).toBeUndefined()
  })
})

describe('Berechtigungsmodus des Autopiloten (Q15)', () => {
  it('ab Werk „Automatisch“', () => {
    expect(autopilotPermissionMode(undefined, false)).toBe('auto')
  })

  it('blendet die Claude-Konfiguration auto aus, gilt „Änderungen annehmen“', () => {
    expect(autopilotPermissionMode(undefined, true)).toBe('acceptEdits')
    expect(autopilotPermissionMode('auto', true)).toBe('acceptEdits')
  })

  it('ein anderer gewählter Modus bleibt, auch wenn auto ausgeblendet ist', () => {
    expect(autopilotPermissionMode('plan', true)).toBe('plan')
    expect(autopilotPermissionMode('manual', false)).toBe('manual')
  })

  it('„Alles erlauben“ nie, auch nicht aus einer ungültigen Konfiguration', () => {
    expect(autopilotPermissionMode('bypassPermissions', false)).toBe('auto')
    expect(autopilotPermissionMode('bypassPermissions', true)).toBe('acceptEdits')
  })
})

describe('Ob die Claude-Konfiguration auto ausblendet', () => {
  it('disableAutoMode unter permissions oder oben, in jeder Datei', () => {
    expect(autoModeHidden([{ scope: 'user', content: { permissions: { disableAutoMode: 'disable' } } }])).toBe(true)
    expect(autoModeHidden([{ scope: 'managed', content: { disableAutoMode: 'disable' } }])).toBe(true)
  })

  it('ohne den Schlüssel oder mit anderem Wert nicht', () => {
    expect(autoModeHidden([{ scope: 'user', content: { permissions: { defaultMode: 'auto' } } }])).toBe(false)
    expect(autoModeHidden([{ scope: 'user', content: { disableAutoMode: true } }])).toBe(false)
    expect(autoModeHidden([])).toBe(false)
  })
})

describe('Vorlage des Starts (Q26)', () => {
  it('ohne Datei-Vorlagen die eingebaute des Einstiegs', () => {
    expect(autopilotTemplate([], 'auto-ticket', builtin)?.id).toBe('automatisch-umsetzen')
    expect(autopilotTemplate([], 'auto-bug-ticket', builtin)?.id).toBe('bug-automatisch-beheben')
  })

  it('die gewählte, wenn der Einstieg sie anbietet', () => {
    const files = [file('a-erst', ['auto-ticket'], ['auto-ticket']), file('b-gewaehlt', ['auto-ticket'])]
    expect(autopilotTemplate(files, 'auto-ticket', builtin, 'b-gewaehlt')?.id).toBe('b-gewaehlt')
  })

  it('eine gewählte, die es nicht mehr gibt oder die den Einstieg nicht anbietet: die Standardvorlage', () => {
    const files = [file('a-erst', ['auto-ticket'], ['auto-ticket']), file('fremd', ['ticket'])]
    expect(autopilotTemplate(files, 'auto-ticket', builtin, 'weg')?.id).toBe('a-erst')
    expect(autopilotTemplate(files, 'auto-ticket', builtin, 'fremd')?.id).toBe('a-erst')
  })

  it('wechselt bei einer unpassenden Bindung weder Anbieter noch Vorlage', () => {
    const standard = file('standard', ['auto-ticket'], ['auto-ticket'])
    const chosen = file('gewählt', ['auto-ticket'])
    const choose = (agent: SessionTemplate['agent']) =>
      autopilotTemplate([standard, { ...chosen, agent }], 'auto-ticket', builtin, chosen.id)
    expect(choose({ mode: 'portable', requires: ['terminal'] })?.id).toBe(chosen.id)
    expect(choose({ mode: 'portable', requires: ['read-only'] })).toBeUndefined()
    expect(choose({ mode: 'bound', target: targets.chat })).toBeUndefined()
    expect(choose({ mode: 'bound', target: targets.direct })).toBeUndefined()
    expect(choose({ mode: 'bound', target: targets.background })?.id).toBe(chosen.id)
  })
  it('prüft Modell und Aufwand der Standardvorlage gegen die eigenen Einstellungen des Autopiloten', () => {
    const agent = {
      mode: 'configured',
      target: targets.background,
      model: 'sonnet',
      effort: null,
      profile: 'default'
    } as const
    const list = [{ ...file('vorgabe', ['auto-ticket'], ['auto-ticket']), agent }]
    expect(autopilotTemplate(list, 'auto-ticket', builtin)).toBeUndefined()
    expect(autopilotTemplate(list, 'auto-ticket', builtin, undefined, { model: 'opus' })).toBeUndefined()
    expect(
      autopilotTemplate(list, 'auto-ticket', builtin, undefined, { model: 'sonnet', effort: 'high' })
    ).toBeUndefined()
    expect(autopilotTemplate(list, 'auto-ticket', builtin, undefined, { model: 'sonnet' })?.id).toBe('vorgabe')
  })
  it('ohne Angebot keine', () => {
    expect(autopilotTemplate([], 'auto-ticket', [])).toBeUndefined()
  })
})

describe('Aufbewahrte Ausgabe (Q33)', () => {
  it('kurze Ausgabe bleibt, lange behält das Ende', () => {
    expect(keptOutput('kurz')).toBe('kurz')
    // Höchstens 64 000 Zeichen bleiben (`KEPT_OUTPUT_CHARS`).
    const long = `${'a'.repeat(64_000)}ENDE`
    const kept = keptOutput(long)
    expect(kept).toHaveLength(64_000)
    expect(kept.endsWith('ENDE')).toBe(true)
  })
})

describe('Befehle oder Dateien einer Ursache (Q82)', () => {
  it('ohne eine kein Feld; sonst die ersten 50, jede mit höchstens 4 096 Zeichen', () => {
    expect(keptAffected([])).toBeUndefined()
    expect(keptAffected(['npm ci', '.env'])).toEqual(['npm ci', '.env'])
    const many = keptAffected(Array.from({ length: 60 }, (_, at) => `datei-${at}`))
    expect(many).toHaveLength(50)
    expect(many?.[0]).toBe('datei-0')
    expect(keptAffected(['x'.repeat(5_000)])?.[0]).toHaveLength(4_096)
  })
})
