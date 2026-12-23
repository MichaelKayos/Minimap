/** Minimaps eigene Prozesse im Katalog (cli-aufrufe/06): der MCP-Server der App und der Eintrag des Inbox-Programms. */
import { expect, it } from 'vitest'
import { cliCallPath } from '@src/shared/cli-calls/catalog'
import { composeCall, requiredFlags } from '@src/shared/cli-calls/compose'
import { inboxServerValues, MCP_SERVER_SWITCH, mcpServerValues } from '@src/shared/cli-calls/minimap'
import { mcpServerArguments } from '@src/shared/mcp/server-switch'

const server = { kind: 'minimap', profile: '/daten/server', system: 'linux' } as const
const values = mcpServerValues(server)

it('nennt beide Wege als Prozesse, die ein Client über stdio startet, ohne Eingabe', () => {
  for (const id of ['minimap.mcp-server', 'minimap.inbox']) {
    const path = cliCallPath(id)
    expect(path, id).toMatchObject({ provider: 'minimap', mode: 'pipe' })
    expect(path?.input, id).toBeUndefined()
  }
})

it('führt jeden Eintrag als Protokoll, die Tokens geheim, und prüft keinen über --help', () => {
  for (const id of ['minimap.mcp-server', 'minimap.inbox']) {
    const entries = cliCallPath(id)!.entries
    expect(entries.every((entry) => entry.role === 'protocol')).toBe(true)
    expect(requiredFlags(id, {})).toEqual([])
  }
  const variables = cliCallPath('minimap.mcp-server')!.entries.filter((entry) => entry.kind === 'env')
  expect(variables.map((entry) => [entry.name, entry.secret ?? false])).toEqual([
    ['MINIMAP_AGENT_TOKEN', true],
    ['MINIMAP_AGENT_DOOR', false]
  ])
  const inbox = cliCallPath('minimap.inbox')!.entries.filter((entry) => entry.kind === 'env')
  expect(inbox.map((entry) => [entry.name, entry.secret])).toEqual([['MINIMAP_INBOX_TURN', true]])
})

it('setzt den MCP-Server wie heute zusammen: Bündel, Schalter, Profil, unter Linux ohne Anzeige', () => {
  expect(composeCall('minimap.mcp-server', {}, { values })).toEqual({
    path: 'minimap.mcp-server',
    provider: 'minimap',
    mode: 'pipe',
    args: [`${MCP_SERVER_SWITCH}=minimap`, '--user-data-dir=/daten/server', '--ozone-platform=headless'],
    env: {},
    stdin: ''
  })
  const dev = mcpServerValues({ ...server, entry: '/repo/out/main/index.js', system: 'darwin' })
  expect(composeCall('minimap.mcp-server', {}, { values: dev })).toMatchObject({
    args: ['/repo/out/main/index.js', `${MCP_SERVER_SWITCH}=minimap`, '--user-data-dir=/daten/server']
  })
})

it('setzt den Eintrag des Inbox-Programms wie heute zusammen', () => {
  expect(composeCall('minimap.inbox', {}, { values: inboxServerValues('/repo') })).toMatchObject({
    args: ['inbox', '--environment', '/repo']
  })
})

it('lässt keinen Eintrag abweichen: Flags, Zusatzargumente und Zusatzvariablen mit festen Namen ergeben flag-locked', () => {
  const locked = { reason: 'flag-locked' }
  expect(composeCall('minimap.mcp-server', { entries: { 'user-data-dir': { value: '/x' } } }, { values })).toEqual(
    locked
  )
  for (const extra of ['--user-data-dir=/x', `${MCP_SERVER_SWITCH}=studio`, '--ozone-platform=x'])
    expect(composeCall('minimap.mcp-server', { extra: [extra] }, { values }), extra).toEqual(locked)
  for (const name of ['MINIMAP_AGENT_TOKEN', 'minimap_agent_door'])
    expect(composeCall('minimap.mcp-server', { env: [{ name, value: 'x' }] }, { values }), name).toEqual(locked)
  expect(composeCall('minimap.inbox', { extra: ['--environment=/x'] }, { values: inboxServerValues('/r') })).toEqual(
    locked
  )
  expect(
    composeCall(
      'minimap.inbox',
      { env: [{ name: 'MINIMAP_INBOX_TURN', value: 'x' }] },
      { values: inboxServerValues('/r') }
    )
  ).toEqual(locked)
})

it('behält den Schalter, wenn ein Pfad sich nicht zusammensetzen lässt, und startet so nie die ganze App', () => {
  const args = mcpServerArguments({ kind: 'studio', profile: '/daten\0x', system: 'win32' })
  expect(args[0]).toBe(`${MCP_SERVER_SWITCH}=studio`)
  expect(args.some((arg) => arg.includes('\0'))).toBe(true)
})
