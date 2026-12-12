// Das Board liest Tickets aus den Worktrees (worktree-management/12): Mit aufgezeichneten Antworten
// von git (`git-antworten.json`, tests/fakes/platform.ts) zeigt das Board die Fassung eines Tickets aus
// dem Worktree seines Tickets mit „im Worktree <Name>“, dort neu angelegte Tickets ebenso, und Abhaken
// schreibt in die Kopie im Worktree. Ist der Worktree aufgeräumt, gilt wieder der Hauptordner. Die Regeln
// prüfen tests/unit/shared/workflow/worktree-tickets.test.ts und tests/unit/main/workflow/worktree-board.test.ts;
// hier nur der Weg durch Hauptprozess, Vertrag und Oberfläche.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { projectName } from '../fixtures/fixtures.mjs'
import { Key, expect, find, innerText, keys, test, waitUntil, e2eRoot } from '../support/harness.mjs'
import { project, showFeatures } from './support/shared.mjs'
import { nordlicht } from './support/nordlicht.mjs'

nordlicht(({ openProject }) => {
  test.describe('Board mit Tickets aus Worktrees', () => {
    const answersFile = join(e2eRoot, 'git-antworten.json')
    const worktrees = join(e2eRoot, `${projectName}.worktrees`)
    const worktree = join(worktrees, 'alpha-02')
    const branch = 'minimap/alpha/02-zwei'
    const scratch = join(project, '.scratch')
    const minimapDir = join(project, '.minimap')
    const ticketIn = (base, name) => join(base, '.scratch', 'alpha', 'issues', name)
    /** Wie Git Ordner nennt: unter Windows mit `/`. */
    const gitPath = (path) => path.replaceAll('\\', '/')
    const card = (number) =>
      find(`//article[contains(@class, "card")][.//span[@class="ticket-id" and normalize-space(.)="#${number}"]]`)
    const details = () => find('aside.ticket-details')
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
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
      for (const base of [project, worktree]) {
        await put(join(base, '.scratch', 'alpha', 'spec.md'), '# Alpha\n')
        await put(ticketIn(base, '02-zwei.md'), ticketText('02: Zwei'))
        await put(ticketIn(base, '03-drei.md'), ticketText('03: Drei'))
      }
      // Im Worktree geändert und neu angelegt.
      await put(ticketIn(worktree, '02-zwei.md'), ticketText('02: Zwei im Worktree'))
      await put(ticketIn(worktree, '05-fuenf.md'), ticketText('05: Fünf'))
    })

    test.afterEach(async () => {
      await rm(answersFile, { force: true })
      await rm(worktrees, { recursive: true, force: true })
      await rm(scratch, { recursive: true, force: true })
      await rm(minimapDir, { recursive: true, force: true })
    })

    test('zeigt die Fassung aus dem Worktree, schreibt dorthin und gilt nach dem Aufräumen wieder dem Hauptordner', async () => {
      await writeFile(answersFile, JSON.stringify(answers(true)))
      await openProject()
      await showFeatures()
      await find('button.feature-row*=Alpha').click()
      await expect(find('h1=Alpha')).toBeVisible()

      // Die Fassung aus dem Worktree mit Hinweis, das neue Ticket ebenso, das übrige ohne.
      await expect(find('.card-title', card('02'))).toHaveText('Zwei im Worktree', innerText)
      await expect(find('.in-worktree', card('02'))).toHaveText(/im Worktree\s+alpha-02/, innerText)
      await expect(find('.in-worktree', card('02'))).toHaveAttribute('title', 'im Worktree alpha-02')
      await expect(find('.in-worktree', card('05'))).toBeVisible()
      await expect(find('.in-worktree', card('03'))).not.toBeAttached()

      // Abhaken schreibt in die Kopie im Worktree; der Hauptordner bleibt, wie er war.
      await find('.card-title', card('02')).evaluate((element) => element.focus())
      await keys(Key.Enter)
      await find('.criteria li:nth-child(1) input', details()).click()
      await waitUntil(async () => (await readFile(ticketIn(worktree, '02-zwei.md'), 'utf8')).includes('- [x] a'), {
        timeoutMsg: 'Das Kriterium fehlt im Worktree'
      })
      expect(await readFile(ticketIn(project, '02-zwei.md'), 'utf8')).toBe(ticketText('02: Zwei'))
      await keys(Key.Escape)

      // Aufgeräumt: Git nennt den Worktree nicht mehr. Beim nächsten Blick (alle fünf bis zwanzig Sekunden) gilt der Hauptordner.
      await writeFile(answersFile, JSON.stringify(answers(false)))
      await expect(find('.in-worktree', card('02'))).not.toBeAttached({ timeout: 30_000 })
      await expect(find('.card-title', card('02'))).toHaveText('Zwei', innerText)
      await expect(card('05')).not.toBeAttached()
    })

    // worktree-management/23: Die Details nennen den Worktree, und „Datei öffnen“ zeigt die Kopie in der Vorschau.
    test('Ticket-Details nennen den Worktree; „Datei öffnen“ zeigt die Kopie nur lesend in der Vorschau', async () => {
      await writeFile(answersFile, JSON.stringify(answers(true)))
      await openProject()
      await showFeatures()
      await find('button.feature-row*=Alpha').click()
      await expect(find('.in-worktree', card('02'))).toBeVisible()

      await find('.card-title', card('02')).evaluate((element) => element.focus())
      await keys(Key.Enter)
      await expect(find('.head .in-worktree', details())).toHaveText(/im Worktree\s+alpha-02/, innerText)
      await find('button.open-file', details()).click()

      const copy = () => find('.ticket-copy')
      await expect(find('h1.name', copy())).toHaveText('02-zwei.md', innerText)
      await expect(find('.bar .in-worktree', copy())).toHaveText(/im Worktree\s+alpha-02/, innerText)
      await expect(find('.markdown', copy())).toHaveText(/Zwei im Worktree/, innerText)
      await expect(find('textarea', copy())).not.toBeAttached()
    })
  })
})
