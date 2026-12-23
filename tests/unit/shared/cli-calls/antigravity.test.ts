/** Die Wege von Antigravity im Katalog und was die Zusammensetzung für sie neu kann (cli-aufrufe/05). */
import { expect, it } from 'vitest'
import { AGY_PROBES, agyProbeValues } from '@src/shared/cli-calls/antigravity'
import { cliCallPath } from '@src/shared/cli-calls/catalog'
import { composeCall, requiredFlags } from '@src/shared/cli-calls/compose'
import { MCP_PORT_VARIABLE, MCP_TOKEN_VARIABLE } from '@src/shared/mcp/endpoint'

const turn = cliCallPath('antigravity.turn')!
const role = (flag: string) => turn.entries.find((entry) => entry.name === flag)?.role
const input = { kind: 'argument', value: 'Prompt', schema: '{"type":"object"}' } as const
const values = { mode: { value: 'plan' }, 'print-timeout': { value: '95s' } }

it('nennt die vier Wege von agy mit ihrer Art zu starten', () => {
  const paths = ['turn', 'probe', 'terminal', 'quota'].map((id) => cliCallPath('antigravity.' + id))
  expect(paths.map((path) => [path?.provider, path?.mode])).toEqual([
    ['antigravity', 'pipe'],
    ['antigravity', 'run'],
    ['antigravity', 'terminal'],
    ['antigravity', 'run']
  ])
})

it('führt Protokoll, Richtlinie und Werte je Aufruf des Turns wie in der Spec', () => {
  for (const flag of ['--output-format', '--print', '--json-schema', '--print-timeout'])
    expect(role(flag), flag).toBe('protocol')
  expect(role('--disable-slash-commands')).toBe('policy')
  for (const flag of ['--model', '--mode', '--effort']) expect(role(flag), flag).toBe('call')
})

it('setzt Prompt und Schema als ein Argument mit „=“ ein, den Prompt zuletzt und nichts auf stdin', () => {
  const plan = composeCall('antigravity.turn', { extra: ['--zusatz'] }, { values, input })
  expect(plan).toMatchObject({ stdin: '', mode: 'pipe' })
  expect('args' in plan && plan.args).toEqual([
    '--output-format',
    'stream-json',
    '--disable-slash-commands',
    '--json-schema={"type":"object"}',
    '--mode',
    'plan',
    '--print-timeout',
    '95s',
    '--zusatz',
    '--print=Prompt'
  ])
})

it('nimmt Werte je Aufruf für Protokolleinträge mit perCall, aber keine Abweichung und keinen Prompt als Wert', () => {
  expect(composeCall('antigravity.turn', { entries: { 'print-timeout': { value: '1s' } } }, { values, input })).toEqual(
    { reason: 'flag-locked' }
  )
  expect(composeCall('antigravity.turn', {}, { values: { ...values, print: { value: 'x' } }, input })).toEqual({
    reason: 'flag-locked'
  })
  expect(composeCall('antigravity.turn', { extra: ['--print=anderes'] }, { values, input })).toEqual({
    reason: 'flag-locked'
  })
})

it('weist eine Eingabe falscher Art und einen Prompt mit NUL ab', () => {
  expect(composeCall('antigravity.turn', {}, { values, input: { kind: 'stdin-text', value: 'x' } })).toEqual({
    reason: 'value-invalid'
  })
  expect(composeCall('antigravity.turn', {}, { values, input: { kind: 'argument', value: 'a\0b' } })).toEqual({
    reason: 'value-invalid'
  })
})

it('setzt die Wörter einer Probe ohne Namen und ohne Eingabe zusammen', () => {
  for (const probe of Object.keys(AGY_PROBES) as (keyof typeof AGY_PROBES)[]) {
    const plan = composeCall('antigravity.probe', {}, { values: agyProbeValues(probe) })
    expect('args' in plan && plan.args, probe).toEqual(AGY_PROBES[probe])
  }
  expect(composeCall('antigravity.quota', {}, { values: {} })).toMatchObject({ args: ['usage', '--json'], stdin: '' })
})

it('lässt -i im Terminal mit leerem Prompt weg und verlangt bei Wegen mit Eingabe eine', () => {
  const empty = { kind: 'argument', value: '' } as const
  const plan = composeCall('antigravity.terminal', {}, { values: { mode: { value: 'plan' } }, input: empty })
  expect('args' in plan && plan.args).toEqual(['--mode', 'plan'])
  expect(composeCall('antigravity.terminal', {}, { values: {} })).toEqual({ reason: 'value-invalid' })
  expect(composeCall('antigravity.turn', {}, { values })).toEqual({ reason: 'value-invalid' })
  expect(composeCall('antigravity.probe', {}, { values: agyProbeValues('version'), input: empty })).toEqual({
    reason: 'value-invalid'
  })
})

it('nennt die Variablen des MCP-Endpunkts als Protokollvariablen des Turns', () => {
  const variables = { [MCP_TOKEN_VARIABLE]: 'mm_x', [MCP_PORT_VARIABLE]: '47615' }
  expect(composeCall('antigravity.turn', {}, { values, input, env: variables })).toMatchObject({ env: variables })
})

it('verlangt in --help auch die Protokollflags, deren Wert je Aufruf kommt, aber keine Wörter der Proben', () => {
  expect(requiredFlags('antigravity.turn', {})).toEqual([
    '--output-format',
    '--disable-slash-commands',
    '--json-schema',
    '--mode',
    '--print-timeout',
    '--model',
    '--effort',
    '--resume',
    '--print'
  ])
  expect(requiredFlags('antigravity.quota', {})).toEqual([])
})
