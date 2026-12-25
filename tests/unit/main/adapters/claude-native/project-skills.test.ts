import { probe } from './test-protocol'
import { it, expect, vi } from 'vitest'
import { join } from 'node:path'
import { mkdtemp, realpath, rm, writeFile, mkdir } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { parse } from 'valibot'
import { absolutePath } from '@src/shared/brands'
import { nativeOpen, nativeStart } from '@src/shared/sessions/native-provider'
import { environmentFiles } from '@src/main/adapters/node-files/text-files'
import { projectSkills } from '@src/main/adapters/claude-native/project-skills'
import { nativeClaudeProvider } from '@src/main/adapters/claude-native'
import type { Print } from '@src/main/adapters/claude-native/access'
import { cliCallsOver } from '@tests/fakes/cli-calls'

async function setup(cleanup: (fn: () => Promise<void>) => void) {
  const cwd = absolutePath(await realpath(await mkdtemp(join(tmpdir(), 'minimap-skills-'))))
  cleanup(() => rm(cwd, { recursive: true, force: true }))
  async function write(id: string, text: string) {
    const dir = join(cwd, '.claude', 'skills', id)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, 'SKILL.md'), text)
  }
  return { cwd, write, catalog: projectSkills(cwd, environmentFiles) }
}

it('übernimmt nur ausgewählte statische Projekt-Skills in ihrer geprüften Fassung', async ({ onTestFinished }) => {
  const { write, catalog, cwd } = await setup(onTestFinished)
  expect(await catalog.list()).toEqual({ value: [] })
  await write('review', '---\nname: review\n---\nPrüfe den Vergleich.')
  await write('private', '---\nuser-invocable: false\n---\nIntern')
  await write('hook', '---\nhooks: { PreToolUse: [] }\n---\nNicht ausführen')
  await write('dynamic', '!' + String.fromCharCode(96) + 'git status' + String.fromCharCode(96))
  await write('invalid', '---\nname: [\n---\nTest')
  await write('no spaces', 'Geheim')
  expect(await catalog.resolve([{ kind: 'skill', id: 'review' }])).toBeUndefined()
  const result = await catalog.list()
  expect(result).toMatchObject({ value: ['review'], unreadable: ['invalid'] })
  const refs = [{ kind: 'skill' as const, id: 'review', version: result.versions?.[0]?.version }]
  expect((await catalog.resolve(refs))?.get('review')).toBe('Prüfe den Vergleich.')
  await write('review', 'Anderer Stand')
  expect(await catalog.list()).toMatchObject({ value: ['review'] })
  expect(await catalog.resolve(refs)).toBeUndefined()
  expect(await projectSkills(cwd, undefined).list()).toEqual({ reason: 'unsupported' })
  const moved = projectSkills(cwd, { ...environmentFiles, resolve: async () => ({ kind: 'outside' }) })
  expect(await moved.list()).toEqual({ value: [] })
})
it('nimmt eine einzeilige Beschreibung mit Doppelpunkt an, ohne Hooks oder Sperren zu übersehen', async ({
  onTestFinished
}) => {
  const { write, catalog } = await setup(onTestFinished)
  await write('lang', '---\nname: lang\ndescription: Prüft "alles": Tests, Typen\n---\nPrüfe.')
  await write('windows', '---\r\ndescription: Prüft: Tests\r\nname: windows\r\n---\r\nPrüfe.')
  await write('hook', '---\ndescription: Prüft: Tests\nhooks: { PreToolUse: [] }\n---\nNicht ausführen')
  await write('intern', '---\ndescription: Prüft: Tests\nuser-invocable: false\n---\nIntern')
  await write('doppelt', '---\ndescription: Prüft: Tests\nname: a: b\n---\nTest')
  const result = await catalog.list()
  expect(result).toMatchObject({ value: ['lang', 'windows'], unreadable: ['doppelt'] })
})

it('lässt einen Skill mit einem Platzhalter ohne Anführungszeichen wählbar', async ({ onTestFinished }) => {
  const { write, catalog } = await setup(onTestFinished)
  await write('vorlage', '---\nname: vorlage\ndescription: Baut\nargument-hint: {{path}}\n---\nBaue.')
  const result = await catalog.list()
  expect(result).toMatchObject({ value: ['vorlage'] })
  expect(result).not.toHaveProperty('unreadable')
})

it('liest jeden Skill dieses Projekts wie der native Chat', async () => {
  const root = absolutePath(await realpath(process.cwd()))
  const result = await projectSkills(root, environmentFiles).list()
  expect(result).not.toHaveProperty('unreadable')
  if (!('value' in result)) throw new Error(result.reason)
  for (const id of ['live-check', 'pr-retro', 'prove-pr-done', 'start-pr']) expect(result.value).toContain(id)
})

it('sendet Anweisungen als Text über stdin, lässt die CLI-Rechte unverändert und sperrt unterschobene Inhalte', async ({
  onTestFinished
}) => {
  const { write, cwd } = await setup(onTestFinished)
  const sessionId = 'e27bedb3-e7c3-49ad-b11b-a1a8435f1072'
  await write('plan', 'Prüfe den Quelltext.')
  const print = vi.fn<Print>(async (args, _options, stdout) => {
    if (probe(args, stdout)) return { exitCode: 0, stderr: '' }
    if (args.includes('auth'))
      stdout(
        JSON.stringify({
          loggedIn: true,
          email: 'local@example.invalid',
          orgId: 'org',
          authMethod: 'claude.ai',
          apiProvider: 'firstParty',
          subscriptionType: 'pro'
        })
      )
    else {
      stdout(
        JSON.stringify({ type: 'system', subtype: 'init', session_id: sessionId, tools: [], mcp_servers: [] }) + '\n'
      )
      stdout(
        JSON.stringify({ type: 'result', session_id: sessionId, is_error: false, subtype: 'success', result: 'OK' }) +
          '\n'
      )
    }
    return { exitCode: 0, stderr: '' }
  })
  const provider = nativeClaudeProvider(
    {
      id: 'linux',
      printClaude: print,
      claudeDir: () => '',
      managedSettingsDir: () => '',
      shellVariables: async () => ({})
    },
    { available: async () => true, permissions: async () => ({}) },
    environmentFiles,
    undefined,
    undefined,
    cliCallsOver(print)
  )
  const auth = await provider.connection()
  if (auth.state !== 'ready') throw Error('Anmeldung fehlt')
  const open = parse(nativeOpen, { sessionId, cwd, accountId: auth.accountId })
  expect(await provider.skills?.(open.sessionId)).toHaveProperty('reason', 'wrong-session')
  expect(await provider.open(open, vi.fn())).toHaveProperty('value')
  expect(await provider.capabilities()).toMatchObject({ value: { features: { skills: 'confirmed' } } })
  const skills = await provider.skills?.(open.sessionId)
  expect(skills).toMatchObject({ value: ['plan'] })
  const start = parse(nativeStart, {
    sessionId,
    runId: 'one',
    config: { cwd, profile: 'read-only', model: 'sonnet', effort: null },
    prompt: '/plan Text',
    references: [{ kind: 'skill', id: 'plan', version: skills?.versions?.[0]?.version }]
  })
  expect(await provider.start({ ...start, contents: [{ index: 0, text: 'Fake' }] })).toHaveProperty(
    'reason',
    'unsupported'
  )
  expect(await provider.start(start)).toEqual({ value: true })
  const [args, options] = print.mock.calls.at(-1)!
  expect(args).toContain('--disable-slash-commands')
  expect(args).toContain('Bash,Edit,Write')
  expect(options.stdin).toContain('Prüfe den Quelltext.')
  expect(args.join(' ')).not.toContain('Prüfe den Quelltext.')
  provider.dispose()
})
