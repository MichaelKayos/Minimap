import * as v from 'valibot'
import { expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { diagnosticEvent, extensionSample } from '@src/shared/diagnostics/extension'
import { readManifest } from '@src/shared/extension-api/manifest'
import { createTraceStore } from '@src/main/diagnostics/trace-store'
import { bindExtensionDiagnostics } from '@src/main/ipc/plugins/extension-diagnostics'
import type { MainPart } from '@src/main/ipc/plugins/user-extensions'
import { fakeConnection } from '@tests/fakes/connection'
import { probeManifest } from '@tests/support/user-probe'

const a = absolutePath('/a')
const b = absolutePath('/b')
const begin = { phase: 'begin', operation: 'refresh', span: 1 } as const
const finish = { phase: 'end', outcome: 'ok', span: 1 } as const
function setup() {
  let time = 0
  const store = createTraceStore(
    () => undefined,
    () => time,
    () => 1000
  )
  const read = readManifest(probeManifest('demo', { diagnostics: ['refresh'] }))
  if ('reason' in read) throw Error(read.reason)
  const parts = [
    { id: 'demo', key: 'demo.a', code: 'a', manifest: read.manifest },
    { id: 'demo', key: 'demo.b', code: 'b', manifest: read.manifest }
  ]
  let change!: (parts: readonly MainPart[]) => void
  let allowed = true
  const off: string[] = []
  const bridge = bindExtensionDiagnostics(
    {
      onParts(listener) {
        change = listener
        return { dispose() {} }
      }
    },
    store.extensions,
    {
      environmentOf: (key) => (key === 'demo.a' ? a : b),
      keyOf: (_, root) => (root === a ? (allowed ? 'demo.a' : undefined) : 'demo.b'),
      disabled: () => off
    }
  )
  const sender = fakeConnection('extension-host:1', 'extension-host')
  change(parts)
  bridge.opened(sender)
  return {
    bridge,
    parts,
    change,
    sender,
    read: store.ports.openMonitor().extensionSamples,
    off,
    advance: (ms: number) => {
      time += ms
    },
    revoke: () => {
      allowed = false
    }
  }
}
it('bindet Messungen an den Ordner und beendet nur die abgemeldete Instanz', () => {
  const { bridge, parts, change, sender, read, advance } = setup()
  bridge.receive(sender, 'demo.a', begin)
  bridge.receive(sender, 'demo.b', begin)
  advance(15)
  change(parts.slice(1))
  bridge.receive(sender, 'demo.a', finish)
  bridge.receive(sender, 'demo.b', finish)
  expect(read(a)).toMatchObject([{ extension: 'demo', operation: 'refresh', durationMs: 15, outcome: 'aborted' }])
  expect(read(b)).toMatchObject([{ outcome: 'ok' }])
  expect(read()).toEqual([])
  expect(v.is(extensionSample, read(a)[0])).toBe(true)
  expect(JSON.stringify(read(a))).not.toContain('/a')
  bridge.dispose()
})
it('verwirft nicht deklarierte Namen, falsche Besitzer, Freitext, Entzug und späte Antworten', () => {
  const { bridge, sender, read, revoke, off } = setup()
  expect(v.is(diagnosticEvent, { ...begin, environment: b })).toBe(false)
  expect(v.is(diagnosticEvent, { ...begin, text: 'privat' })).toBe(false)
  bridge.receive(sender, 'demo.a', { ...begin, operation: 'secret' })
  bridge.receive(sender, 'demo.a', finish)
  expect(read(a)).toEqual([])
  bridge.receive(sender, 'demo.a', begin)
  const next = fakeConnection('extension-host:2', 'extension-host')
  bridge.opened(next)
  bridge.receive(next, 'demo.a', begin)
  bridge.receive(sender, 'demo.a', finish)
  expect(read(a)).toHaveLength(1)
  revoke()
  bridge.receive(next, 'demo.a', finish)
  expect(read(a).map((s) => s.outcome)).toEqual(['aborted', 'aborted'])
  expect(read(a)[0]?.generation).not.toBe(read(a)[1]?.generation)
  off.push('demo')
  bridge.receive(next, 'demo.b', begin)
  bridge.receive(next, 'demo.b', finish)
  expect(read(b)).toEqual([])
  bridge.dispose()
})
it('begrenzt offene Spannen und den Durchsatz je Instanz unabhängig', () => {
  const { bridge, sender, read, advance } = setup()
  for (let span = 1; span <= 20; span++) bridge.receive(sender, 'demo.a', { ...begin, span })
  for (let span = 1; span <= 20; span++) bridge.receive(sender, 'demo.a', { ...finish, span })
  expect(read(a)).toHaveLength(16)
  for (let span = 21; span <= 90; span++) {
    bridge.receive(sender, 'demo.a', { ...begin, span })
    bridge.receive(sender, 'demo.a', { ...finish, span })
  }
  expect(read(a)).toHaveLength(60)
  bridge.receive(sender, 'demo.b', begin)
  bridge.receive(sender, 'demo.b', finish)
  expect(read(b)).toHaveLength(1)
  advance(60000)
  bridge.receive(sender, 'demo.a', { ...begin, span: 100 })
  bridge.receive(sender, 'demo.a', { ...finish, span: 100, outcome: 'failed' })
  expect(read(a).at(-1)?.outcome).toBe('failed')
  bridge.dispose()
})
