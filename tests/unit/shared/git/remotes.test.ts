import { describe, expect, it } from 'vitest'
import { remotesFromConfig } from '@src/shared/git/remotes'

describe('remotesFromConfig (git-integration/08)', () => {
  it('liest alle Remotes in Reihenfolge aus .git/config ohne Duplikate', () => {
    const config = [
      '[core]',
      '\trepositoryformatversion = 0',
      '[remote "origin"]',
      '\turl = git@github.com:org/repo.git',
      '[branch "main"]',
      '\tremote = origin',
      '[remote "upstream"]',
      '\turl = git@github.com:up/repo.git',
      '[remote "origin"]',
      '\tfetch = +refs/heads/*:refs/remotes/origin/*'
    ].join('\n')
    expect(remotesFromConfig(config)).toEqual(['origin', 'upstream'])
  })

  it('überspringt unsichere oder leere Remote-Namen und leere Dateien', () => {
    const config = ['[remote ""]', '[remote "--upload-pack=x"]', '[remote "fork/dev"]', '[remote "fork-1"]'].join('\n')
    expect(remotesFromConfig(config)).toEqual(['fork/dev', 'fork-1'])
    expect(remotesFromConfig('')).toEqual([])
  })
})
