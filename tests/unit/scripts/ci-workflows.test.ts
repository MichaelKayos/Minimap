import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'

const workflow = v.object({
  jobs: v.record(
    v.string(),
    v.object({
      needs: v.optional(v.union([v.string(), v.array(v.string())])),
      if: v.optional(v.unknown()),
      uses: v.optional(v.string()),
      with: v.optional(v.record(v.string(), v.unknown())),
      'runs-on': v.optional(v.unknown()),
      permissions: v.optional(v.record(v.string(), v.string())),
      strategy: v.optional(
        v.object({ 'fail-fast': v.optional(v.union([v.boolean(), v.string()])), matrix: v.unknown() })
      ),
      steps: v.optional(
        v.array(
          v.object({
            run: v.optional(v.string()),
            uses: v.optional(v.string()),
            with: v.optional(v.record(v.string(), v.unknown())),
            if: v.optional(v.unknown()),
            shell: v.optional(v.string()),
            env: v.optional(v.record(v.string(), v.unknown()))
          })
        ),
        []
      )
    })
  )
})

const raw = (name: string): unknown =>
  parse(readFileSync(new URL(`../../../.github/workflows/${name}`, import.meta.url), 'utf8'))
const jobsOf = (name: string) => v.parse(workflow, raw(name)).jobs

const needsOf = (needs: string | string[] | undefined) => (typeof needs === 'string' ? [needs] : (needs ?? []))
const runs = (jobs: ReturnType<typeof jobsOf>) =>
  Object.entries(jobs).flatMap(([job, { steps }]) => steps.flatMap(({ run }) => (run ? [[job, run] as const] : [])))

const runList = (jobs: ReturnType<typeof jobsOf>, job: string) => runs({ [job]: jobs[job]! }).map(([, run]) => run)
const condition = (jobs: ReturnType<typeof jobsOf>, job: string) => String(jobs[job]?.if ?? '')

describe('Schnellprüfung als erstes Tor (infrastructure/18)', () => {
  it.each([
    ['checks.yml', ['schnellpruefung', 'umfang', 'gruen']],
    // `timings` prüft nichts: Er zieht nach dem Linux-Strang die E2E-Zeiten nach (testarchitektur/70).
    ['electron-e2e.yml', ['schnellpruefung', 'timings']]
  ])('%s: jeder prüfende Job wartet auf sie', (name, exempt) => {
    const jobs = jobsOf(name)
    expect(jobs['schnellpruefung']?.uses).toBe('./.github/workflows/schnellpruefung.yml')
    for (const [job, { needs }] of Object.entries(jobs))
      if (!exempt.includes(job)) expect(needsOf(needs), job).toContain('schnellpruefung')
  })

  it('prüft Format, oxlint, fallow ohne Coverage und Typen, die billigen Schritte zuerst', () => {
    expect(runs(jobsOf('schnellpruefung.yml')).map(([, run]) => run)).toEqual([
      'npm run format:check',
      'npx oxlint',
      'npm run quality:static',
      'npm run typecheck'
    ])
  })

  it('läuft je Push auf einen Pull Request einmal: die Linux-E2E ist ein Job in checks.yml (infrastructure/23)', () => {
    expect(jobsOf('checks.yml')['e2e']).toMatchObject({
      uses: './.github/workflows/electron-e2e-plattform.yml',
      with: { platform: 'linux' }
    })
    const e2e = jobsOf('electron-e2e.yml')
    expect(condition(e2e, 'schnellpruefung')).toMatch(/alle-systeme/)
    expect(condition(e2e, 'linux')).toBe("github.event_name != 'pull_request'")
  })
})

describe('Electron-E2E in CI (infrastructure/19)', () => {
  const caller = jobsOf('electron-e2e.yml')
  const platform = jobsOf('electron-e2e-plattform.yml')

  it('wiederholt weder Typprüfung noch Unit-Tests', () => {
    const all = [...runs(caller), ...runs(platform)].map(([, run]) => run)
    expect(all.filter((run) => /npm (run typecheck|test)\b|vitest/.test(run))).toEqual([])
  })

  it('führt je System einen eigenen Strang aus, Windows wartet nicht auf macOS', () => {
    for (const system of ['linux', 'windows', 'macos'])
      expect(caller[system]).toMatchObject({
        needs: 'schnellpruefung',
        uses: './.github/workflows/electron-e2e-plattform.yml',
        with: { platform: system }
      })
  })

  it('führt die Fake-Stufe in drei Teilen und die weiteren Stufen einmal aus, im Entwurf die Teile der Auswahl', () => {
    expect(runs(platform).filter(([, run]) => run.startsWith('node tests/e2e/run.mjs'))).toEqual([
      ['electron', 'node tests/e2e/run.mjs "$STUFE" --shard="$TEIL/3"'],
      ['electron', 'node tests/e2e/run.mjs --stage=fake --files="$DATEIEN" --shard="$TEIL/$TEILE"'],
      ['electron-stages', 'node tests/e2e/run.mjs --stage=real'],
      ['electron-stages', 'node tests/e2e/run.mjs --stage=sprache'],
      ['electron-stages', 'node tests/e2e/run.mjs --stage=englisch']
    ])
    // Ausdrücke kommen über `env` in den Befehl, nicht als Text in `run` (Workflow-Hygiene), unter bash auch auf Windows.
    const steps = platform['electron']?.steps.filter(({ run }) => run?.startsWith('node tests/e2e/run.mjs')) ?? []
    for (const step of steps) {
      expect(step.run).not.toContain('${{')
      expect(step).toMatchObject({ shell: 'bash', env: { TEIL: '${{ matrix.shard }}' } })
    }
    // Ohne Auswahl (`alle`) ist die Ausgabe leer: dann wie bisher drei Teile. Nachts ohne fail-fast (testarchitektur/86).
    expect(platform['electron']?.strategy).toEqual({
      'fail-fast': "${{ github.event_name != 'schedule' }}",
      matrix: { shard: "${{ fromJSON(needs.build.outputs.teile || '[1, 2, 3]') }}" }
    })
  })

  it('startet keinen Folgejob nach einem roten Teil', () => {
    for (const job of ['electron-stages', 'screenshots', 'package']) {
      expect(needsOf(platform[job]?.needs), job).toContain('electron')
      expect(String(platform[job]?.if ?? ''), job).not.toMatch(/always|cancelled|failure/)
    }
  })
})

describe('macOS und Windows sparsam (infrastructure/22, infrastructure/23)', () => {
  const checks = jobsOf('checks.yml')
  const e2e = jobsOf('electron-e2e.yml')

  it('startet macOS, Windows und den Rauchtest im Browser nachts, von Hand mit allen Systemen oder mit dem Label', () => {
    for (const job of ['windows', 'macos', 'browser']) {
      expect(condition(e2e, job), job).toMatch(/github\.event_name == 'schedule'/)
      expect(condition(e2e, job), job).toMatch(/inputs\.systeme == 'alle'/)
      expect(condition(e2e, job), job).toMatch(/alle-systeme/)
    }
    expect(e2e['browser']?.['runs-on']).toBe('macos-15')
    expect(runList(e2e, 'browser')).toEqual(['npm run test:web'])
  })

  it('wird nicht aufgerufen: pakete.yml ruft die Stränge je System selbst auf (release-workflow/07)', () => {
    const on = v.parse(v.object({ on: v.record(v.string(), v.unknown()) }), raw('electron-e2e.yml')).on
    expect(Object.keys(on)).toEqual(['pull_request', 'schedule', 'workflow_dispatch'])
  })

  it('startet von Hand nur Linux, wenn niemand alle Systeme wählt', () => {
    const on = v.parse(
      v.object({
        on: v.object({
          workflow_dispatch: v.object({
            inputs: v.object({ systeme: v.object({ default: v.string(), options: v.array(v.string()) }) })
          })
        })
      }),
      raw('electron-e2e.yml')
    )
    expect(on.on.workflow_dispatch.inputs.systeme).toMatchObject({ default: 'linux', options: ['linux', 'alle'] })
  })

  it('erzeugt README-Screenshots nur unter macOS und nur nachts', () => {
    expect(e2e['macos']?.with?.['screenshots']).toBe("${{ github.event_name == 'schedule' }}")
    for (const system of ['linux', 'windows']) expect(e2e[system]?.with?.['screenshots'], system).toBeUndefined()
  })

  it('misst Coverage nur unter Linux: in drei Teilen, die der Sammeljob für fallow zusammenführt (testarchitektur/72)', () => {
    expect(runs(checks).filter(([, run]) => /npm (test|run test:(shard|merge))\b|--coverage/.test(run))).toEqual([
      ['unit', 'npm run test:shard -- ${{ matrix.teil }}/3'],
      ['coverage', 'npm run test:merge']
    ])
    expect(checks['unit']?.strategy).toEqual({ 'fail-fast': false, matrix: { teil: [1, 2, 3] } })
    expect(runList(checks, 'coverage')).toEqual([
      'npm run test:merge',
      'npm run quality:health',
      'node scripts/measure/coverage-summary.mjs'
    ])
    expect(needsOf(checks['coverage']?.needs)).toContain('unit')
    expect(condition(checks, 'coverage')).not.toMatch(/always|cancelled|failure/)
  })

  it('reicht die Blob-Berichte der Teile samt verstecktem Ordner an den Sammeljob weiter', () => {
    const upload = checks['unit']?.steps.find(({ uses }) => uses === 'actions/upload-artifact@v7')
    expect(upload?.with).toMatchObject({
      name: 'unit-blob-${{ matrix.teil }}',
      path: '.vitest/blob/',
      'include-hidden-files': true
    })
    const download = checks['coverage']?.steps.find(({ uses }) => uses === 'actions/download-artifact@v7')
    expect(download?.with).toEqual({ pattern: 'unit-blob-*', path: '.vitest/blob/', 'merge-multiple': true })
  })

  it('baut und prüft PTY neben den Teilen der Unit-Tests', () => {
    expect(runList(checks, 'build')).toEqual([
      'npm run build',
      'sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0',
      'node tests/autopilot-cli/linux.mjs',
      'npm run budget',
      // Der statische Build des Piloten der Clickdummy-Werkbank (user-interface/16, 17): Bricht eine Komponente ihn, scheitert er.
      'npm run clickdummy:build -- hotkeys-anzeigen/uebersicht --app',
      'npm run test:pty'
    ])
    expect(needsOf(checks['build']?.needs)).not.toContain('unit')
  })

  it('prüft ESLint in einem eigenen Linux-Job neben den Unit-Tests, ohne Cache', () => {
    expect(runList(checks, 'eslint')).toEqual(['npm run lint:eslint'])
    expect(needsOf(checks['eslint']?.needs)).not.toContain('unit')
  })

  it('prüft Node 26 mit Typen und Unit-Tests ohne Coverage, im Pull Request nur bei neuen Abhängigkeiten', () => {
    expect(runList(checks, 'node26')).toEqual(['npm run typecheck', 'npx vitest run'])
    expect(checks['node26']?.steps.find(({ uses }) => uses === './.github/actions/setup')?.with).toEqual({
      'node-version': 26
    })
    expect(condition(checks, 'node26')).toMatch(/needs\.umfang\.outputs\.abhaengigkeiten == 'true'/)
  })

  it('hat unter macOS und Windows je einen Job: Addon, PTY und Paket, Unit ohne Coverage nur unter macOS', () => {
    const matrix = v.parse(v.object({ platform: v.string() }), checks['plattform']?.strategy?.matrix)
    // Ohne Teil beide Systeme (siehe „Teile für pakete.yml“).
    expect(matrix.platform).toContain(`|| '["macos","windows"]') }}`)
    expect(checks['plattform']?.['runs-on']).toBe("${{ matrix.platform == 'macos' && 'macos-15' || 'windows-2025' }}")
    expect(runList(checks, 'plattform')).toEqual([
      'npm run native:job-object',
      'npx vitest run',
      'npm run test:pty',
      'npm run build:${{ env.PACKAGE }}',
      'node scripts/package/smoke-${{ env.PACKAGE }}-package.mjs'
    ])
    expect(checks['plattform']?.steps.find(({ run }) => run === 'npx vitest run')?.if).toBe(
      "matrix.platform == 'macos'"
    )
    const others = Object.entries(checks).filter(
      ([job]) => !['plattform', 'plattform-tests', 'schnellpruefung'].includes(job)
    )
    for (const [job, { 'runs-on': runner, uses }] of others) if (!uses) expect(String(runner), job).toMatch(/^ubuntu-/)
  })

  it('teilt die Unit-Tests unter Windows in zwei Jobs ohne Coverage, unter macOS nicht (testarchitektur/72)', () => {
    expect(checks['plattform-tests']?.['runs-on']).toBe('windows-2025')
    expect(checks['plattform-tests']?.strategy).toEqual({ 'fail-fast': false, matrix: { teil: [1, 2] } })
    expect(runList(checks, 'plattform-tests')).toEqual(['npx vitest run --shard=${{ matrix.teil }}/2'])
    expect(checks['plattform-tests']?.steps.at(-1)?.env).toEqual({ MINIMAP_SERIAL_IO: '1' })
  })

  it('startet macOS und Windows nicht beim Push auf main', () => {
    for (const job of ['plattform', 'plattform-tests'])
      expect(condition(checks, job), job).toMatch(/github\.event_name != 'push'/)
  })

  it('läuft nachts auf main und bricht nur bei Pull Requests den alten Lauf ab', () => {
    const top = v.parse(
      v.object({
        on: v.object({ schedule: v.array(v.object({ cron: v.string() })) }),
        concurrency: v.object({ group: v.string(), 'cancel-in-progress': v.string() })
      }),
      raw('checks.yml')
    )
    expect(top.on.schedule).toHaveLength(1)
    expect(top.concurrency['cancel-in-progress']).toBe("${{ github.event_name == 'pull_request' }}")
    expect(top.concurrency.group).toContain('github.sha')
  })
})

describe('Doku-PRs und das Tor „CI grün“ (infrastructure/23)', () => {
  const checks = jobsOf('checks.yml')

  it('überspringt bei reiner Doku alle prüfenden Jobs außer der Schnellprüfung', () => {
    for (const job of ['eslint', 'unit', 'coverage', 'build', 'plattform', 'plattform-tests', 'e2e']) {
      expect(needsOf(checks[job]?.needs), job).toContain('umfang')
      expect(condition(checks, job), job).toMatch(/needs\.umfang\.outputs\.code == 'true'/)
    }
    expect(runList(checks, 'umfang').join('\n')).toContain('node scripts/quality/ci-umfang.mjs')
    // Ohne zusätzliches Recht: pakete.yml ruft checks.yml nur mit `contents: read` auf.
    expect(checks['umfang']?.permissions).toBeUndefined()
  })

  it('fasst die Linux-Jobs zusammen, ohne macOS und Windows, und wird bei failure oder cancelled rot', () => {
    expect(checks['gruen']?.if).toBe("${{ !cancelled() && inputs.teil != 'windows' && inputs.teil != 'macos' }}")
    expect(needsOf(checks['gruen']?.needs).sort()).toEqual(
      ['build', 'coverage', 'e2e', 'eslint', 'node26', 'schnellpruefung', 'umfang', 'unit'].sort()
    )
    const run = runList(checks, 'gruen').join('\n')
    expect(run).toContain('failure')
    expect(run).toContain('cancelled')
  })
})

describe('Probe „Entfernen“ je Kern-Erweiterung (erweiterungen/22)', () => {
  const checks = jobsOf('checks.yml')

  it('liest die Matrix mit --list ohne npm ci und läuft nur, wenn umfang probe meldet', () => {
    expect(runList(checks, 'probe-liste')).toEqual([
      'echo "ids=$(node scripts/quality/plugin-removal.mjs --list)" >> "$GITHUB_OUTPUT"'
    ])
    expect(checks['probe-liste']?.steps.map(({ uses }) => uses)).not.toContain('./.github/actions/setup')
    for (const job of ['probe-liste', 'probe-entfernen']) {
      expect(needsOf(checks[job]?.needs), job).toEqual(expect.arrayContaining(['schnellpruefung', 'umfang']))
      expect(condition(checks, job), job).toBe("needs.umfang.outputs.probe == 'true'")
    }
    expect(runList(checks, 'umfang').join('\n')).toContain("printf 'code=true\\nabhaengigkeiten=true\\nprobe=true\\n'")
  })

  it('fährt je ID einen Job ohne fail-fast mit npm run probe:remove', () => {
    expect(needsOf(checks['probe-entfernen']?.needs)).toContain('probe-liste')
    expect(checks['probe-entfernen']?.strategy).toEqual({
      'fail-fast': false,
      matrix: { id: '${{ fromJSON(needs.probe-liste.outputs.ids) }}' }
    })
    expect(runList(checks, 'probe-entfernen')).toEqual(['npm run probe:remove -- ${{ matrix.id }}'])
  })

  it('blockiert „CI grün“ nicht, bis alle IDs grün sind (Entscheidung des Nutzers, 2026-12-19)', () => {
    expect(needsOf(checks['gruen']?.needs)).not.toContain('probe-liste')
    expect(needsOf(checks['gruen']?.needs)).not.toContain('probe-entfernen')
  })
})

describe('Teile für pakete.yml (release-workflow/07)', () => {
  const checks = jobsOf('checks.yml')
  const text = readFileSync(new URL('../../../.github/workflows/checks.yml', import.meta.url), 'utf8')

  it('nimmt beim Aufruf einen Teil, Vorgabe alle', () => {
    const on = v.parse(
      v.object({
        on: v.object({ workflow_call: v.object({ inputs: v.object({ teil: v.object({ default: v.string() }) }) }) })
      }),
      raw('checks.yml')
    )
    expect(on.on.workflow_call.inputs.teil.default).toBe('alle')
  })

  // Ohne Aufruf ist `inputs.teil` leer: Jede Stelle muss dann wie ohne Teile wirken. `!=` gegen einen Teil ist dann
  // wahr, `contains` falsch, `&&` leer.
  it('läuft ohne Teil (Push, Pull Request, nachts, von Hand) wie bisher: jede Stelle mit dem Teil ist leer-sicher', () => {
    const code = text
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('#'))
      .join('\n')
      .replaceAll(/\s+/g, ' ')
    const safe = [
      /inputs\.teil != '(linux|windows|macos)'/g,
      /contains\(fromJSON\('\["macos","windows"\]'\), inputs\.teil\) && format\('\["\{0\}"\]', inputs\.teil\)/g,
      /inputs\.teil && format\('-\{0\}', inputs\.teil\) \|\| ''/g
    ]
    expect(code).toContain('inputs.teil')
    expect(safe.reduce((rest, pattern) => rest.replaceAll(pattern, ''), code)).not.toContain('inputs.teil')
  })

  it('überspringt die Schnellprüfung in den Teilen windows und macos; die Plattform-Jobs laufen dann trotzdem', () => {
    expect(condition(checks, 'schnellpruefung')).toBe("inputs.teil != 'windows' && inputs.teil != 'macos'")
    for (const job of ['plattform', 'plattform-tests']) {
      const plattform = condition(checks, job).replaceAll(/\s+/g, ' ')
      expect(plattform, job).toMatch(/^!cancelled\(\) && needs\.umfang\.result == 'success' && /)
      expect(plattform, job).toContain(
        "(needs.schnellpruefung.result == 'success' || needs.schnellpruefung.result == 'skipped')"
      )
      expect(plattform, job).toContain("inputs.teil != 'linux'")
    }
    // Die Windows-Teile laufen im Teil windows und ohne Teil, nicht im Teil macos.
    expect(condition(checks, 'plattform-tests')).toContain("inputs.teil != 'macos'")
  })

  it('wählt im Teil windows oder macos nur dieses System, sonst beide', () => {
    const matrix = v.parse(v.object({ platform: v.string() }), checks['plattform']?.strategy?.matrix)
    expect(matrix.platform.replaceAll(/\s+/g, ' ')).toBe(
      `\${{ fromJSON(contains(fromJSON('["macos","windows"]'), inputs.teil) && format('["{0}"]', inputs.teil) || '["macos","windows"]') }}`
    )
  })

  it('gibt jedem Teil eine eigene Gruppe, ohne Teil bleibt der Name wie bisher', () => {
    const top = v.parse(v.object({ concurrency: v.object({ group: v.string() }) }), raw('checks.yml'))
    expect(top.concurrency.group.endsWith("${{ inputs.teil && format('-{0}', inputs.teil) || '' }}")).toBe(true)
  })
})

describe('Neustart ohne Runner (infrastructure/23)', () => {
  const restart = v.parse(
    v.object({
      on: v.object({ workflow_run: v.object({ workflows: v.array(v.string()), types: v.array(v.string()) }) }),
      permissions: v.record(v.string(), v.string())
    }),
    raw('nachstarten.yml')
  )
  const jobs = jobsOf('nachstarten.yml')

  it('reagiert auf die Prüfungen und die E2E, nur im ersten Versuch eines roten Laufs', () => {
    expect(restart.on.workflow_run).toEqual({ workflows: ['Prüfungen', 'Electron E2E'], types: ['completed'] })
    expect(condition(jobs, 'nachstarten')).toMatch(/workflow_run\.conclusion == 'failure'/)
    expect(condition(jobs, 'nachstarten')).toMatch(/workflow_run\.run_attempt == 1/)
  })

  it('checkt keinen Code aus und darf nur Läufe neu starten', () => {
    expect(jobs['nachstarten']?.steps.map(({ uses }) => uses).filter(Boolean)).toEqual([])
    expect(restart.permissions).toEqual({ actions: 'write' })
  })

  it('startet nur neu, wenn jeder rote Job ohne Schritt blieb und der Stand noch aktuell ist', () => {
    const run = runList(jobs, 'nachstarten').join('\n')
    expect(run).toContain('.steps | length')
    expect(run).toContain('CI grün')
    expect(run).toContain('gh run rerun "$RUN" --failed')
  })
})

describe('Setup sparen (infrastructure/21)', () => {
  const platform = jobsOf('electron-e2e-plattform.yml')

  it('baut die Testbuilds einmal je System; Teile und weitere Stufen laden das Artefakt', () => {
    expect(runs(platform).filter(([, run]) => run.includes('build:e2e'))).toEqual([['build', 'npm run build:e2e']])
    expect(needsOf(platform['electron']?.needs)).toEqual(['build'])
    for (const job of ['electron', 'electron-stages'])
      expect(
        platform[job]?.steps.map(({ uses }) => uses),
        job
      ).toContain('actions/download-artifact@v7')
  })

  it('richtet jeden Job über die gemeinsame Aktion ein, mit npm ci nur dort', () => {
    const light = ['screenshots', 'umfang', 'gruen', 'timings', 'probe-liste']
    for (const name of ['checks.yml', 'electron-e2e.yml', 'electron-e2e-plattform.yml', 'schnellpruefung.yml']) {
      const jobs = jobsOf(name)
      // Nur das Paket und der Plattform-Job bauen das Addon selbst: check-win-package.mjs vergleicht mit build/Release/.
      const own = runs(jobs).filter(
        ([job, run]) =>
          run.includes('npm ci') || (run.includes('native:job-object') && job !== 'package' && job !== 'plattform')
      )
      expect(own).toEqual([])
      for (const [job, { steps, uses }] of Object.entries(jobs))
        if (!uses && !light.includes(job))
          expect(
            steps.map((step) => step.uses),
            `${name} ${job}`
          ).toContain('./.github/actions/setup')
    }
  })

  it('legt Electron und die Browser von Playwright in ausdrücklich gesetzte Ordner', () => {
    const action = readFileSync(new URL('../../../.github/actions/setup/action.yml', import.meta.url), 'utf8')
    expect(action).toContain('echo "electron_config_cache=$RUNNER_TEMP/electron-cache" >> "$GITHUB_ENV"')
    expect(action).toContain('echo "PLAYWRIGHT_BROWSERS_PATH=$RUNNER_TEMP/ms-playwright" >> "$GITHUB_ENV"')
  })
})

describe('Entwürfe mit der Linux-E2E der betroffenen Specs (testarchitektur/65)', () => {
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

  it('checks.yml: im Entwurf die Linux-Prüfungen samt E2E, macOS und Windows erst, wenn er bereit ist', () => {
    for (const job of ['schnellpruefung', 'umfang', 'eslint', 'unit', 'coverage', 'build', 'e2e'])
      expect(condition(checks, job), job).not.toMatch(/draft/)
    for (const job of ['plattform', 'plattform-tests'])
      expect(condition(checks, job), job).toMatch(/!github\.event\.pull_request\.draft/)
    expect(condition(checks, 'e2e')).toBe("github.event_name == 'pull_request' && needs.umfang.outputs.code == 'true'")
    expect(needsOf(checks['gruen']?.needs)).toContain('e2e')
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
        /!github\.event\.pull_request\.draft|^github\.event_name != 'pull_request'$|^github\.event_name == 'schedule'$/
      )
  })
})
