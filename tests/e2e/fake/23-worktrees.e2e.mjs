// Sessions in Worktrees (worktree-management/08): Mit aufgezeichneten Antworten von git
// (`git-antworten.json`, tests/fakes/platform.ts) gehört eine Session in einem Worktree
// neben dem Ordner zur Umgebung; die Kachel zeigt seinen Namen, die Kopfzeile Zustand und Branch.
// Die Regeln prüfen tests/unit/shared/git/worktrees.test.ts und tests/unit/main/git/, dass sie ohne Git
// draußen bleibt tests/unit/main/sessions/sessions.test.ts; hier nur der Weg durch Hauptprozess, Vertrag
// und Oberfläche. Dazu der Reiter „Worktrees“ der Seitenleiste (worktree-management/09): von dort
// in die Ansicht des Worktrees und in seine Session. „Zusammenführen …“ (worktree-management/10)
// öffnet die Auswahl mit der Vorlage „Worktree zusammenführen“ und startet im vorhandenen Worktree.
// Dazu der Schalter an der Karte und die Rückfrage bei einer laufenden Session im Worktree
// (worktree-management/05).
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import { Key, expect, find, holdKey, inPage, keys, releaseKey, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { backToGrid, project } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Sessions in Worktrees', () => {
    const root = e2eRoot
    const agentsFile = join(root, 'agents.json')
    const answersFile = join(root, 'git-antworten.json')
    const worktree = join(root, `${projectName}.worktrees`, 'karte-12')
    const branch = 'minimap/board/12-karte'
    const title = 'Karte im Worktree bauen'
    /** `.minimap/worktree.json` des Beispielprojekts (worktree-management/06); nur ein Fall legt sie an. */
    const setupFile = join(project, '.minimap', 'worktree.json')
    /** Gab es `.minimap` vorher nicht, räumt der Fall den Ordner wieder weg. */
    let createdMinimap = false
    /** Wie Git Ordner nennt: unter Windows mit `/`. */
    const gitPath = (path) => path.replaceAll('\\', '/')
    /** Was das Terminal des Starts zeigt, als Text. */
    const shownInStartTerminal = () =>
      inPage(() => document.querySelector('.start-terminal .xterm-rows')?.textContent ?? '')
    const tileOf = (name) => find(`//article[.//h2[normalize-space(.)="${name}"]]`)
    let agents

    /** Aufgezeichnete Antworten wie von git 2.48.1: der Ordner als Hauptordner, ein Worktree mit zwei Commits voraus. */
    const answers = () => [
      { args: ['--version'], stdout: 'git version 2.48.1\n' },
      { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${'d'.repeat(40)}\n` },
      {
        args: ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'],
        cwd: project,
        stdout:
          `worktree ${gitPath(project)}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n` +
          `worktree ${gitPath(worktree)}\nHEAD ${'b'.repeat(40)}\nbranch refs/heads/${branch}\nlocked added with --lock\n\n`
      },
      {
        args: ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'],
        cwd: gitPath(worktree),
        stdout: `# branch.oid ${'b'.repeat(40)}\0# branch.head ${branch}\0`
      },
      { args: ['rev-list', '--count', `main..${branch}`, '--'], cwd: project, stdout: '2\n' }
    ]

    /** Ein Repo ohne Worktrees; `worktree add` legt den Ordner an und nennt ihn danach in der Liste. */
    const newWorktreeAnswers = () => [
      { args: ['--version'], stdout: 'git version 2.48.1\n' },
      { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${'d'.repeat(40)}\n` },
      { args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: project, stdout: 'main\n' },
      { args: ['for-each-ref', '--format=%(refname)', 'refs/heads'], cwd: project, stdout: 'refs/heads/main\n' },
      {
        args: ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'],
        cwd: project,
        stdout: `worktree ${gitPath(project)}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n`
      },
      {
        args: ['-c', 'core.longpaths=true', 'worktree', 'add', '--no-track', '--lock', '-b', '*', '--', '*', 'main'],
        cwd: project,
        stdout: '',
        addsWorktree: true
      },
      {
        args: ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'],
        stdout: `# branch.oid ${'d'.repeat(40)}\0# branch.head main\0`
      },
      { args: ['rev-list', '--count', '*', '--'], cwd: project, stdout: '0\n' }
    ]

    test.beforeAll(async () => {
      agents = await readFile(agentsFile, 'utf8')
    })

    test.beforeEach(async () => {
      await mkdir(worktree, { recursive: true })
      // Eine Session im Worktree, die im Hintergrund läuft; ohne Transkript nennt sie ihr Name.
      const agent = {
        sessionId: '00000000-0000-4000-8000-000000000023',
        id: 'worktree23',
        name: title,
        kind: 'background',
        status: 'idle',
        cwd: worktree,
        startedAt: Date.now()
      }
      await writeFile(agentsFile, JSON.stringify([...JSON.parse(agents), agent]))
    })

    test.afterEach(async () => {
      await writeFile(agentsFile, agents)
      await rm(answersFile, { force: true })
      await rm(createdMinimap ? join(project, '.minimap') : setupFile, { recursive: true, force: true })
      createdMinimap = false
      await rm(join(root, `${projectName}.worktrees`), { recursive: true, force: true })
    })

    test('zeigt den Worktree auf der Kachel und Zustand und Branch in der Kopfzeile', async () => {
      await writeFile(answersFile, JSON.stringify(answers()))
      await openProject()
      const tile = tileOf(title)
      await expect(tile).toBeVisible()
      await expect(find('.facts .worktree-name', tile)).toHaveText('karte-12')
      // Der Name steht direkt nach dem Status, die Fußzeile bleibt ohne Worktree.
      await expect(find('.facts .status-word + .worktree', tile)).toBeVisible()
      await expect(find('.tile-meta', tile)).not.toHaveText(/karte-12/)

      await find('button.open-session', tile).click()
      const bar = find('header.bar')
      await expect(find('.worktree-name', bar)).toHaveText('karte-12')
      await expect(find('.worktree-state', bar)).toHaveText('2 Commits voraus')
      await expect(find('.worktree-branch', bar)).toHaveText(branch)
    })

    test('öffnet aus dem Reiter „Worktrees“ die Ansicht des Worktrees und seine Session', async () => {
      await writeFile(answersFile, JSON.stringify(answers()))
      await openProject()
      await find('#sidebar-tab-worktrees').click()
      const panel = find('#sidebar-panel-worktrees')
      await expect(find('.caption', panel)).toHaveText('1 Worktree')
      const item = find(
        '//li[@data-worktree-item][.//*[contains(@class,"name")][normalize-space(.)="karte-12"]]',
        panel
      )
      await expect(find('.state', item)).toHaveText('2 Commits voraus')

      // Ein Klick auf den Eintrag: seine Sessions im Raster, der Kopf mit seinem Namen.
      await item.click()
      await expect(find('.worktree-top h1')).toHaveText('karte-12')
      await expect(tileOf(title)).toBeVisible()

      // Die Session-Zeile im Eintrag öffnet die Session.
      await find(`//button[contains(@class,"session-row")][normalize-space(.)="${title}"]`, item).click()
      await expect(find('.worktree-name', find('header.bar'))).toHaveText('karte-12')
    })

    test('der Worktree im Kopf der Session führt in seine Ansicht, „Alle Sessions“ zurück (worktree-management/22)', async () => {
      await writeFile(answersFile, JSON.stringify(answers()))
      await openProject()
      await find('button.open-session', tileOf(title)).click()
      await find('header.bar button.worktree-link').click()
      await expect(find('.worktree-top h1')).toHaveText('karte-12')
      await expect(find('.worktree-top .trail bdi')).toHaveText('karte-12')
      await find('.worktree-top .trail button.all-sessions').click()
      await expect(find('.worktree-top')).not.toBeVisible()
      await expect(tileOf(title)).toBeVisible()
    })

    test('die Ansicht des Worktrees zeigt Commits, geänderte und offene Dateien (worktree-management/16)', async () => {
      const commit = 'b'.repeat(40)
      await writeFile(
        answersFile,
        JSON.stringify([
          ...answers(),
          { args: ['rev-list', '--count', `${branch}..main`, '--'], cwd: project, stdout: '1\n' },
          {
            args: ['log', '--no-color', '--no-show-signature', '-z', '--max-count=100', '*', `main..${branch}`, '--'],
            cwd: project,
            stdout: `${commit}\0Ada Lovelace\0${Math.floor(Date.now() / 1000) - 120}\0Karte: erste Fassung\0`
          },
          {
            args: [
              'diff',
              '--no-color',
              '--no-ext-diff',
              '--no-textconv',
              '-z',
              '--raw',
              '--numstat',
              '-M',
              `main...${branch}`,
              '--'
            ],
            cwd: project,
            stdout: ':100644 100644 1111111 2222222 M\0src/karte.ts\0' + '12\t3\tsrc/karte.ts\0'
          }
        ])
      )
      await openProject()
      await find('#sidebar-tab-worktrees').click()
      await find('//li[@data-worktree-item][.//*[contains(@class,"name")][normalize-space(.)="karte-12"]]').click()
      await expect(find('.worktree-top h1')).toHaveText('karte-12')

      const details = find('.worktree-details')
      await expect(find('.commit-row .subject', details)).toHaveText('Karte: erste Fassung')
      await expect(find('.commit-row .hash', details)).toHaveText('bbbbbbbb')
      await expect(find('.worktree-files .path', details)).toHaveText('src/karte.ts')
      await expect(find('.worktree-files .word', details)).toHaveText('geändert')
      await expect(find('.worktree-files .empty', details)).toHaveText('Keine Änderungen')
      // Der Kopf: Commit, Abstand zur Basis und Ordner.
      const facts = find('.worktree-facts')
      await expect(find('.head', facts)).toHaveText('bbbbbbbb')
      await expect(facts).toHaveText(/1 Commit zurück/)
      await expect(find('.folder', facts)).toHaveText(gitPath(worktree))
    })

    test('„Zusammenführen …“ startet die Vorlage „Worktree zusammenführen“ im Worktree (worktree-management/10)', async () => {
      // Dazu der Branch für das, was der Agent über seinen Worktree erfährt; kein `worktree add`.
      await writeFile(
        answersFile,
        JSON.stringify([
          ...answers(),
          { args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: gitPath(worktree), stdout: `${branch}\n` },
          { args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: project, stdout: 'main\n' }
        ])
      )
      await openProject()
      await find('#sidebar-tab-worktrees').click()
      const panel = find('#sidebar-panel-worktrees')
      const item = find(
        '//li[@data-worktree-item][.//*[contains(@class,"name")][normalize-space(.)="karte-12"]]',
        panel
      )
      // Erst wenn die Liste die laufende Session kennt, kann der Start nach ihr fragen.
      await expect(find(`button*=${title}`, panel)).toBeVisible()
      await item.click()
      await find('//*[contains(@class,"worktree-top")]//button[normalize-space(.)="Zusammenführen …"]').click()

      const picker = find('dialog[open]')
      await expect(find('input:checked', picker)).toBeFocused()
      await expect(find('.template-option:has(input:checked) .option-name', picker)).toHaveText(
        'Worktree zusammenführen'
      )
      const prompt = find('textarea', picker)
      await expect(prompt).toHaveValue(/^Führe den Worktree karte-12 zusammen\./)
      await expect(prompt).toHaveValue(/\nBranch: minimap\/board\/12-karte\nBasis: main\n/)
      await expect(prompt).not.toHaveValue(/merge nicht selbst/)
      await find('button*=Session starten', picker).click()

      // Im Worktree läuft schon eine Session: erst die Rückfrage (Q12), ohne „Neuen Worktree“.
      const question = find('dialog[open].worktree-busy')
      await expect(find('h1', question)).toHaveText('In karte-12 läuft schon eine Session')
      await expect(find('button.busy-new', question)).not.toBeAttached()
      await find('button.busy-here', question).click()
      await expect(find('dialog[open]')).not.toBeAttached()
      // Das Ersatzteil von Claude Code fragt im Terminal nach dem Vertrauen in den Worktree.
      await waitUntil(async () => (await shownInStartTerminal()).includes('Vertraust du diesem Ordner?'))
      await keys('j')
      await expect(find('.start-terminal')).not.toBeAttached()
      // Die neue Session arbeitet im Worktree: Die Kopfzeile nennt ihn.
      await expect(find('.worktree-name', find('header.bar'))).toHaveText('karte-12')
    })

    test('„Neue Session“ in einem Worktree mit laufender Session fragt erst (worktree-management/05)', async () => {
      await writeFile(answersFile, JSON.stringify(answers()))
      await openProject()
      await find('#sidebar-tab-worktrees').click()
      await find('//li[@data-worktree-item][.//*[contains(@class,"name")][normalize-space(.)="karte-12"]]').click()
      await expect(find('.worktree-top h1')).toHaveText('karte-12')
      // Erst wenn die Liste die laufende Session kennt, kann der Start nach ihr fragen.
      await expect(find(`button*=${title}`, find('#sidebar-panel-worktrees'))).toBeVisible()
      await find('.raster .new-card .new-session').click()
      const question = find('dialog[open].worktree-busy')
      await expect(find('h1', question)).toHaveText('In karte-12 läuft schon eine Session')
      await expect(find('.busy-session', question)).toContainText(title)
      // „Zur Session wechseln“ öffnet die laufende, ohne zu starten.
      await find('button.busy-open', question).click()
      await expect(question).not.toBeAttached()
      await expect(find('.worktree-name', find('header.bar'))).toHaveText('karte-12')
    })

    test('startet eine Session in einem neuen Worktree und zeigt ihn auf der Kachel (worktree-management/04)', async () => {
      const clean = `# branch.oid ${'d'.repeat(40)}\0# branch.head main\0`
      // Ein Repo ohne Worktrees; `worktree add` legt den Ordner an und nennt ihn danach in der Liste.
      await writeFile(
        answersFile,
        JSON.stringify([
          { args: ['--version'], stdout: 'git version 2.48.1\n' },
          { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${'d'.repeat(40)}\n` },
          { args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: project, stdout: 'main\n' },
          { args: ['for-each-ref', '--format=%(refname)', 'refs/heads'], cwd: project, stdout: 'refs/heads/main\n' },
          {
            args: ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'],
            cwd: project,
            stdout: `worktree ${gitPath(project)}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n`
          },
          {
            args: [
              '-c',
              'core.longpaths=true',
              'worktree',
              'add',
              '--no-track',
              '--lock',
              '-b',
              '*',
              '--',
              '*',
              'main'
            ],
            cwd: project,
            stdout: '',
            addsWorktree: true
          },
          { args: ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'], stdout: clean },
          { args: ['rev-list', '--count', '*', '--'], cwd: project, stdout: '0\n' }
        ])
      )
      await openProject()
      // Alt+Klick auf „Neue Session“ öffnet den Dialog wie „Mit Optionen…“.
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      const form = find('dialog[open]')
      const choice = find('select.worktree-choice', form)
      await expect(choice).toBeEnabled()
      await choice.selectOption({ value: 'new' })
      await expect(find('select.worktree-base', form)).toHaveValue('main')
      await expect(find('input.worktree-branch', form)).toHaveValue(/^minimap\/session-[0-9a-f]{4}$/)
      await find('textarea', form).fill('langsamer Start')
      await find('button*=Starten', form).click()
      // Der Schritt steht vorn im Aufbau und wird fertig.
      await expect(find('.start-steps')).toContainText('Worktree angelegt')
      // Erst wenn der Start steht, zurück ins Raster: Dort gehört die Session zur
      // Umgebung, und ihre Kachel nennt den Worktree.
      await expect(find('.start-steps')).not.toBeAttached()
      await backToGrid()
      await expect(find('article .facts .worktree-name')).toHaveText(/^session-[0-9a-f]{4}$/)
    })

    test('hängt mit einem Worktree den Absatz für den Agenten sichtbar an den Auftrag (worktree-management/07)', async () => {
      const clean = `# branch.oid ${'d'.repeat(40)}\0# branch.head main\0`
      await writeFile(
        answersFile,
        JSON.stringify([
          { args: ['--version'], stdout: 'git version 2.48.1\n' },
          { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${'d'.repeat(40)}\n` },
          { args: ['symbolic-ref', '--quiet', '--short', 'HEAD'], cwd: project, stdout: 'main\n' },
          { args: ['for-each-ref', '--format=%(refname)', 'refs/heads'], cwd: project, stdout: 'refs/heads/main\n' },
          {
            args: ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'],
            cwd: project,
            stdout: `worktree ${gitPath(project)}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n`
          },
          { args: ['--no-optional-locks', 'status', '--porcelain=v2', '--branch', '-z'], stdout: clean }
        ])
      )
      await openProject()
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      const form = find('dialog[open]')
      const prompt = find('textarea', form)
      await prompt.fill('Baue die Karte.')
      const choice = find('select.worktree-choice', form)
      await expect(choice).toBeEnabled()
      await choice.selectOption({ value: 'new' })
      await expect(prompt).toHaveValue(
        /^Baue die Karte\.\n\nDu arbeitest im Worktree session-[0-9a-f]{4} \(Branch minimap\/session-[0-9a-f]{4}, Basis main\)\. Committe auf diesem Branch und merge nicht selbst\.$/
      )
      await choice.selectOption({ value: 'none' })
      await expect(prompt).toHaveValue('Baue die Karte.')
      await find('button*=Abbrechen', form).click()
    })

    test('ein gescheiterter Schritt der Vorbereitung: Ausgabe, „Trotzdem starten“, der Worktree bleibt (worktree-management/06)', async () => {
      // Eingecheckt im Hauptordner; das Ersatzteil von git gibt sie dem neuen Worktree mit.
      // Der Befehl läuft wirklich, in cmd.exe oder /bin/sh, und scheitert mit Code 3.
      const failing = 'echo vorbereitung-kaputt && exit 3'
      createdMinimap = await stat(join(project, '.minimap')).then(
        () => false,
        () => true
      )
      await mkdir(join(project, '.minimap'), { recursive: true })
      await writeFile(setupFile, JSON.stringify({ setup: { windows: [failing], posix: [failing] } }))
      await writeFile(answersFile, JSON.stringify(newWorktreeAnswers()))
      await openProject()
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      const form = find('dialog[open]')
      const choice = find('select.worktree-choice', form)
      await expect(choice).toBeEnabled()
      await choice.selectOption({ value: 'new' })
      await find('textarea', form).fill('langsamer Start')
      await find('button*=Starten', form).click()

      const steps = find('.start-steps')
      await expect(steps).toContainText('Worktree angelegt')
      // Ohne .worktreeinclude im Projekt: nichts zu kopieren (worktree-management/25).
      await expect(steps).toContainText('Nichts zu kopieren')
      // Vor der ersten Vorbereitung fragt der Aufbau nach den Befehlen (Q34).
      await expect(find('.approval .commands', steps)).toHaveText(failing)
      await find('button*=Ausführen', steps).click()
      await expect(find('li.failed', steps)).toContainText('Worktree konnte nicht vorbereitet werden')
      await expect(find('.failure .reason', steps)).toHaveText(`„${failing}“ endete mit Code 3.`)
      // Nach dem Scheitern ist die Ausgabe aufgeklappt.
      await expect(find('.output-toggle', steps)).toHaveAttribute('aria-expanded', 'true')
      await expect(find('.step-output', steps)).toContainText('vorbereitung-kaputt')
      await expect(find('button*=Abbrechen', steps)).toBeVisible()

      await find('button*=Trotzdem starten', steps).click()
      await expect(find('.start-steps')).not.toBeAttached()
      await backToGrid()
      await expect(find('article .facts .worktree-name')).toHaveText(/^session-[0-9a-f]{4}$/)
    })

    test('Befehle aus dem Repo laufen erst nach Zustimmung; „Ohne Vorbereitung starten“ startet ohne sie (Q34)', async () => {
      // Eine eigene Liste: Die Zustimmung aus dem Fall davor gilt nur für ihre.
      const command = 'echo darf-nicht-laufen'
      createdMinimap = await stat(join(project, '.minimap')).then(
        () => false,
        () => true
      )
      await mkdir(join(project, '.minimap'), { recursive: true })
      await writeFile(setupFile, JSON.stringify({ setup: { windows: [command], posix: [command] } }))
      await writeFile(answersFile, JSON.stringify(newWorktreeAnswers()))
      await openProject()
      await holdKey(Key.Alt)
      try {
        await find('button*=Neue Session').click()
      } finally {
        await releaseKey(Key.Alt)
      }
      const form = find('dialog[open]')
      const choice = find('select.worktree-choice', form)
      await expect(choice).toBeEnabled()
      await choice.selectOption({ value: 'new' })
      await find('textarea', form).fill('langsamer Start')
      await find('button*=Starten', form).click()

      const steps = find('.start-steps')
      await expect(find('li.asking', steps)).toContainText('Befehle der Vorbereitung ausführen?')
      await expect(find('.approval .commands', steps)).toHaveText(command)
      await expect(find('.approval .origin', steps)).toHaveText('.minimap/worktree.json')
      await find('button*=Ohne Vorbereitung starten', steps).click()
      await expect(find('.start-steps')).not.toBeAttached()
      await backToGrid()
      await expect(find('article .facts .worktree-name')).toHaveText(/^session-[0-9a-f]{4}$/)
    })

    test('der Schalter „Worktree“ an der Karte startet ohne Dialog in einem neuen Worktree (worktree-management/05)', async () => {
      await writeFile(answersFile, JSON.stringify(newWorktreeAnswers()))
      await openProject()
      const toggle = find('.raster .new-card .worktree-switch input[type="checkbox"]')
      await expect(toggle).toBeEnabled()
      await expect(toggle).not.toBeChecked()
      await toggle.check()
      await expect(toggle).toBeChecked()
      await find('.raster .new-card .new-session').click()
      await expect(find('.start-steps')).toContainText('Worktree angelegt')
      // Ein Schnellstart ohne Auftrag: Das Ersatzteil von Claude Code fragt im Terminal nach dem Vertrauen.
      await expect(find('.start-terminal')).toBeVisible()
      await waitUntil(async () => (await shownInStartTerminal()).includes('Vertraust du diesem Ordner?'))
      await keys('j')
      await expect(find('.start-terminal')).not.toBeAttached()
      await expect(find('.terminal-frame .xterm-screen')).toBeVisible()
      await backToGrid()
      await expect(find('article .facts .worktree-name')).toHaveText(/^session-[0-9a-f]{4}$/)
    })
  })
})
