import { expect, it } from 'vitest'
import { createEcsRegistry } from '@src/shared/studio/ecs-registry'

const component = {
  owner: 'core',
  name: 'status',
  kind: 'component',
  version: { major: 1, minor: 0 },
  schema: [{ name: 'open', type: 'boolean' }],
  inputs: [],
  outputs: ['open'],
  capabilities: []
}
const system = {
  ...component,
  owner: 'org.example',
  kind: 'system',
  inputs: ['request'],
  capabilities: ['tickets.read']
}

it('trennt gleichnamige Komponenten und Systeme nach Anbieter', () => {
  const registry = createEcsRegistry()
  expect(registry.register('core', [component])).toEqual({ ok: true })
  expect(registry.register('org.example', [system])).toEqual({ ok: true })
  expect(registry.find('core:status')).toEqual(component)
  expect(registry.find('org.example:status')).toEqual(system)
})

const next = { ...component, name: 'next' }
it.each([
  [component, 'duplicate-id'],
  [{ ...next, kind: 'system' }, 'duplicate-id'],
  [system, 'wrong-owner'],
  [{ ...component, name: 'a:b' }, 'invalid-definition'],
  [{ ...component, schema: [...component.schema, ...component.schema] }, 'invalid-definition'],
  [{ ...component, schema: [{ name: 'a', type: 'unknown' }] }, 'invalid-definition'],
  [{ ...component, inputs: ['a', 'a'] }, 'invalid-definition'],
  [{ ...component, outputs: [''] }, 'invalid-definition'],
  [{ ...component, capabilities: undefined }, 'invalid-definition'],
  [{ ...component, version: { major: 2, minor: 0 } }, 'unsupported-version'],
  [{ ...component, version: { major: 1, minor: -1 } }, 'invalid-definition']
] as const)('lehnt das gesamte Paket bei %j mit %s ab', (invalid, reason) => {
  const registry = createEcsRegistry()
  registry.register('core', [component])
  expect(registry.register('core', [next, invalid])).toEqual({ reason })
  expect(registry.find('core:next')).toBeUndefined()
  expect(registry.find('core:status')).toEqual(component)
})
it('trennt Ein- und Ausgabe vollständig vom Register', () => {
  const registry = createEcsRegistry()
  const copy = structuredClone(component)
  registry.register('core', [copy])
  copy.schema.length = 0
  registry.find('core:status')?.outputs.pop()
  expect(registry.find('core:status')).toEqual(component)
})

const raw =
  ' { "id":"core:status", "version":{"major":1,"minor":3}, "payload":{"open":true, "f":["\\u0041",1.20e+03,"ä"]} }\r\n'
it('liest bekannte Felder und bewahrt fremde Felder im Originaltext', () => {
  const registry = createEcsRegistry()
  registry.register('core', [component])
  const read = registry.read(raw)
  expect(read).toEqual({ raw, values: { open: true } })
  expect(registry.read(read.raw)).toEqual(read)
})

it.each([
  [raw.replace('core:', 'other:'), 'unknown-id'],
  [raw.replace('"major":1', '"major":2'), 'unsupported-version'],
  [raw.replace('true', '1'), 'invalid-payload'],
  ['{', 'invalid-payload']
])('belässt %s inaktiv und bytegetreu', (text, reason) => {
  const registry = createEcsRegistry()
  registry.register('core', [component])
  const read = registry.read(text)
  expect(read).toEqual({ raw: text, reason })
  expect(registry.read(read.raw)).toEqual(read)
})

it('verlangt auch ohne Pflichtfelder ein Objekt als Nutzdaten', () => {
  const registry = createEcsRegistry()
  registry.register('core', [{ ...component, schema: [] }])
  const text = '{"id":"core:status","version":{"major":1,"minor":0},"payload":[]}'
  expect(registry.read(text)).toEqual({ raw: text, reason: 'invalid-payload' })
})
