import { extensions } from '../../src/shared/contract/extensions'
import type { FakeTransport } from '../support/fake-transport'

export function extensionDemo(fake: FakeTransport, query: URLSearchParams) {
  if (!query.has('extensions')) return ['plan', 'approval', 'claude'].includes(query.get('sidebar') ?? '')
  const profile = { transport: 'http' as const, command: 'http://127.0.0.1:8080/mcp', folder: '/nordlicht' }
  fake.answer(extensions.execute, (request) => {
    const token = crypto.randomUUID()
    switch (request.action) {
      case 'inspect':
        return { kind: 'setup', ...profile, token }
      case 'list':
        return {
          kind: 'catalog',
          ...profile,
          token,
          partial: false,
          tools: [{ name: 'report', description: 'Status', input: 'file* · string' }]
        }
      case 'review':
        return { kind: 'confirmation', ...profile, token, tool: request.tool, json: request.json }
      case 'call':
        return { kind: 'output', tool: 'report', text: 'OK', partial: false, failed: false }
      case 'cancel':
        return { reason: 'canceled' }
    }
  })
  return true
}
