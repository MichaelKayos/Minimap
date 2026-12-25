/**
 * Vorlagenvariablen auf jedem Weg (cli-aufrufe/35, Nachtrag Q26): Jeder Weg füllt seine Zusätze; was ein Weg nicht
 * kennen kann, lehnt er ab, und die Vorschau nennt es; ein Argument nur aus einer leeren Variable fällt weg.
 */
import { describe, expect, it } from 'vitest'
import { CLI_CALL_PATHS } from '@src/shared/cli-calls/catalog'
import { composeCall } from '@src/shared/cli-calls/compose'
import { previewCall } from '@src/shared/cli-calls/preview'
import { fillExtras } from '@src/shared/cli-calls/template'
import type { CallPlan, PathOverrides } from '@src/shared/cli-calls/types'

const chat = {
  values: { tools: { value: 'Read' }, 'permission-mode': { value: 'default' } },
  input: { kind: 'stream-json', value: 'x\n' }
} as const
const app = { date: '2026-12-22', language: 'de' } as const
const environment = { name: 'minimap', path: '/projekte/minimap' }

const planOf = (plan: CallPlan | { reason: string }): CallPlan => {
  if ('reason' in plan) throw new Error(plan.reason)
  return plan
}

/** Alle acht Variablen als Zusatzargumente; `unavailable` nennt die Stellen derer, die der Weg nicht kennt. */
const eight = ['project', 'environment', 'branch', 'base', 'provider', 'model', 'date', 'language']
const unknownTo = (id: string, provider: 'claude' | 'minimap') =>
  fillExtras({ id, provider }, { extra: eight.map((name) => `{{${name}}}`) }, {}).unavailable?.extra.map(
    (at) => eight[at]
  )

describe('Was ein Weg kennt (Q26)', () => {
  it('nur Minimaps eigene Wege kennen keine Variable', () => {
    const none = CLI_CALL_PATHS.filter((path) => path.knows === 'none').map((path) => path.provider)
    expect(new Set(none)).toEqual(new Set(['minimap']))
    const own = CLI_CALL_PATHS.filter((path) => path.provider === 'minimap')
    expect(own.every((path) => path.knows === 'none')).toBe(true)
    expect(unknownTo('minimap.inbox', 'minimap')).toEqual(eight)
  })

  it('Proben und Kontingent kennen Anbieter, Datum und Sprache, keine Umgebung', () => {
    expect(unknownTo('claude.probe', 'claude')).toEqual(['project', 'environment', 'branch', 'base', 'model'])
    const probe = { values: { version: 'present' } } as const
    const filled = planOf(
      composeCall(
        'claude.probe',
        { env: [{ name: 'TAG', value: '{{datum}}-{{anbieter}}' }] },
        { ...probe, template: app }
      )
    )
    expect(filled.env).toMatchObject({ TAG: '2026-12-22-claude' })
    const unknown = { extra: ['--add-dir', '{{umgebung}}'] }
    expect(composeCall('claude.probe', unknown, { ...probe, template: { ...app, environment } })).toEqual({
      reason: 'value-invalid'
    })
  })

  it('Variablen aus Ticket oder Feature bleiben auch dort Text', () => {
    const plan = planOf(
      composeCall(
        'claude.probe',
        { env: [{ name: 'T', value: '{{ticket-titel}}' }] },
        { values: { version: 'present' } }
      )
    )
    expect(plan.env).toMatchObject({ T: '{{ticket-titel}}' })
  })
})

describe('Leere Variablen (Q26)', () => {
  it('ein Argument nur aus einer leeren Variable fällt weg, eines mit Text behält den Text', () => {
    const overrides = { extra: ['--add-dir', 'docs', '{{branch}}', 'auf-{{branch}}'] }
    const plan = planOf(composeCall('claude.chat', overrides, { ...chat, template: { ...app, environment } }))
    const at = plan.args.indexOf('--add-dir')
    expect(plan.args.slice(at, at + 3)).toEqual(['--add-dir', 'docs', 'auf-'])
  })

  it('auch mehrere leere Variablen ohne Text fallen weg', () => {
    const filled = fillExtras({ id: 'claude.chat', provider: 'claude' }, { extra: ['{{branch}}{{base}}', 'a'] }, app)
    expect(filled.overrides.extra).toEqual(['a'])
  })

  it('eine Zusatzvariable, deren Wert nur eine leere Variable ist, wird nicht gesetzt', () => {
    const overrides: PathOverrides = {
      env: [
        { name: 'ZWEIG', value: '{{branch}}' },
        { name: 'LEER', value: '' }
      ]
    }
    const plan = planOf(composeCall('claude.chat', overrides, { ...chat, template: app }))
    expect(plan.env).not.toHaveProperty('ZWEIG')
    expect(plan.env).toMatchObject({ LEER: '' })
  })

  it('nimmt das Modell aus dem Wert je Aufruf, wenn der Kontext keines nennt', () => {
    const values = { ...chat.values, model: { value: 'opus' } }
    const plan = planOf(composeCall('claude.chat', { extra: ['--name={{modell}}'] }, { ...chat, values }))
    expect(plan.args).toContain('--name=opus')
  })
})

describe('Vorschau einer nicht verfügbaren Variable (Q26)', () => {
  it('nennt sie mit Grund statt eines gefüllten Werts, der Rest bleibt sichtbar', () => {
    const overrides: PathOverrides = {
      extra: ['--add-dir', '{{umgebung}}'],
      env: [
        { name: 'ORT', value: '{{projekt}}' },
        { name: 'TAG', value: '{{datum}}' }
      ]
    }
    const preview = previewCall('codex.quota', overrides, undefined, { ...app, environment })
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.unavailable).toEqual({ reason: 'value-invalid', extra: [1], env: ['ORT'] })
    expect(preview.args).not.toContain('/projekte/minimap')
    expect(preview.env).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'TAG', value: '2026-12-22' })]))
    expect(preview.env.some(({ name }) => name === 'ORT')).toBe(false)
  })

  it('ohne solche Variable fehlt die Angabe', () => {
    const preview = previewCall('claude.chat', { extra: ['{{datum}}'] }, undefined, app)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.unavailable).toBeUndefined()
  })
})
