// Der feste Text eines Beta-Release-Entwurfs (release-workflow/06, Entscheidungen 17 und 24), ohne GitHub.
import { describe, expect, it } from 'vitest'
import { releaseNotes } from '../../../scripts/lib/release-notes.mjs'

const commit = '9da0949f00ba4c0ffee1234567890abcdef01234'
const input = { version: '0.1.0-beta.7', commit, repo: 'MichaelKayos/Minimap', runId: '49782938888' }

function text(missing: string[] = []) {
  const notes = releaseNotes({ ...input, missing })
  if ('problem' in notes) throw new Error(notes.problem)
  return notes.text
}

describe('releaseNotes', () => {
  it('nennt Version und verlinkt den vollen Commit im Repository', () => {
    expect(text()).toContain('Minimap 0.1.0-beta.7')
    expect(text()).toContain(`[\`9da0949\`](https://github.com/MichaelKayos/Minimap/commit/${commit})`)
  })

  it('erklärt SmartScreen und Gatekeeper samt xattr für die unsignierten Pakete', () => {
    expect(text()).toContain('not signed')
    expect(text()).toContain('**More info**, then **Run anyway**')
    expect(text()).toContain('Privacy & Security and click **Open Anyway**')
    expect(text()).toContain('xattr -dr com.apple.quarantine /Applications/Minimap.app')
  })

  it('zeigt das Prüfen der Prüfsummen auf allen drei Systemen und der Herkunft mit dem Repository', () => {
    expect(text()).toContain('sha256sum -c SHA256SUMS.txt')
    expect(text()).toContain('shasum -a 256 -c SHA256SUMS.txt')
    expect(text()).toContain('Get-FileHash .\\Minimap-Setup-…-x64.exe -Algorithm SHA256')
    expect(text()).toContain('gh attestation verify <file> --repo MichaelKayos/Minimap')
  })

  it('sagt, dass die App sich nicht selbst aktualisiert und ein früherer Test-Build vorher weg muss', () => {
    expect(text()).toContain('does not update itself yet')
    expect(text()).toContain('earlier Minimap test build, uninstall it once first')
  })

  it('nimmt das Repository aus der Eingabe, nicht fest eingetragen', () => {
    const notes = releaseNotes({ ...input, repo: 'fork/minimap' })
    expect(notes).toEqual({ text: expect.stringContaining('gh attestation verify <file> --repo fork/minimap') })
    expect(notes).toEqual({ text: expect.not.stringContaining('MichaelKayos') })
  })

  it('weist eine Version ohne Vorabteil, einen kurzen SHA und ein Repository ohne Besitzer zurück', () => {
    expect(releaseNotes({ ...input, version: '0.1.0' })).toEqual({ problem: expect.stringContaining('Version') })
    expect(releaseNotes({ ...input, commit: '9da0949' })).toEqual({ problem: expect.stringContaining('Commit') })
    expect(releaseNotes({ ...input, repo: 'Minimap' })).toEqual({ problem: expect.stringContaining('Repository') })
    expect(releaseNotes({ version: undefined, commit: undefined, repo: undefined, runId: undefined })).toEqual({
      problem: expect.stringContaining('Version')
    })
  })
})

describe('releaseNotes mit fehlenden Systemen (release-workflow/07)', () => {
  it('nennt mit allen drei Paketen kein fehlendes System und zeigt alle Downloads', () => {
    expect(text()).not.toContain('Not included')
    for (const name of ['**Windows x64:**', '**macOS (Apple silicon):**', '**Linux x64:**'])
      expect(text(), name).toContain(name)
  })

  it('nennt ein fehlendes System und lässt seine Zeile unter Downloads weg', () => {
    const notes = text(['macos'])
    expect(notes).toContain('Not included in this build: macOS (Apple silicon). It may be added to this release later.')
    expect(notes).not.toContain('**macOS (Apple silicon):**')
    expect(notes).toContain('**Windows x64:**')
    expect(notes).toContain('**Linux x64:**')
  })

  it('nennt mehrere fehlende Systeme in fester Reihenfolge', () => {
    expect(text(['macos', 'windows'])).toContain('Not included in this build: Windows x64, macOS (Apple silicon).')
  })

  it('weist ein unbekanntes System und eine Lauf-ID ohne Zahl zurück', () => {
    expect(releaseNotes({ ...input, missing: ['amiga'] })).toEqual({ problem: expect.stringContaining('System') })
    expect(releaseNotes({ ...input, runId: 'abc' })).toEqual({ problem: expect.stringContaining('Lauf-ID') })
  })

  it('endet mit der Lauf-ID, an der ein erneuter Lauf seinen Entwurf erkennt', () => {
    expect(text().trimEnd().endsWith('<!-- pakete-run: 49782938888 -->')).toBe(true)
  })
})
