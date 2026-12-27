import { it, expect, vi } from 'vitest'
import { publicIPv4 } from '@src/main/adapters/node-https/public-ipv4'
import { workflowHttp } from '@src/main/adapters/node-https/workflow-http'
import type { ExternalRequest } from '@src/shared/workflows/external'

const spies = vi.hoisted(() => ({ lookup: vi.fn(), request: vi.fn() }))
vi.mock('node:dns/promises', () => ({ lookup: spies.lookup }))
vi.mock('node:https', () => ({ request: spies.request }))

const input: ExternalRequest = {
  target: 'https://test.example/action',
  method: 'POST',
  mode: 'request',
  body: '{}',
  timeoutMs: 1000,
  compensates: undefined
}

it.each(['127.0.0.1', '169.254.169.254', '10.1.1.1', '172.16.0.2', '192.168.10.1', '::1', '224.0.0.1', '192.0.2.1'])(
  'verweigert nicht öffentliche Ziele wie %s',
  (address) => {
    expect(publicIPv4(address)).toBe(false)
  }
)
it('verweigert Zugangsdaten an fremde Ziele, private Adressen und widerrufene Rechte vor dem Versand', async () => {
  const signal = new AbortController().signal
  expect(await workflowHttp.send(input, 'wert', signal, async () => true)).toEqual({ reason: 'denied' })
  expect(spies.lookup).not.toHaveBeenCalled()
  spies.lookup.mockResolvedValueOnce({ address: '127.0.0.1' }).mockResolvedValueOnce({ address: '8.8.8.8' })
  expect(await workflowHttp.send(input, undefined, signal, async () => true)).toEqual({ reason: 'denied' })
  expect(await workflowHttp.send(input, undefined, signal, async () => false)).toEqual({ reason: 'denied' })
  expect(spies.request).not.toHaveBeenCalled()
})
it('nutzt die geprüfte Adresse mit dem ursprünglichen TLS-Namen und folgt keiner Umleitung', async () => {
  const end = vi.fn()
  spies.lookup.mockResolvedValueOnce({ address: '8.8.8.8' })
  spies.request.mockImplementationOnce((options: unknown, reply: (response: unknown) => void) => {
    expect(options).toMatchObject({
      hostname: '8.8.8.8',
      servername: 'test.example',
      rejectUnauthorized: true,
      path: '/action'
    })
    reply({ destroy: vi.fn(), statusCode: 307 })
    return { end, on: vi.fn() }
  })
  const result = await workflowHttp.send(input, undefined, new AbortController().signal, async () => true)
  expect(result).toEqual({ status: 307 })
  expect(end).toHaveBeenCalledWith('{}')
  expect(spies.request).toHaveBeenCalledTimes(1)
})
