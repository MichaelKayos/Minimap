// Das Board liest Tickets aus den Worktrees (worktree-management/12): Mit aufgezeichneten Antworten
// von git (`git-antworten.json`, tests/fakes/platform.ts) zeigt das Board die Fassung eines Tickets aus
// dem Worktree seines Tickets mit „im Worktree <Name>“, dort neu angelegte Tickets ebenso, und Abhaken
// schreibt in die Kopie im Worktree. Ist der Worktree aufgeräumt, gilt wieder der Hauptordner. Die Regeln
// prüfen tests/unit/shared/workflow/worktree-tickets.test.ts und tests/unit/main/workflow/worktree-board.test.ts;
// hier nur der Weg durch Hauptprozess, Vertrag und Oberfläche.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { projectName } from '../../fixtures/fixtures.mjs'
import { byRole, page, Key, expect, find, keys, test, e2eRoot } from '../../support/harness.mjs'
import { statusArgs } from './ausgangslage.mjs'
import { withSeriesProof } from '../../support/series-proof.mjs'
import { project, showFeatures, lockTicket } from '../../support/shared.mjs'
import { nordlicht } from '../../support/nordlicht.mjs'

nordlicht(({ openProject, startPage }) => {
  test.describe('Board mit Tickets aus Worktrees', () => {
    const answersFile = join(e2eRoot, 'git-antworten.json')
    const worktrees = join(e2eRoot, `${projectName}.worktrees`)
    const worktree = join(worktrees, 'alpha-02')
    const branch = 'minimap/alpha/02-zwei'
    const scratch = join(project, '.scratch')
    const minimapDir = join(project, '.minimap')
    // Eigener Ticketpfad: 04c startet eine Umsetzung und behält deren Originalauftrag im Profil.
    const ticketIn = (base, name) => join(base, '.scratch', 'alpha', 'issues', name)
    /** Wie Git Ordner nennt: unter Windows mit `/`. */
    const gitPath = (path) => path.replaceAll('\\', '/')
    const card = (number) =>
      page()
        .getByRole('article')
        .filter({ hasText: '#' + number })
        .first()
    const details = () => byRole('complementary', 'Ticket-Details')
    const ticketText = (title) =>
      `# ${title}\n\n**Status:** ready-for-agent\n\n## Abnahmekriterien\n\n- [ ] a\n- [ ] b\n\n## Comments\n`

    /** Aufgezeichnete Antworten wie von git 2.48.1: der Ordner als Hauptordner, mit oder ohne den Worktree. */
    const answers = (withWorktree) => [
      { args: ['--version'], stdout: 'git version 2.48.1\n' },
      { args: ['rev-parse', '--verify', '--quiet', 'HEAD'], cwd: project, stdout: `${'d'.repeat(40)}\n` },
      {
        args: ['-c', 'core.longpaths=true', 'worktree', 'list', '--porcelain'],
        cwd: project,
        stdout:
          `worktree ${gitPath(project)}\nHEAD ${'d'.repeat(40)}\nbranch refs/heads/main\n\n` +
          (withWorktree
            ? `worktree ${gitPath(worktree)}\nHEAD ${'b'.repeat(40)}\nbranch refs/heads/${branch}\nlocked added with --lock\n\n`
            : '')
      }
    ]

    async function put(path, text) {
      await mkdir(dirname(path), { recursive: true })
      await writeFile(path, text)
    }

    test.beforeEach(async () => {
      // Während die Testordner ersetzt werden, darf kein Fenster des vorigen Falls sie beobachten.
      await startPage()
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
      for (const base of [project, worktree]) {
        await put(join(base, '.scratch', 'alpha', 'spec.md'), '# Alpha\n')
        await put(ticketIn(base, '02-zwei-worktree.md'), ticketText('02: Zwei'))
        await put(ticketIn(base, '03-drei.md'), ticketText('03: Drei'))
      }
      // Im Worktree geändert und neu angelegt.
      await put(ticketIn(worktree, '02-zwei-worktree.md'), ticketText('02: Zwei im Worktree'))
      await put(ticketIn(worktree, '05-fuenf.md'), ticketText('05: Fünf'))
    })

    test.afterEach(async () => {
      await rm(answersFile, { force: true })
      await rm(worktrees, { recursive: true, force: true })
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
    })

    test('prüft das Ticket im Hauptbereich mit dem Vergleich seines Worktrees', async () => {
      const content = '---\nstage: verify\n---\n' + ticketText('02: Zwei im Worktree')
      await put(ticketIn(worktree, '02-zwei-worktree.md'), content)
      const file = 'src/summe.ts'
      await put(join(worktree, file), 'neu\n')
      const range = 'main...' + branch
      const flags = ['diff', '--no-color', '--no-ext-diff', '--no-textconv']
      await writeFile(
        answersFile,
        JSON.stringify([
          ...answers(true),
          {
            args: statusArgs,
            cwd: gitPath(worktree),
            stdout: '# branch.oid ' + 'b'.repeat(40) + '\0# branch.head ' + branch + '\0'
          },
          {
            args: [...flags, '-z', '--raw', '--numstat', '-M', range, '--'],
            cwd: project,
            stdout: ':100644 100644 1111111 2222222 M\0' + file + '\0' + '1\t1\t' + file + '\0'
          },
          {
            args: ['--literal-pathspecs', ...flags, '-M', range, '--', file],
            cwd: project,
            stdout: '@@ -1 +1 @@\n-alt\n+neu\n'
          }
        ])
      )
      await openProject()
      await showFeatures()
      await byRole(
        'listitem',
        /^Alpha, /,
        byRole('region', 'Feature Backlog', byRole('complementary', 'Seitenleiste'))
      ).click()
      await expect(
        card('02')
          .getByText(/im Worktree/i)
          .first()
      ).toBeVisible()
      await byRole('button', /Zwei|Geführt/, card('02')).evaluate((element) => element.focus())
      await keys(Key.Enter)
      await byRole('button', 'Prüfen', details()).click()
      await expect(page().getByRole('main').getByRole('heading', { level: 1 }).first()).toHaveText(/Zwei im Worktree/)
      await expect(byRole('button', /^Änderungen/, page().getByRole('main'))).toHaveText(/1 Datei, \+1 −1/)
      await byRole('button', /^Änderungen/, page().getByRole('main')).click()
      await expect(page().getByRole('main').getByText('neu', { exact: true }).first()).toHaveText(/neu$/)
      await byRole('link', /^(Geführt prüfen|Pausieren|Fortsetzen)$/).click()
      await byRole('button', /^Diff öffnen/).click()
      await expect(page().getByRole('main').getByText('neu', { exact: true }).first()).toHaveText(/neu$/)
      await keys(Key.Escape)
      // ohne Namen: Das eingebettete Diff soll nach Escape aus dem DOM entfernt sein.
      await expect(find('.guided .ticket-changes')).not.toBeAttached()
      await expect(page().getByRole('main')).toContainText(/Punkt 1/)
      expect(await readFile(ticketIn(worktree, '02-zwei-worktree.md'), 'utf8')).toBe(content)
    })

    async function prepareGuide(criteria) {
      const content = '---\nstage: verify\n---\n' + ticketText('02: Geführt').replace('- [ ] a\n- [ ] b', criteria)
      await put(ticketIn(worktree, '02-zwei-worktree.md'), content)
      await writeFile(
        answersFile,
        JSON.stringify([
          ...answers(true),
          {
            args: statusArgs,
            cwd: gitPath(worktree),
            stdout: '# branch.oid ' + 'b'.repeat(40) + '\0# branch.head ' + branch + '\0'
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
              'main...' + branch,
              '--'
            ],
            cwd: project,
            stdout: ''
          }
        ])
      )
      return content
    }
    test('führt über zwei Features, nimmt die Schnellabnahme zurück und wartet bei Schreibfehlern', async () => {
      const content = await prepareGuide('- [x] Farbe\n  - Prüfung: standard · Blau · workflow:check@v1')
      const beta = join(scratch, 'beta', 'issues', '01-fremd.md')
      const last = join(scratch, 'beta', 'issues', '02-ziel.md')
      // Beide Feature-Ordner gehören zum Ausgangsstand. Die Tickets kommen erst nach Alpha hinzu.
      await put(join(scratch, 'beta', 'spec.md'), '# Beta\n')
      await mkdir(dirname(beta), { recursive: true })
      await withSeriesProof(
        join(e2eRoot, 'profile'),
        project,
        '.scratch/alpha/issues/02-zwei-worktree.md',
        content,
        async () => {
          await openProject()
          await showFeatures()
          await expect(byRole('button', /Geführt/, page().getByRole('main'))).toBeVisible()
          // Die lokale Wartezeit von Alpha beginnt vor den Einträgen aus Beta.
          await put(beta, '# 01: Fremd\n\n**Status:** ready-for-human\n')
          await expect(byRole('button', /Fremd/, page().getByRole('main'))).toBeVisible()
          await put(last, '# 02: Ziel\n\n**Status:** ready-for-human\n')
          await expect(byRole('button', /Ziel/, page().getByRole('main'))).toBeVisible()
          await byRole('button', 'Prüfung starten').click()
          const query = byRole('searchbox', 'Ticket oder Feature')
          await query.fill('nirgends')
          await expect(page().getByRole('dialog')).toContainText(/Keine passenden Tickets/)
          const submit = byRole('button', 'Serie starten')
          await expect(submit).toBeDisabled()
          await query.fill('')
          await expect(page().getByRole('dialog')).toContainText(/3 Tickets/)
          await submit.click()
          const title = page().getByRole('main').getByRole('heading', { level: 1 }).first()
          await expect(title).toHaveText(/Geführt/)
          await byRole('link', /^(Geführt prüfen|Pausieren|Fortsetzen)$/).click()
          // ohne Namen: Der inaktive Bereich hat während der Pause keine zugängliche Rolle. Geprüft wird das inert-Attribut.
          await expect(find('.guided')).toHaveAttribute('inert', '')
          await byRole('link', /^(Geführt prüfen|Pausieren|Fortsetzen)$/).click()
          // ohne Namen: Der inaktive Bereich hat während der Pause keine zugängliche Rolle. Geprüft wird das inert-Attribut.
          await expect(find('.guided')).not.toHaveAttribute('inert', '')
          async function quick() {
            await expect(page().getByRole('main')).toContainText(/1 nachgewiesen/)
            await expect(page().getByRole('main')).toContainText(/0 Dateien/)
            await byRole('button', 'Abnehmen').click()
            await expect(title).toHaveText(/Fremd/)
          }
          await quick()
          await byRole('button', 'Rückgängig').click()
          await expect(title).toHaveText(/Geführt/)
          await quick()
          await writeFile(beta, '# 01: Fremd\n\n**Status:** resolved\n')
          await expect(title).toHaveText(/Ziel/)
          await byRole('link', 'Detailansicht').click()
          await byRole('button', 'Abnehmen').click()
          const unlock = await lockTicket(last)
          try {
            await byRole(
              'button',
              /^(Abnehmen|Zurückgeben|Zurückgeben und Session starten)$/,
              page().getByRole('dialog')
            ).click()
            await expect(page().getByRole('dialog').getByRole('alert').first()).toBeVisible()
            await expect(title).toHaveText(/Ziel/)
          } finally {
            await unlock()
          }
          await byRole(
            'button',
            /^(Abnehmen|Zurückgeben|Zurückgeben und Session starten)$/,
            page().getByRole('dialog')
          ).click()
          await expect(byRole('heading', 'Prüfserie abgeschlossen')).toHaveText(/Prüfserie abgeschlossen/)
          await expect(page().getByRole('main').getByRole('listitem')).toHaveCount(2)
          await byRole('button', /Geführt/, page().getByRole('main')).click()
          await expect(title).toHaveText(/Geführt/)
          // Die Bilanz bleibt nach dem Öffnen eines Tickets erreichbar, bis sie bewusst geschlossen wird.
          await showFeatures()
          await byRole('button', 'Ergebnisse ansehen').click()
          await expect(byRole('heading', 'Prüfserie abgeschlossen')).toBeVisible()
          await byRole('button', 'Serie schließen').click()
          await expect(byRole('button', 'Ergebnisse ansehen')).not.toBeAttached()
        }
      )
    })

    async function guide(criteria) {
      await prepareGuide(criteria)
      await openProject()
      await showFeatures()
      await byRole(
        'listitem',
        /^Alpha, /,
        byRole('region', 'Feature Backlog', byRole('complementary', 'Seitenleiste'))
      ).click()
      await expect(
        card('02')
          .getByText(/im Worktree/i)
          .first()
      ).toBeVisible()
      await byRole('button', /Zwei|Geführt/, card('02')).evaluate((element) => element.focus())
      await keys(Key.Enter)
      await byRole('button', 'Prüfen', details()).click()
      await expect(byRole('button', /^Änderungen/, page().getByRole('main'))).toHaveText(/0 Dateien/)
      await byRole('link', /^(Geführt prüfen|Pausieren|Fortsetzen)$/).click()
    }

    test('führt neun manuelle Kriterien zum selben Zähler in Entscheidung und Dialog', async () => {
      await guide(Array.from({ length: 9 }, (_, i) => '- [x] Sichtprüfung ' + (i + 1)).join('\n'))
      for (let i = 1; i <= 9; i++) {
        await expect(page().getByRole('main')).toContainText(new RegExp('Punkt ' + i + ' von 9'))
        await byRole('button', 'Erfüllt').click()
      }
      await expect(page().getByRole('main')).toContainText(/9 von 9/)
      await byRole('button', 'Abnehmen').click()
      await expect(page().getByRole('dialog')).toContainText(/9 von 9/)
      // Neun Bestätigungen lassen kein ungeprüftes Kriterium und keinen fehlenden Beleg übrig.
      await expect(page().getByRole('dialog')).not.toContainText(/ohne Beleg|offenes? Kriteri/)
      await byRole('button', /^(Abbrechen|Abwarten)$/, page().getByRole('dialog')).click()
      await byRole('link', 'Detailansicht').click()
      await expect(page().getByRole('main')).toContainText(/9 nachgewiesen/)
    })

    test('behält nach acht Bestätigungen eine Beanstandung bis zur Rücknahme', async () => {
      await guide(Array.from({ length: 9 }, (_, i) => '- [x] Anzeige ' + (i + 1)).join('\n'))
      for (let i = 0; i < 8; i++) await byRole('button', 'Erfüllt').click()
      await byRole('button', 'Beanstanden').click()
      await byRole('textbox', 'Beobachtet').fill('Schaltfläche fehlt')
      await byRole('button', 'Beanstandung speichern').click()
      await expect(page().getByRole('main')).toContainText(/8 von 9/)
      await expect(page().getByRole('main')).toContainText(/Beanstandet/)
      // Der Abnahmedialog zählt dieselben acht Bestätigungen wie die Entscheidung.
      await byRole('button', 'Abnehmen').click()
      await expect(page().getByRole('dialog')).toContainText(/8 von 9/)
      await byRole('button', /^(Abbrechen|Abwarten)$/, page().getByRole('dialog')).click()
      await byRole('button', /^Zurück zu Punkt/).click()
      await byRole('button', 'Beanstandung zurücknehmen').click()
      await expect(byRole('button', 'Erfüllt')).toBeVisible()
    })

    test('eine ausgesetzte automatische Prüfung bleibt auch als letzter Einzelpunkt offen', async () => {
      await guide('- [x] Kein Testlauf\n  - Prüfung: standard · Prüfung ausgesetzt · workflow:check@v1')
      await expect(page().getByRole('main')).toContainText(/Punkt 1 von 1/)
      await expect(byRole('button', 'Erfüllt')).not.toBeAttached()
      await byRole('button', 'Zur Entscheidung').click()
      await byRole('button', /^Zurück zu Punkt/).click()
      await expect(page().getByRole('main')).toContainText(/Punkt 1 von 1/)
    })
  })
})
