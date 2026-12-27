// Der Workflow pakete.yml (release-workflow/02, 06, 07): Arten des Laufs, Prüfungen je System vor einer Beta,
// Bedingungen der Bau-Jobs, Teil-Entwurf, Rechte und der Release-Entwurf. Ob GitHub ihn so ausführt, zeigt erst ein
// Lauf von Hand.
import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

const step = v.object({
  name: v.optional(v.string()),
  if: v.optional(v.string()),
  run: v.optional(v.string()),
  uses: v.optional(v.string()),
  with: v.optional(v.record(v.string(), v.unknown()))
})
const job = v.object({
  needs: v.optional(v.union([v.string(), v.array(v.string())])),
  if: v.optional(v.string()),
  uses: v.optional(v.string()),
  with: v.optional(v.record(v.string(), v.unknown())),
  outputs: v.optional(v.record(v.string(), v.string())),
  permissions: v.optional(v.record(v.string(), v.string())),
  env: v.optional(v.record(v.string(), v.string())),
  steps: v.optional(v.array(step), [])
})
const workflow = v.object({
  on: v.record(v.string(), v.unknown()),
  permissions: v.record(v.string(), v.string()),
  jobs: v.record(v.string(), job)
})
const choice = v.object({
  workflow_dispatch: v.object({
    inputs: v.object({ art: v.object({ default: v.string(), options: v.array(v.string()) }) })
  })
})

function read(name: string) {
  return parse(readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8'))
}

const pakete = v.parse(workflow, read('pakete.yml'))
const { jobs } = pakete
const builds = ['windows', 'macos', 'linux'] as const
const needsOf = (needs: string | string[] | undefined) => (typeof needs === 'string' ? [needs] : (needs ?? []))

describe('Arten des Laufs', () => {
  it('startet nur von Hand, als Test-Build oder Beta-Release, Test-Build als Vorgabe', () => {
    expect(Object.keys(pakete.on)).toEqual(['workflow_dispatch'])
    const { art } = v.parse(choice, pakete.on).workflow_dispatch.inputs
    expect(art).toEqual({ default: 'Test-Build', options: ['Test-Build', 'Beta-Release'] })
  })

  it('reicht die Art an ci-version.mjs und prüft nur bei einer Beta, dass der Commit in main liegt', () => {
    const steps = jobs['version']?.steps ?? []
    expect(steps.find(({ run }) => run?.includes('ci-version.mjs'))?.run).toContain('"$ART"')
    const main = steps.find(({ run }) => run?.includes('merge-base --is-ancestor'))
    expect(main?.if).toBe("steps.v.outputs.kind == 'beta'")
    expect(main?.run).toContain('origin/main')
    expect(steps[0]?.with?.['fetch-depth']).toBe(0)
  })
})

describe('Prüfungen je System vor einer Beta (Entscheidungen 23 und 26)', () => {
  const calls = {
    pruefungen: ['checks.yml', { teil: 'linux' }],
    'plattform-windows': ['checks.yml', { teil: 'windows' }],
    'plattform-macos': ['checks.yml', { teil: 'macos' }],
    'e2e-linux': ['electron-e2e-plattform.yml', { platform: 'linux' }],
    'e2e-windows': ['electron-e2e-plattform.yml', { platform: 'windows' }]
  } as const

  it.each(Object.entries(calls))('%s: ruft den Teil nur bei einer Beta auf', (name, [file, inputs]) => {
    expect(jobs[name]).toMatchObject({ uses: `./.github/workflows/${file}`, needs: 'version', with: inputs })
    expect(jobs[name]?.if).toBe("needs.version.outputs.kind == 'beta'")
  })

  it.each(['checks.yml', 'electron-e2e-plattform.yml'])('%s lässt sich aufrufen', (name) => {
    expect(v.parse(v.object({ on: v.record(v.string(), v.unknown()) }), read(name)).on).toHaveProperty('workflow_call')
  })

  it('übergibt den E2E-Strängen dieselben Eingaben wie electron-e2e.yml, ohne die Messeingabe trace', () => {
    const nightly = v.parse(workflow, { ...read('electron-e2e.yml'), permissions: {} }).jobs
    for (const system of ['windows', 'linux']) {
      // `trace` gibt es nur von Hand (testarchitektur/73); ohne sie gilt die Vorgabe wiederholung.
      const { trace, ...inputs } = nightly[system]?.with ?? {}
      expect(trace, system).toBeDefined()
      expect(jobs[`e2e-${system}`]?.with, system).toEqual(inputs)
    }
  })

  it('startet vor einer Beta keinen E2E-Strang unter macOS, der die fünf macOS-Runner belegt (Entscheidung 29)', () => {
    const strands = Object.values(jobs).filter(({ uses }) => uses?.endsWith('/electron-e2e-plattform.yml'))
    expect(strands.map(({ with: inputs }) => inputs?.['platform'])).toEqual(['linux', 'windows'])
  })

  const own = {
    windows: ['plattform-windows', 'e2e-windows'],
    macos: ['plattform-macos'],
    linux: ['e2e-linux']
  } as const

  it.each(builds)('%s: wartet nur auf die übergreifenden Prüfungen und die seines Systems', (system) => {
    expect(needsOf(jobs[system]?.needs)).toEqual(['version', 'pruefungen', ...own[system]])
    const condition = (jobs[system]?.if ?? '').replaceAll(/\s+/g, ' ')
    const checks = ['pruefungen', ...own[system]].map((job) => `needs.${job}.result == 'success'`).join(' && ')
    expect(condition).toBe(
      `!cancelled() && needs.version.result == 'success' && (needs.version.outputs.kind == 'ci' || (${checks}))`
    )
  })

  it('lässt kein Paket auf ein fremdes System warten', () => {
    for (const system of builds)
      for (const other of builds.filter((name) => name !== system))
        expect(needsOf(jobs[system]?.needs).join(' '), system).not.toContain(other)
  })
})

describe('Sammeln mit einem Teil (Entscheidung 27)', () => {
  const sammeln = jobs['sammeln']
  const condition = (sammeln?.if ?? '').replaceAll(/\s+/g, ' ')

  it('hängt an allen drei Paket-Jobs, damit ein Neustart eines Pakets sammeln mitnimmt', () => {
    expect(needsOf(sammeln?.needs)).toEqual(['version', ...builds])
  })

  it('sammelt beim Test-Build nur alle drei, bei einer Beta ab einem gelungenen Paket', () => {
    const all = builds.map((system) => `needs.${system}.result == 'success'`)
    expect(condition).toBe(
      `!cancelled() && ((${all.join(' && ')}) || (needs.version.outputs.kind == 'beta' && (${all.join(' || ')})))`
    )
  })

  it('lädt die vorhandenen Pakete, nennt vorhandene und fehlende Systeme und rechnet die Prüfsummen über sie', () => {
    const steps = sammeln?.steps ?? []
    expect(steps.find(({ uses }) => uses?.startsWith('actions/download-artifact@'))?.with).toMatchObject({
      pattern: 'paket-*'
    })
    const parts = steps.findIndex(({ run }) => run?.includes('release-draft.mjs parts'))
    expect(steps[parts]?.run).toContain('"$GITHUB_OUTPUT"')
    expect(steps.findIndex(({ run }) => run?.includes('checksums.mjs'))).toBeGreaterThan(parts)
    expect(sammeln?.outputs).toEqual({
      present: '${{ steps.parts.outputs.present }}',
      missing: '${{ steps.parts.outputs.missing }}'
    })
  })

  it('überschreibt beim Neustart die Artefakte des ersten Versuchs', () => {
    for (const name of [...builds, 'sammeln']) {
      const upload = jobs[name]?.steps.find(({ uses }) => uses?.startsWith('actions/upload-artifact@'))
      expect(upload?.with?.['overwrite'], name).toBe(true)
    }
  })
})

describe('Release-Entwurf (Entscheidungen 16, 18, 27 und 28)', () => {
  const release = jobs['release']
  const steps = release?.steps ?? []
  const runs = steps.flatMap(({ run }) => (run ? [run] : []))
  const index = (part: string) => runs.findIndex((run) => run.includes(part))

  it('legt nur bei einer Beta nach dem Sammeln an und hängt an allen drei Paket-Jobs', () => {
    expect(needsOf(release?.needs)).toEqual(['version', ...builds, 'sammeln'])
    expect(release?.if).toBe(
      "${{ !cancelled() && needs.version.outputs.kind == 'beta' && needs.sammeln.result == 'success' }}"
    )
    expect(release?.env).toMatchObject({
      COMMIT: '${{ github.sha }}',
      REPO: '${{ github.repository }}',
      RUN_ID: '${{ github.run_id }}',
      MISSING: '${{ needs.sammeln.outputs.missing }}'
    })
  })

  it('bricht vor allem anderen ab, wenn es den Tag gibt, und entscheidet aus allen Releases samt Entwürfen', () => {
    const check = index('git/ref/tags/v$VERSION')
    expect(check).toBeGreaterThanOrEqual(0)
    expect(runs[check]).toContain('gh api "repos/$REPO/releases" --paginate --slurp')
    expect(runs[check]).toContain('release-draft.mjs plan "$RUNNER_TEMP/releases.json" "v$VERSION" "$RUN_ID"')
    expect(index('gh release create')).toBeGreaterThan(check)
    expect(index('gh release upload')).toBeGreaterThan(check)
  })

  it('schreibt den Text mit Lauf-ID und fehlenden Systemen', () => {
    expect(runs[index('release-notes.mjs')]).toContain('"$VERSION" "$COMMIT" "$REPO" "$RUN_ID" "$MISSING"')
  })

  it('legt einen neuen Entwurf als Pre-release am Commit an', () => {
    const create = steps.find(({ run }) => run?.startsWith('gh release create'))
    expect(create?.if).toBe("steps.plan.outputs.mode == 'create'")
    for (const part of ['"v$VERSION"', '--draft', '--prerelease', '--target "$COMMIT"', '--title "$TITLE"'])
      expect(create?.run, part).toContain(part)
  })

  it('ergänzt den Entwurf desselben Laufs: alle Dateien ersetzt, Text neu', () => {
    const update = steps.find(({ run }) => run?.includes('gh release upload'))
    expect(update?.if).toBe("steps.plan.outputs.mode == 'update'")
    expect(update?.run).toContain('gh release upload "v$VERSION" artifacts/release/* --repo "$REPO" --clobber')
    expect(update?.run).toContain('gh release edit "v$VERSION" --repo "$REPO" --notes-file "$RUNNER_TEMP/notes.md"')
  })

  it('bescheinigt die Herkunft der vorhandenen Pakete mit einer auf einen Commit festgelegten Action', () => {
    const attest = steps.find(({ uses }) => uses?.startsWith('actions/attest-build-provenance@'))
    expect(attest?.uses).toMatch(/@[0-9a-f]{40}$/)
    expect(attest?.with).toEqual({ 'subject-path': 'artifacts/release/Minimap-*' })
  })

  it('gibt nur diesem Job Schreibrechte', () => {
    expect(pakete.permissions).toEqual({ contents: 'read' })
    expect(release?.permissions).toEqual({ contents: 'write', attestations: 'write', 'id-token': 'write' })
    for (const [name, { permissions }] of Object.entries(jobs))
      if (name !== 'release') expect(permissions, name).toBeUndefined()
  })
})

describe('Sicherheit der Schritte', () => {
  const steps = Object.values(jobs).flatMap(({ steps: all }) => all)

  it('legt jede Action auf einen Commit-SHA fest', () => {
    for (const { uses } of steps) if (uses) expect(uses).toMatch(/@[0-9a-f]{40}$/)
  })

  it('setzt keinen Ausdruck in einen run-Schritt, Werte kommen über env', () => {
    for (const { run } of steps) if (run) expect(run).not.toContain('${{')
  })
})
