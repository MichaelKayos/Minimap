// Teil-Entwurf und Nachliefern eines Beta-Releases (release-workflow/07, Entscheidungen 27 und 28), ohne GitHub.
import { describe, expect, it } from 'vitest'
import { draftPlan, releaseParts, runMarker } from '../../../scripts/lib/release-draft.mjs'

const [version, sha] = ['0.1.0-beta.7', '9da0949']
const files = {
  windows: 'Minimap-Setup-0.1.0-beta.7-9da0949-x64.exe',
  macos: 'Minimap-0.1.0-beta.7-9da0949-arm64-mac.zip',
  linux: 'Minimap-0.1.0-beta.7-9da0949-x86_64.AppImage'
}

describe('releaseParts', () => {
  it('meldet mit allen drei Paketen nichts als fehlend', () => {
    expect(releaseParts([...Object.values(files), 'SHA256SUMS.txt'], version, sha)).toEqual({
      present: ['windows', 'macos', 'linux'],
      missing: []
    })
  })

  it('nennt die fehlenden Systeme in fester Reihenfolge', () => {
    expect(releaseParts([files.linux, files.windows], version, sha)).toEqual({
      present: ['windows', 'linux'],
      missing: ['macos']
    })
    expect(releaseParts([files.linux], version, sha)).toEqual({ present: ['linux'], missing: ['windows', 'macos'] })
  })

  it('zählt nur Pakete genau dieser Version und dieses Commits', () => {
    const other = ['Minimap-0.1.0-beta.6-9da0949-arm64-mac.zip', 'Minimap-0.1.0-beta.7-1234567-x86_64.AppImage']
    expect(releaseParts([files.windows, ...other], version, sha)).toEqual({
      present: ['windows'],
      missing: ['macos', 'linux']
    })
  })

  it('meldet ein Problem, wenn kein Paket da ist', () => {
    expect(releaseParts(['SHA256SUMS.txt'], version, sha)).toEqual({ problem: expect.stringContaining('Kein Paket') })
  })
})

describe('draftPlan', () => {
  const tag = 'v0.1.0-beta.7'
  const runId = '49782938888'
  const own = { tag_name: tag, draft: true, body: `Text\n\n${runMarker(runId)}\n` }

  it('legt an, wenn es zum Tag kein Release gibt', () => {
    expect(draftPlan([{ tag_name: 'v0.1.0-beta.6', draft: false, body: '' }], tag, runId)).toEqual({ mode: 'create' })
    expect(draftPlan([], tag, runId)).toEqual({ mode: 'create' })
  })

  it('ergänzt den Entwurf desselben Laufs', () => {
    expect(draftPlan([own], tag, runId)).toEqual({ mode: 'update' })
  })

  it('bricht bei einem veröffentlichten Release ab', () => {
    expect(draftPlan([{ ...own, draft: false }], tag, runId)).toEqual({
      problem: expect.stringContaining('veröffentlicht')
    })
  })

  it('bricht bei einem Entwurf aus einem anderen Lauf oder ohne Markierung ab', () => {
    expect(draftPlan([own], tag, '49782938889')).toEqual({ problem: expect.stringContaining('anderer Lauf') })
    expect(draftPlan([{ ...own, body: null }], tag, runId)).toEqual({
      problem: expect.stringContaining('anderer Lauf')
    })
  })

  it('bricht ab, wenn es zum Tag mehrere Releases gibt', () => {
    expect(draftPlan([own, own], tag, runId)).toEqual({ problem: expect.stringContaining('2 Releases') })
  })

  it('erkennt die Lauf-ID nur ganz, nicht als Anfang einer längeren', () => {
    expect(runMarker(4978)).toBe('<!-- pakete-run: 4978 -->')
    expect(draftPlan([{ ...own, body: runMarker('497829388881') }], tag, runId)).toHaveProperty('problem')
  })
})
