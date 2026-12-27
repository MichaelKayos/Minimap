/**
 * Die Abbildung der Berechtigungsprofile im Aufrufkatalog (cli-aufrufe/28, Q10, Q16): je Weg eine Teilmenge der
 * Kennungen, jeder Eintrag einer des Wegs, `read-only` fest. Dass die Aufrufe je Profil gleich bleiben, prüfen die
 * Aufzeichnungen unter `tests/unit/main/cli-calls/`.
 */
import { expect, it } from 'vitest'
import { CLI_CALL_PATHS, cliCallPath } from '@src/shared/cli-calls/catalog'
import { composeCall } from '@src/shared/cli-calls/compose'
import { OLLAMA_PROFILES, profileList, profileText, profileValues } from '@src/shared/cli-calls/profiles'
import { PROFILE_IDS, type CallPlan, type ProfileId } from '@src/shared/cli-calls/types'

const offered = (pathId: string) => [...new Set(cliCallPath(pathId)?.profiles?.map((row) => row.profile))]

it('bietet je Weg die Profile nach Q10 und Q16 an', () => {
  expect(offered('claude.chat')).toEqual(['read-only', 'approval', 'workspace', 'full'])
  expect(offered('claude.turn')).toEqual(['read-only', 'workspace', 'full'])
  expect(offered('claude.background')).toEqual(['read-only', 'approval', 'workspace', 'full'])
  expect(offered('claude.terminal')).toEqual(['read-only', 'approval', 'workspace', 'full'])
  expect(offered('antigravity.turn')).toEqual(['read-only', 'workspace', 'full'])
  expect(offered('antigravity.terminal')).toEqual(['read-only', 'workspace', 'full'])
  expect(offered('codex.chat')).toEqual(['read-only', 'approval', 'workspace', 'full'])
  expect(offered('claude.sealed-review')).toEqual([])
  expect([...new Set(OLLAMA_PROFILES.map((row) => row.profile))]).toEqual(['read-only', 'approval'])
})

it('setzt nur Einträge des eigenen Wegs, die je Aufruf gesetzt werden; read-only ist fest', () => {
  for (const path of CLI_CALL_PATHS)
    for (const row of path.profiles ?? []) {
      const entry = path.entries.find((item) => item.id === row.entry)
      expect(entry?.role, path.id + ' ' + row.entry).toBe('call')
      expect(PROFILE_IDS).toContain(row.profile)
      if (row.profile === 'read-only') expect(row.role, path.id + ' ' + row.entry).toBe('protocol')
    }
})

const args = (plan: CallPlan | { reason: string }) => {
  if ('reason' in plan) throw new Error(plan.reason)
  return plan.args
}
const flag = (list: readonly string[], name: string) => {
  const at = list.indexOf(name)
  return at < 0 ? undefined : list[at + 1]
}
const settings = (list: readonly string[]) => JSON.parse(flag(list, '--settings') ?? '{}') as Record<string, unknown>
const chat = (profile: ProfileId, shell?: boolean, values = {}) =>
  composeCall('claude.chat', {}, { values, profile: { id: profile, shell }, input: { kind: 'stream-json', value: '' } })

it('legt die Abbildung des gewählten Profils in den Aufruf, Shell nur als Unterwahl von approval', () => {
  expect(flag(args(chat('approval')), '--tools')).toBe('Read,Glob,Grep,AskUserQuestion,Edit,Write')
  expect(flag(args(chat('approval', true)), '--tools')).toBe('Read,Glob,Grep,AskUserQuestion,Edit,Write,Bash')
  expect(args(chat('approval', true))).not.toContain('--disallowedTools')
  expect(settings(args(chat('approval', true)))['permissions']).toEqual({
    blockReadsOutsideWorkingDirectories: true,
    blockWritesOutsideWorkingDirectories: true,
    ask: ['Edit', 'Write', 'Bash'],
    deny: []
  })
})

it('nimmt --restricted mit full weg und hängt die Werkzeuge des Servers an allow an', () => {
  const full = args(chat('full', false, { 'session-server-allow': { value: JSON.stringify(['mcp__minimap__*']) } }))
  expect(full).not.toContain('--restricted')
  expect(flag(full, '--permission-mode')).toBe('bypassPermissions')
  expect(full).toContain('--allow-dangerously-skip-permissions')
  expect(settings(full)['permissions']).toMatchObject({ allow: ['Edit', 'Write', 'Bash', 'mcp__minimap__*'], deny: [] })
  expect(args(chat('read-only'))).toContain('--restricted')
})

it('weist ein Profil ab, das der Weg nicht anbietet, und Nutzerregeln, die fehlen', () => {
  const turn = (profile: ProfileId, userRules?: string) =>
    composeCall(
      'claude.turn',
      {},
      { values: {}, profile: { id: profile, userRules }, input: { kind: 'stdin-text', value: '' } }
    )
  expect(turn('approval')).toEqual({ reason: 'value-invalid' })
  expect(turn('full')).toEqual({ reason: 'value-invalid' })
  const full = args(turn('full', JSON.stringify({ allow: ['Bash(git:*)'] })))
  expect(settings(full)['permissions']).toEqual({ allow: ['Bash(git:*)'] })
  expect(full).not.toContain('--tools')
  expect(flag(full, '--permission-mode')).toBe('dontAsk')
})

it('liefert den Prüfungen der Adapter dieselben Werte', () => {
  const table = cliCallPath('claude.chat')!.profiles!
  expect(profileText(table, { id: 'workspace' }, 'permission-mode')).toBe('acceptEdits')
  expect(profileText(table, { id: 'approval', shell: true }, 'tools')).toMatch(/Bash$/)
  expect(profileText(table, { id: 'approval' }, 'tools')).not.toMatch(/Bash/)
  expect(profileList(OLLAMA_PROFILES, 'read-only', 'tools')).toEqual(['none'])
  expect(profileList(OLLAMA_PROFILES, 'full', 'tools')).toBeUndefined()
  expect(profileValues(OLLAMA_PROFILES, { id: 'workspace' })).toBeUndefined()
})

/** Die Modi eines Wegs aus dem Katalog. */
const modesOf = (id: string) => cliCallPath(id)?.modes

it('nennt je Weg mit Modus die Modi zur Wahl als Feld der Abbildung, mit jedem Modus der Abbildung (Q41)', () => {
  expect(modesOf('claude.chat')).toEqual(['plan', 'default', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions'])
  expect(modesOf('claude.turn')).toEqual(modesOf('claude.chat'))
  expect(modesOf('claude.terminal')).toEqual(['plan', 'manual', 'acceptEdits', 'auto', 'dontAsk', 'bypassPermissions'])
  expect(modesOf('claude.background')).toEqual(modesOf('claude.terminal'))
  expect(modesOf('antigravity.terminal')).toEqual(['plan', 'accept-edits', 'auto'])
  expect(modesOf('antigravity.turn')).toEqual(['plan', 'accept-edits', 'auto'])
  expect(modesOf('codex.chat')).toBeUndefined()
  const modeRows = CLI_CALL_PATHS.flatMap((path) =>
    (path.profiles ?? [])
      .filter((row) => row.entry === 'permission-mode' || row.entry === 'mode')
      .map((row) => ({ path, row }))
  )
  for (const { path, row } of modeRows) expect(path.modes, path.id).toContain((row.value as { value: string }).value)
})
