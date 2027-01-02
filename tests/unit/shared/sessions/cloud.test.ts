import { expect, it } from 'vitest'
import { isCloudRequest } from '@src/shared/sessions/cloud'

const attach = (url: string, prompt = '') => isCloudRequest('claude', prompt, { kind: 'claude-attach', url })
const start = (prompt: string) => isCloudRequest('claude', prompt, { kind: 'claude-start' })

it.each(['session_01A-b_c', 'cse_01A-b_c'])('verbindet %s als Kennung oder Webadresse, nie als Auftrag', (id) => {
  for (const target of [id, 'https://claude.ai/code/' + id]) {
    expect(attach(target)).toBe(true)
    expect(attach(target, 'Zusätzlicher Auftrag')).toBe(false)
    expect(start(target)).toBe(false)
    expect(start('  ' + target + '\n')).toBe(false)
  }
})

it.each([
  '',
  'session_',
  'cse_',
  'anderes_A',
  'cse_A\n',
  'cse_A/B',
  ' cse_A',
  '--help',
  'http://claude.ai/code/cse_A',
  'https://claude.ai.example.org/code/session_A',
  'https://claude.ai@anderer.host/code/cse_A',
  'https://name@claude.ai/code/session_A',
  'https://claude.ai/code/../code/cse_A',
  'https://claude.ai/code/session_A/',
  'https://claude.ai/code/cse_A?query',
  'https://claude.ai/code/session_A#fragment',
  'https://claude.ai/code/cse_A%2FB'
])('verwirft das Verbindungsziel %j', (target) => {
  expect(attach(target)).toBe(false)
})

it('begrenzt die Kennung unabhängig von der Länge der Webadresse', () => {
  for (const prefix of ['cse_', 'https://claude.ai/code/session_']) {
    const target = prefix + 'A'.repeat(160)
    expect(attach(target)).toBe(true)
    expect(attach(target + 'A')).toBe(false)
  }
})

it.each(['', '  \n', '   --help', 'text\0', 'A\u001bB', 'claude.ai/code/cse_A', 'http://claude.ai/code/session_A'])(
  'weist den Claude-Auftrag %j ab',
  (prompt) => expect(start(prompt)).toBe(false)
)

it('erlaubt Kennungen im Fließtext, Absätze und bis zu 12 000 Zeichen', () => {
  expect(start('Lies cse_A\nund\tprüfe session_B.')).toBe(true)
  expect(start('X'.repeat(12000))).toBe(true)
  expect(start('X'.repeat(12001))).toBe(false)
})

it('hält die Auslegung als Claude-Kennung auf Claude beschränkt', () => {
  expect(isCloudRequest('codex', '', { kind: 'claude-attach', url: 'cse_A' })).toBe(false)
  expect(isCloudRequest('codex', 'cse_A', { kind: 'codex-start', branch: 'main', environment: 'env_A' })).toBe(true)
})
