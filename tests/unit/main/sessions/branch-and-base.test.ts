import { describe, expect, it } from 'vitest'
import { readBranchAndBase } from '@src/main/sessions/branch-and-base'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

const heads = (...names: string[]) => gitOutput(names.map((name) => `refs/heads/${name}`).join('\n'))
const originHead = (target: string) =>
  gitOutput(`refs/remotes/origin/HEAD\x00refs/remotes/origin/${target}\x001700000100\x00Ada\x00Init`)

describe('readBranchAndBase (cli-aufrufe/36)', () => {
  it('liest im Repository den Branch und als Basis den Standard-Branch von origin', async () => {
    const cli = fakeGitCli({
      currentBranch: gitOutput('feature/x\n'),
      listBranches: heads('main', 'feature/x'),
      remoteBranches: originHead('develop')
    })
    expect(await readBranchAndBase(cli, '/repo')).toEqual({ branch: 'feature/x', base: 'develop' })
    expect(cli.calls.every(({ args }) => args[0] === '/repo')).toBe(true)
  })

  it('nimmt ohne origin/HEAD main, sonst master als Basis', async () => {
    const withMain = fakeGitCli({
      currentBranch: gitOutput('x\n'),
      listBranches: heads('x', 'main', 'master'),
      remoteBranches: gitOutput('')
    })
    expect(await readBranchAndBase(withMain, '/repo')).toEqual({ branch: 'x', base: 'main' })
    const withMaster = fakeGitCli({ currentBranch: gitOutput('x\n'), listBranches: heads('x', 'master') })
    expect(await readBranchAndBase(withMaster, '/repo')).toEqual({ branch: 'x', base: 'master' })
    const without = fakeGitCli({ currentBranch: gitOutput('x\n'), listBranches: heads('x') })
    expect(await readBranchAndBase(without, '/repo')).toEqual({ branch: 'x', base: '' })
  })

  it('lässt den Branch ohne Branch (detached) leer', async () => {
    const cli = fakeGitCli({ currentBranch: gitOutput('', 1), listBranches: heads('main') })
    expect(await readBranchAndBase(cli, '/repo')).toEqual({ branch: '', base: 'main' })
  })

  it('gibt ohne Repository oder ohne git nichts', async () => {
    const noRepo = fakeGitCli({
      currentBranch: gitOutput('', 128),
      listBranches: gitOutput('', 128),
      remoteBranches: gitOutput('', 128)
    })
    expect(await readBranchAndBase(noRepo, '/ordner')).toBeUndefined()
    expect(await readBranchAndBase(fakeGitCli(), '/ordner')).toBeUndefined()
  })
})
