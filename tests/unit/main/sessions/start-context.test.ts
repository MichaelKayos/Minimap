import { describe, expect, it } from 'vitest'
import { fillStartInput } from '@src/main/sessions/start-context'
import type { StartInput } from '@src/main/ports/claude-cli'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

/** Nur die Felder, die der Schritt liest. */
const input = (fields: Partial<StartInput>): StartInput => fields as StartInput

const repo = () =>
  fakeGitCli({
    currentBranch: gitOutput('feature/x\n'),
    listBranches: gitOutput('refs/heads/main\nrefs/heads/feature/x'),
    remoteBranches: gitOutput('')
  })
const place = { environmentPath: '/projekte/minimap', cwd: '/projekte/minimap/sub', worktree: undefined }
const today = new Date(2026, 11, 21, 23, 30)

describe('fillStartInput (cli-aufrufe/36)', () => {
  it('liest Branch und Basis außerhalb eines Worktrees über den Git-Port im Startordner', async () => {
    const gitCli = repo()
    const filled = await fillStartInput({ gitCli }, input({ prompt: 'Auf {{branch}} von {{base}}' }), place, today)
    expect(filled.prompt).toBe('Auf feature/x von main')
    expect(gitCli.calls.map(({ args }) => args[0])).toEqual([
      '/projekte/minimap/sub',
      '/projekte/minimap/sub',
      '/projekte/minimap/sub'
    ])
  })

  it('nimmt im Worktree dessen Werte, wie heute, ohne Git zu fragen', async () => {
    const gitCli = repo()
    const worktree = { name: 'wt-1', branch: 'wt/branch', base: 'develop' }
    const filled = await fillStartInput(
      { gitCli },
      input({ prompt: '{{worktree}} {{branch}} {{base}}' }),
      { ...place, worktree },
      today
    )
    expect(filled.prompt).toBe('wt-1 wt/branch develop')
    expect(gitCli.calls).toEqual([])
  })

  it('lässt ohne Repository Branch und Basis leer', async () => {
    const gitCli = fakeGitCli({ listBranches: gitOutput('', 128), currentBranch: gitOutput('', 128) })
    const filled = await fillStartInput({ gitCli }, input({ prompt: '[{{branch}}|{{base}}]' }), place, today)
    expect(filled.prompt).toBe('[|]')
  })

  it('fragt Git nicht, wenn der Text weder Branch noch Basis nennt', async () => {
    const gitCli = repo()
    await fillStartInput({ gitCli }, input({ prompt: '{{datum}} {{gibts-nicht}}' }), place, today)
    expect(gitCli.calls).toEqual([])
  })

  it('setzt Projekt, Umgebung, Datum, Sprache, Anbieter und Modell ein', async () => {
    const filled = await fillStartInput(
      {},
      input({
        prompt: '{{projekt}} {{umgebung}} {{datum}} {{sprache}} {{anbieter}} {{modell}}',
        providerId: 'gemini',
        model: 'pro'
      }),
      place,
      today
    )
    expect(filled.prompt).toBe('minimap /projekte/minimap 2026-12-21 de gemini pro')
    const standard = await fillStartInput({}, input({ prompt: '{{provider}}:{{model}}.' }), place, today)
    expect(standard.prompt).toBe('claude:.')
  })

  it('lässt einen wörtlichen Prompt und einen Start ohne Prompt unverändert', async () => {
    const gitCli = repo()
    const literal = input({ prompt: '{{branch}} {{datum}}' })
    expect((await fillStartInput({ gitCli, literalPrompt: true }, literal, place, today)).prompt).toBe(literal.prompt)
    const none = input({ name: 'x' })
    const filled = await fillStartInput({ gitCli }, none, place, today)
    expect(filled).toMatchObject({ name: 'x' })
    expect(filled.prompt).toBeUndefined()
    expect(gitCli.calls).toEqual([])
  })
})

describe('Kontext des Starts für Zusatzargumente und Zusatzvariablen (cli-aufrufe/35)', () => {
  it('gibt den Kontext jedem Start mit, auch einem wörtlichen und einem ohne Prompt', async () => {
    const started = input({ providerId: 'gemini', model: 'pro' })
    const filled = await fillStartInput({ literalPrompt: true }, started, place, today)
    expect(filled.template).toMatchObject({
      environment: { name: 'minimap', path: '/projekte/minimap' },
      date: '2026-12-21',
      language: 'de',
      provider: 'gemini',
      model: 'pro'
    })
  })

  it('liest Git für Branch oder Basis in gespeicherten Zusatzargumenten des Anbieters, sonst nicht', async () => {
    const gitCli = repo()
    const callOverrides = { of: (path: string) => (path === 'claude.background' ? { extra: ['--x={{branch}}'] } : {}) }
    const filled = await fillStartInput({ gitCli, callOverrides }, input({ prompt: 'ohne' }), place, today)
    expect(filled.template?.git).toEqual({ branch: 'feature/x', base: 'main' })
    const gemini = repo()
    await fillStartInput({ gitCli: gemini, callOverrides }, input({ providerId: 'gemini' }), place, today)
    expect(gemini.calls).toEqual([])
  })
})
