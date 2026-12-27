import { describe, expect, it } from 'vitest'
import {
  DEFAULT_AUTOPILOT,
  isTriggerColumn,
  readAutopilotConfig,
  startSettingsOf,
  targetRefusal,
  triggerColumn
} from '@src/shared/autopilot/config'
import { defaultConfig } from '@src/shared/workflow/config'
import type { WorkflowConfig } from '@src/shared/workflow/model'

const workflow = defaultConfig(
  { inbox: 'Eingang', clarify: 'Klären', ready: 'Bereit', build: 'Bauen', verify: 'Nachprüfen', closed: 'Geschlossen' },
  'P',
  'F',
  'B'
)

const columns = (...ids: string[]): WorkflowConfig['columns'] => ids.map((id) => ({ id, title: id, color: 'slate' }))

describe('Vorgaben des Autopilots', () => {
  it('ist ab Werk aus, holt eine Session zur Zeit aus „Bereit“ und aus allen Features (Q1, Q3, Q8)', () => {
    expect(DEFAULT_AUTOPILOT).toEqual({
      trigger: 'ready',
      scope: { kind: 'all' },
      on: false,
      concurrency: 1,
      templates: {}
    })
  })
})

describe('Gespeicherte Konfiguration lesen (Q4)', () => {
  it('liest alle gültigen Felder', () => {
    const stored = {
      trigger: 'inbox',
      scope: { kind: 'picked', features: ['alpha'], epics: ['e1'] },
      on: true,
      concurrency: 3,
      templates: { 'auto-ticket': 'eigene', 'auto-bug-ticket': 'bug-eigene' },
      model: 'opus',
      effort: 'high',
      profile: 'approval'
    }
    expect(readAutopilotConfig(stored)).toEqual(stored)
  })

  it('fällt ohne Datei oder bei anderem JSON auf die Vorgaben zurück', () => {
    expect(readAutopilotConfig(undefined)).toEqual(DEFAULT_AUTOPILOT)
    expect(readAutopilotConfig([1, 2])).toEqual(DEFAULT_AUTOPILOT)
    expect(readAutopilotConfig('an')).toEqual(DEFAULT_AUTOPILOT)
  })

  it('setzt nur ein ungültiges Feld auf seine Vorgabe zurück, die übrigen gelten', () => {
    expect(readAutopilotConfig({ on: true, concurrency: 9, trigger: 4, model: 'gpt' })).toEqual({
      ...DEFAULT_AUTOPILOT,
      on: true
    })
    expect(readAutopilotConfig({ concurrency: 2.5, scope: { kind: 'picked' } })).toEqual(DEFAULT_AUTOPILOT)
    expect(readAutopilotConfig({ templates: { 'auto-ticket': 3, 'auto-bug-ticket': 'b' } }).templates).toEqual({
      'auto-bug-ticket': 'b'
    })
  })

  it('liest „Alles erlauben“ nie, weder als Profil noch als altes Wort (Q15)', () => {
    expect(readAutopilotConfig({ profile: 'full' }).profile).toBeUndefined()
    expect(readAutopilotConfig({ permissionMode: 'bypassPermissions' }).profile).toBeUndefined()
  })

  it('liest das alte Wort als Profil (cli-aufrufe Q45); ein gespeichertes Profil geht vor', () => {
    expect(readAutopilotConfig({ permissionMode: 'plan' })).toEqual({ ...DEFAULT_AUTOPILOT, profile: 'read-only' })
    expect(readAutopilotConfig({ permissionMode: 'manual' }).profile).toBe('approval')
    expect(readAutopilotConfig({ permissionMode: 'auto' }).profile).toBe('workspace')
    expect(readAutopilotConfig({ permissionMode: 'acceptEdits' }).profile).toBe('workspace')
    expect(readAutopilotConfig({ permissionMode: 'dontAsk' }).profile).toBe('read-only')
    expect(readAutopilotConfig({ permissionMode: 'plan', profile: 'approval' }).profile).toBe('approval')
    expect(readAutopilotConfig({ permissionMode: 'plan' })).not.toHaveProperty('permissionMode')
  })

  it('erlaubt 1 bis 4 Sessions zugleich (Q8)', () => {
    expect(readAutopilotConfig({ concurrency: 0 }).concurrency).toBe(1)
    expect(readAutopilotConfig({ concurrency: 4 }).concurrency).toBe(4)
    expect(readAutopilotConfig({ concurrency: 5 }).concurrency).toBe(1)
  })
})

describe('Gespeicherte Konfiguration mit den Grenzen des Vertrags (Integration P2-9)', () => {
  it('fällt bei zu langen Werten auf die Vorgabe zurück, statt die Antwort an den Dialog scheitern zu lassen', () => {
    const long = 'x'.repeat(1_001)
    const config = readAutopilotConfig({
      trigger: long,
      scope: { kind: 'picked', features: [long], epics: [] },
      templates: { 'auto-ticket': long, 'auto-bug-ticket': 'gut' }
    })
    expect(config).toMatchObject({ trigger: 'ready', scope: { kind: 'all' }, templates: { 'auto-bug-ticket': 'gut' } })
    expect(config.templates).not.toHaveProperty('auto-ticket')
  })
})

describe('Einstellungen des Starts aus der Konfiguration', () => {
  it('gibt Vorlagen, Auslöserspalte (Q76), Modell, Effort und Profil weiter, ohne Standardwerte', () => {
    expect(startSettingsOf(DEFAULT_AUTOPILOT)).toEqual({ templates: {}, trigger: 'ready' })
    expect(
      startSettingsOf({
        ...DEFAULT_AUTOPILOT,
        templates: { 'auto-ticket': 'x' },
        model: 'sonnet',
        effort: 'low',
        profile: 'read-only'
      })
    ).toEqual({
      templates: { 'auto-ticket': 'x' },
      trigger: 'ready',
      model: 'sonnet',
      effort: 'low',
      profile: 'read-only'
    })
  })
})

describe('Gültige Auslöserspalte (Q35)', () => {
  it('ist eine Spalte links der Zielspalte', () => {
    expect(isTriggerColumn('ready', workflow)).toBe(true)
  })

  it('ist nie die Zielspalte und keine rechts davon', () => {
    expect(isTriggerColumn('build', workflow)).toBe(false)
    expect(isTriggerColumn('verify', workflow)).toBe(false)
    expect(isTriggerColumn('closed', workflow)).toBe(false)
  })

  it('ist keine Spalte von needs-triage oder needs-info', () => {
    expect(isTriggerColumn('inbox', workflow)).toBe(false)
    expect(isTriggerColumn('clarify', workflow)).toBe(false)
  })

  it('ist keine unbekannte Spalte', () => {
    expect(isTriggerColumn('gibt-es-nicht', workflow)).toBe(false)
  })

  it('ist nie die geschlossene Spalte, auch wenn sie links der Zielspalte steht', () => {
    const odd = { ...workflow, columns: columns('inbox', 'clarify', 'closed', 'ready', 'build', 'verify') }
    expect(isTriggerColumn('closed', odd)).toBe(false)
    expect(isTriggerColumn('ready', odd)).toBe(true)
  })

  it('gibt es ohne Zielspalte nicht: Ein abgeholtes Ticket verließe die Auslöserspalte nie', () => {
    expect(isTriggerColumn('ready', { ...workflow, sessionTarget: '' })).toBe(false)
    expect(isTriggerColumn('ready', { ...workflow, sessionTarget: 'weg' })).toBe(false)
  })
})

describe('Welche Auslöserspalte gilt (Q35)', () => {
  it('gilt die eingestellte, wenn sie gültig ist', () => {
    const extra = { ...workflow, columns: columns('inbox', 'clarify', 'ready', 'next', 'build', 'verify', 'closed') }
    expect(triggerColumn('next', extra)).toEqual({ kind: 'set', column: 'next' })
  })

  it('fällt bei einer ungültigen auf die Spalte von ready-for-agent zurück', () => {
    expect(triggerColumn('build', workflow)).toEqual({ kind: 'fallback', column: 'ready' })
    expect(triggerColumn('inbox', workflow)).toEqual({ kind: 'fallback', column: 'ready' })
    expect(triggerColumn('weg', workflow)).toEqual({ kind: 'fallback', column: 'ready' })
  })

  it('nimmt die Spalte, auf die ready-for-agent zeigt, auch wenn sie nicht „ready“ heißt', () => {
    const renamed = {
      ...workflow,
      columns: columns('inbox', 'clarify', 'go', 'build', 'verify', 'closed'),
      mapping: { ...workflow.mapping, 'ready-for-agent': 'go' }
    }
    expect(triggerColumn('build', renamed)).toEqual({ kind: 'fallback', column: 'go' })
  })

  it('fällt auf „ready“ zurück, wenn die Spalte von ready-for-agent selbst nicht taugt', () => {
    const mapped = { ...workflow, mapping: { ...workflow.mapping, 'ready-for-agent': 'build' } }
    expect(triggerColumn('verify', mapped)).toEqual({ kind: 'fallback', column: 'ready' })
  })

  it('gibt keine, wenn auch der Rückfall nicht taugt', () => {
    const mapped = {
      ...workflow,
      columns: columns('inbox', 'clarify', 'build', 'verify', 'closed'),
      mapping: { ...workflow.mapping, 'ready-for-agent': 'build' }
    }
    expect(triggerColumn('build', mapped)).toEqual({ kind: 'none', reason: 'no-fallback' })
  })

  it('gibt ohne Zielspalte keine', () => {
    expect(triggerColumn('ready', { ...workflow, sessionTarget: '' })).toEqual({ kind: 'none', reason: 'no-target' })
    expect(triggerColumn('ready', { ...workflow, sessionTarget: 'weg' })).toEqual({
      kind: 'none',
      reason: 'no-target'
    })
  })
})

describe('Ziel einer Vorlage des Autopiloten (Q76)', () => {
  const ready = triggerColumn('ready', workflow)

  it('taugt, wenn das Ziel rechts der Auslöserspalte liegt, auch ohne eigenes Ziel (`sessionTarget`)', () => {
    expect(targetRefusal({ target: 'build' }, ready, workflow)).toBeUndefined()
    expect(targetRefusal({ target: 'verify' }, ready, workflow)).toBeUndefined()
    expect(targetRefusal({}, ready, workflow)).toBeUndefined()
  })

  it('lehnt ein leeres Ziel und die Auslöserspalte selbst ab: Das Ticket bliebe stehen', () => {
    expect(targetRefusal({ target: '' }, ready, workflow)).toBe('stays')
    expect(targetRefusal({ target: 'ready' }, ready, workflow)).toBe('stays')
  })

  it('lehnt ein Ziel links der Auslöserspalte ab', () => {
    expect(targetRefusal({ target: 'inbox' }, ready, workflow)).toBe('before')
  })

  it('ein unbekanntes Ziel gilt als Zielspalte der Konfiguration', () => {
    expect(targetRefusal({ target: 'gibt-es-nicht' }, ready, workflow)).toBeUndefined()
  })

  it('prüft nichts, solange keine Auslöserspalte gilt', () => {
    expect(targetRefusal({ target: '' }, { kind: 'none', reason: 'no-target' }, workflow)).toBeUndefined()
  })
})
