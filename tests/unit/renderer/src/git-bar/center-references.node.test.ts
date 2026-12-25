import { describe, expect, it } from 'vitest'
import { referenceCatalog, referenceLabel, requestBranch } from '@src/renderer/src/git-bar/center-references'
describe('Referenzen im Kontrollzentrum', () => {
  it('trennt Tags, lokale und fremde Branches mit gleichlautenden Namen', () => {
    const catalog = referenceCatalog(
      'refs/heads/release\r\nrefs/tags/release\nrefs/remotes/fork/release\nrefs/remotes/origin/release\nrefs/tags/release\nrefs/stash\n--all\n'
    )
    expect(catalog.names).toHaveLength(4)
    expect(catalog.local).toEqual([{ ref: 'refs/heads/release', label: 'release' }])
    expect(catalog.tags).toEqual([{ ref: 'refs/tags/release', label: 'release' }])
    expect(catalog.remote.map((item) => item.label)).toEqual(['fork/release', 'origin/release'])
    expect(referenceLabel('refs/remotes/fork/main')).toBe('fork/main')
  })
  it('ordnet fremde Branches keiner lokalen PR allein wegen des Namens zu', () => {
    expect(requestBranch('refs/remotes/fork/test', 'main')).toBeNull()
    expect(requestBranch('refs/remotes/origin/topic/test', 'main')).toBe('topic/test')
    expect(requestBranch('refs/heads/topic/test', 'main')).toBe('topic/test')
    expect(requestBranch('HEAD', 'main')).toBe('main')
    expect(requestBranch('refs/tags/release', 'main')).toBeNull()
  })
})
