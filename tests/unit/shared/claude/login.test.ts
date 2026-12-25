/** Die Anmeldung aus `claude auth status --json` (mehrere-konten/04), Formen gemessen mit Claude Code 2.1.357. */
import { expect, it } from 'vitest'
import { claudeLogin } from '@src/shared/claude/login'

const signedIn = { loggedIn: true, authMethod: 'claude.ai', apiProvider: 'firstParty' }
const identity = { email: 'a@example.invalid', orgId: 'org' }

it.each([
  ['abgemeldet', { loggedIn: false, authMethod: 'none', apiProvider: 'firstParty' }, 1, 'signed-out'],
  ['Fehlercode', signedIn, 1, 'invalid'],
  ['ohne loggedIn', {}, 0, 'invalid'],
  ['kein JSON', undefined, 0, 'invalid']
])('%s', (_name, data, exitCode, state) => {
  expect(claudeLogin(data, exitCode)).toEqual({ state })
})

it.each([
  ['ANTHROPIC_API_KEY', { ...signedIn, authMethod: 'api_key', apiKeySource: 'ANTHROPIC_API_KEY' }],
  ['apiKeyHelper', { ...signedIn, authMethod: 'api_key_helper', apiKeySource: 'apiKeyHelper' }],
  ['CLAUDE_CODE_OAUTH_TOKEN', { ...signedIn, authMethod: 'oauth_token' }],
  ['Bedrock', { loggedIn: true, authMethod: 'third_party', apiProvider: 'bedrock' }],
  ['Vertex', { loggedIn: true, authMethod: 'third_party', apiProvider: 'vertex' }],
  ['Console', { ...signedIn, subscriptionType: null }],
  ['ohne Anmeldeart', { loggedIn: true }]
])('%s: angemeldet wie jede andere Zugangsart, ohne Abo (D14)', (_name, data) => {
  expect(claudeLogin(data, 0)).toEqual({ state: 'signed-in', subscription: false })
})

it('nennt das Konto und das Abo, wenn die CLI sie nennt', () => {
  const login = { ...signedIn, subscriptionType: 'max' }
  expect(claudeLogin({ ...login, ...identity }, 0)).toEqual({ state: 'signed-in', subscription: true, identity })
  expect(claudeLogin({ ...login, email: null, orgId: null }, 0)).toEqual({ state: 'signed-in', subscription: true })
})
