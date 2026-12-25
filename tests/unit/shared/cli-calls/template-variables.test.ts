/**
 * Vorlagenvariablen in Zusatzargumenten und Zusatzvariablen (cli-aufrufe/35, Q17): nur die Variablen ohne Ticketinhalt
 * (`uses` `cli`), gefüllt in der Zusammensetzung, die Start und Vorschau teilen.
 */
import { describe, expect, it, vi } from 'vitest'
import kontext from '@fixtures/vorlagenvariablen/kontext.json'
import { composeCall } from '@src/shared/cli-calls/compose'
import { previewCall } from '@src/shared/cli-calls/preview'
import { usedVariables, withGitTemplate } from '@src/shared/cli-calls/template'
import type { PathOverrides } from '@src/shared/cli-calls/types'
import { templateVariables } from '@src/shared/template-variables/registry'
import type { TemplateContext } from '@src/shared/template-variables/types'

const context = kontext as unknown as TemplateContext
const input = { kind: 'stream-json', value: '{"type":"user","text":"{{umgebung}}"}\n' } as const
const values = { tools: { value: 'Read' }, 'permission-mode': { value: 'default' } } as const
const compose = (overrides: PathOverrides, template: TemplateContext | undefined = context) =>
  composeCall('claude.chat', overrides, { values, input, ...(template && { template }) })

const argsOf = (plan: ReturnType<typeof compose>) => {
  if ('reason' in plan) throw new Error(plan.reason)
  return plan
}

describe('Vorlagenvariablen im Aufruf (cli-aufrufe/35)', () => {
  it('gilt im Aufruf genau für die acht Variablen ohne Ticketinhalt', () => {
    const cli = templateVariables.filter((variable) => variable.uses.some((entry) => entry.use === 'cli'))
    expect(cli.map((variable) => variable.names.de).sort()).toEqual(
      ['anbieter', 'base', 'branch', 'datum', 'modell', 'projekt', 'sprache', 'umgebung'].sort()
    )
  })

  it('füllt {{umgebung}} in Zusatzargumenten und Zusatzvariablen, {{ticket-titel}} bleibt stehen', () => {
    const plan = argsOf(
      compose({
        extra: ['--add-dir', '{{umgebung}}/docs', '--name={{ticket-titel}}'],
        env: [{ name: 'MEIN_ORT', value: '{{umgebung}} {{ticket-titel}}' }]
      })
    )
    expect(plan.args).toEqual(
      expect.arrayContaining(['--add-dir', '/projekte/minimap/docs', '--name={{ticket-titel}}'])
    )
    expect(plan.env).toMatchObject({ MEIN_ORT: '/projekte/minimap {{ticket-titel}}' })
  })

  it('füllt alle acht, auf Deutsch und Englisch; Variablen aus Ticket oder Feature bleiben Text', () => {
    const de = '{{projekt}}|{{umgebung}}|{{branch}}|{{base}}|{{anbieter}}|{{modell}}|{{datum}}|{{sprache}}'
    const en = '{{project}}|{{environment}}|{{provider}}|{{model}}|{{date}}|{{language}}'
    const ticket = '{{ticket}}|{{feature}}|{{auftrag}}|{{spalte}}|{{epic-titel}}|{{worktree}}'
    const plan = argsOf(
      compose({
        env: [
          { name: 'A', value: de },
          { name: 'B', value: en },
          { name: 'C', value: ticket }
        ]
      })
    )
    expect(plan.env).toMatchObject({
      A: 'minimap|/projekte/minimap|feature/beispiel|main|claude|opus|2026-12-21|de',
      B: 'minimap|/projekte/minimap|claude|opus|2026-12-21|de',
      C: ticket
    })
  })

  it('lässt die Eingabe und die Werte des Katalogs unberührt', () => {
    const plan = argsOf(compose({ extra: ['--add-dir', '{{umgebung}}'] }))
    expect(plan.stdin).toBe(input.value)
  })

  it('füllt auch ohne Kontext (Q26): was der Aufruf nicht nennt, wird leer, ein leeres Argument fällt weg', () => {
    const overrides = {
      extra: ['--add-dir', 'docs', '{{umgebung}}', 'x-{{datum}}'],
      env: [{ name: 'A', value: '{{datum}}' }]
    }
    const plan = argsOf(composeCall('claude.chat', overrides, { values, input }))
    expect(plan.args).toEqual(expect.arrayContaining(['--add-dir', 'docs', 'x-']))
    expect(plan.args.some((arg) => arg.includes('{{'))).toBe(false)
    expect(plan.env).not.toHaveProperty('A')
  })

  it.each<[string, PathOverrides, number]>([
    ['nicht für Umgebung und Unbekanntes', { extra: ['{{umgebung}}', '{{ticket-titel}}'] }, 0],
    ['für den Branch in einem Zusatzargument', { extra: ['--x={{branch}}'] }, 1],
    ['für die Basis in einer Zusatzvariable', { env: [{ name: 'B', value: '{{base}}' }] }, 1]
  ])('liest Git nur, wenn die Zusätze es brauchen: %s', async (_name, overrides, reads) => {
    const branches = vi.fn(async () => ({ branch: 'b', base: 'main' }))
    const { template } = await withGitTemplate('claude.chat', { values, input }, overrides, '/projekt', branches)
    expect(branches).toHaveBeenCalledTimes(reads)
    expect(template?.git).toEqual(reads ? { branch: 'b', base: 'main' } : undefined)
  })

  it('nimmt den Anbieter aus dem Weg, wenn der Kontext ihn nicht nennt', () => {
    const plan = argsOf(compose({ env: [{ name: 'A', value: '{{anbieter}}' }] }, { environment: context.environment }))
    expect(plan.env).toMatchObject({ A: 'claude' })
  })

  it('prüft nach dem Füllen: ein gesperrtes Flag bleibt gesperrt', () => {
    expect(compose({ extra: ['{{branch}}'] }, { git: { branch: '--permission-mode', base: 'main' } })).toEqual({
      reason: 'flag-locked'
    })
  })

  it('die Vorschau zeigt den gefüllten Wert, wie der Start ihn nimmt', () => {
    const overrides: PathOverrides = {
      extra: ['--add-dir', '{{umgebung}}', '{{ticket-titel}}'],
      env: [
        { name: 'MEIN_ORT', value: '{{projekt}}' },
        { name: 'GEHEIM', value: '{{umgebung}}/geheimer-pfad', secret: true }
      ]
    }
    const preview = previewCall('claude.chat', overrides, undefined, context)
    if ('reason' in preview) throw new Error(preview.reason)
    expect(preview.args).toEqual(expect.arrayContaining(['--add-dir', '/projekte/minimap', '{{ticket-titel}}']))
    expect(preview.env).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: 'MEIN_ORT', value: 'minimap' }),
        expect.objectContaining({ name: 'GEHEIM', value: '…' })
      ])
    )
    const started = argsOf(compose(overrides))
    const extra = (args: readonly string[]) => args.slice(args.indexOf('--add-dir'), args.indexOf('--add-dir') + 3)
    expect(extra(preview.args)).toEqual(extra(started.args))
  })
})

describe('Die benutzten Variablen eines Wegs (cli-aufrufe/10, Q23)', () => {
  it('nennt jede Variable aus Zusatzargumenten und Zusatzvariablen einmal, auch aus geheimen Werten', () => {
    const overrides: PathOverrides = {
      extra: ['--name', '{{projekt}}-{{branch}}', '{{branch}}'],
      env: [{ name: 'TOKEN', value: '{{datum}}', secret: true }]
    }
    expect(usedVariables(overrides)).toEqual(['project', 'branch', 'date'])
    expect(usedVariables({ extra: ['--verbose'] })).toEqual([])
  })

  it('übergeht Variablen mit Ticketinhalt, die Zusätze nicht nehmen', () => {
    expect(usedVariables({ extra: ['{{ticket}}'] })).toEqual([])
  })
})
