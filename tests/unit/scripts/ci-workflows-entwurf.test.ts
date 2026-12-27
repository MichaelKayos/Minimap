// Was ein Entwurf in der CI fährt und wie sein Tor heißt (testarchitektur/65, testarchitektur/99).
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { condition, jobsOf, needsOf, raw, runList } from './ci-workflows.testutil'

describe('Entwürfe: betroffene Tests und eigenes Tor', () => {
  const triggers = (name: string) => {
    const on = v.object({ pull_request: v.object({ types: v.array(v.string()) }) })
    return v.parse(v.object({ on }), raw(name)).on.pull_request.types
  }
  const checks = jobsOf('checks.yml')
  const platform = jobsOf('electron-e2e-plattform.yml')
  const affected = "inputs.auswahl == 'affected'"

  it('checks.yml: startet neu, sobald der Pull Request bereit ist', () => {
    expect(triggers('checks.yml')).toEqual(['opened', 'synchronize', 'reopened', 'ready_for_review'])
  })

  it('electron-e2e.yml: startet neu, sobald der Pull Request bereit ist, und mit dem Label', () => {
    expect(triggers('electron-e2e.yml')).toEqual(['opened', 'synchronize', 'reopened', 'ready_for_review', 'labeled'])
  })

  // Was im Entwurf läuft, steht im Tor (testarchitektur/99); welche Jobs das sind, rechnet ci-workflows-stufen.test.ts aus.
  it('checks.yml: im Entwurf nur erstes Tor, Build, betroffene Unit-Tests und E2E, alle im Tor', () => {
    const inDraft = ['build', 'e2e', 'schnellpruefung', 'umfang', 'unit-entwurf']
    for (const job of inDraft) expect(needsOf(checks['gruen']?.needs)).toContain(job)
    for (const job of inDraft) expect(String(checks[job]?.['runs-on'] ?? 'ubuntu-'), job).toMatch(/^ubuntu-/)
    expect(condition(checks, 'unit-entwurf')).toMatch(/&& github\.event\.pull_request\.draft$/)
    expect(condition(checks, 'e2e')).toBe("github.event_name == 'pull_request' && needs.umfang.outputs.code == 'true'")
    expect(needsOf(checks['gruen']?.needs)).toContain('e2e')
  })

  it('checks.yml: das Tor heißt im Entwurf „Entwurf grün“, sonst „CI grün“, und kein anderer Job trägt einen der Namen', () => {
    const names = v.parse(
      v.object({ jobs: v.record(v.string(), v.object({ name: v.string() })) }),
      raw('checks.yml')
    ).jobs
    expect(names['gruen']?.name).toBe("${{ github.event.pull_request.draft && 'Entwurf grün' || 'CI grün' }}")
    for (const [job, { name }] of Object.entries(names)) if (job !== 'gruen') expect(name, job).not.toMatch(/ grün/)
  })

  it('checks.yml: fährt die betroffenen Unit-Tests gegen die Basis in den Teilen aus umfang, mit Geschichte', () => {
    const job = checks['unit-entwurf']
    expect(runList(checks, 'unit-entwurf')).toEqual(['node scripts/quality/unit-entwurf.mjs "$BASIS" "$TEIL/$TEILE"'])
    expect(job?.steps.at(-1)?.env).toMatchObject({ BASIS: 'origin/${{ github.base_ref }}' })
    expect(job?.steps[0]?.with).toMatchObject({ 'fetch-depth': 0 })
    expect(job?.strategy).toEqual({
      'fail-fast': false,
      matrix: { teil: '${{ fromJSON(needs.umfang.outputs.unit_teile) }}' }
    })
  })

  it('checks.yml: wählt im Entwurf die betroffenen Specs gegen die Basis, bereit die ganze Suite', () => {
    expect(checks['e2e']?.with).toMatchObject({
      auswahl: "${{ github.event.pull_request.draft && 'affected' || 'alle' }}",
      basis: 'origin/${{ github.base_ref }}'
    })
  })

  it('electron-e2e-plattform.yml: wählt einmal im Testbuild, mit Geschichte und nur für affected', () => {
    const steps = platform['build']?.steps ?? []
    expect(steps[0]?.with).toMatchObject({ 'fetch-depth': "${{ inputs.auswahl == 'affected' && '0' || '1' }}" })
    const choice = steps.find(({ run }) => run?.includes('e2e-auswahl.mjs'))
    expect(choice).toMatchObject({ if: affected, env: { BASIS: '${{ inputs.basis }}' } })
    expect(choice?.run).toBe(
      'git diff --name-only --no-renames "$BASIS...HEAD" | node scripts/quality/e2e-auswahl.mjs | tee -a "$GITHUB_OUTPUT"'
    )
  })

  it('electron-e2e-plattform.yml: im Entwurf ohne weitere Stufen und Paket, Vorgabe die ganze Suite', () => {
    for (const job of ['electron-stages', 'package'])
      expect(condition(platform, job), job).toBe("inputs.auswahl != 'affected'")
    const inputs = v.parse(
      v.object({ on: v.object({ workflow_call: v.object({ inputs: v.record(v.string(), v.unknown()) }) }) }),
      raw('electron-e2e-plattform.yml')
    ).on.workflow_call.inputs
    expect(inputs['auswahl']).toMatchObject({ default: 'alle' })
  })

  it('electron-e2e.yml: bei Entwürfen kein Job', () => {
    for (const [job, { if: when }] of Object.entries(jobsOf('electron-e2e.yml')))
      expect(String(when), job).toMatch(
        /!github\.event\.pull_request\.draft|^needs\.stand\.outputs\.neu == 'true'$|^github\.event_name != 'pull_request'$|^github\.event_name == 'schedule'( \|\| \(github\.event_name == 'workflow_dispatch' && [^|]+\))?$/
      )
  })
})
