// Was das Projekt-Kit Menschen antwortet (geteilte-domaene/10 und 17): Hilfe, falsche Aufrufe, Filter und leere Projekte.
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { wertstrom } from '../../../scripts/dev/wertstrom-command.ts'
import { projectFiles } from '../../../scripts/project-kit/files.ts'
import { runKit } from '../../../scripts/project-kit/run.ts'
import { blockerLine } from '../../../scripts/project-kit/pull-requests.ts'
import { FIXTURE } from './project-kit.testutil.ts'

const run = (...args: string[]) => runKit(args, projectFiles(FIXTURE), '')

describe('Hilfe des Projekt-Kits', () => {
  it.each([[['--help']], [['-h']], [['help']], [['board', '--help']], [['-h', 'tickets', '--status', 'x']]])(
    '%j antwortet wie hilfe',
    (args) => {
      expect(run(...args)).toEqual(run('hilfe'))
      expect(run(...args, '--json')).toEqual(run('hilfe', '--json'))
      expect(run(...args).exitCode).toBe(0)
    }
  )

  it('passt in 80 Spalten: je Befehl der Aufruf und darunter eingerückt, was er tut', () => {
    const { out } = run('hilfe')
    expect(out.split('\n').filter((line) => line.length > 80)).toEqual([])
    expect(out).toContain(
      '\n  spur <plan.md> [--streng]\n      Anforderungen eines Plans mit Tickets, Belegen und Lücken; --streng endet\n      bei Lücken mit 1\n'
    )
  })

  it('nennt nach einem falschen Aufruf nur den Aufruf des Befehls und den Weg zur Hilfe', () => {
    const help = 'Alle Befehle: node .minimap/kit.mjs hilfe'
    const usage = 'Aufruf: board [<bereich>] [--spalte <id>]'
    for (const json of [[], ['--json']]) {
      expect(run('board', '--quatsch', ...json).err).toBe(
        `Die Option --quatsch gibt es bei board nicht.\n\n${usage}\n${help}`
      )
      expect(run('board', 'x', ...json).err).toBe(`Den Bereich „x“ gibt es nicht.\n\n${usage}\n${help}`)
      expect(run('board', 'a', 'b', ...json).err).toBe(`${usage}\n${help}`)
      expect(run('quatsch', ...json).err).toBe(`Den Befehl „quatsch“ gibt es nicht.\n\n${help}`)
    }
    expect(JSON.parse(run('board', 'a', 'b', '--json').out).error).toBe(usage)
  })

  it('ein Aufruf ohne Befehl bleibt ein falscher', () => {
    expect(run()).toMatchObject({ exitCode: 2, out: '', err: expect.stringContaining('Der Befehl fehlt.') })
  })
})

describe('Falsche Optionen im Projekt-Kit', () => {
  it.each([
    [['board', '--quatsch'], 'Die Option --quatsch gibt es bei board nicht.'],
    [['tickets', '--quatsch=1'], 'Die Option --quatsch gibt es bei tickets nicht.'],
    [['stand', '-x'], 'Die Option -x gibt es bei stand nicht.'],
    [['board', '--__proto__'], 'Die Option --__proto__ gibt es bei board nicht.'],
    [['board', '--spalte'], 'Die Option --spalte braucht einen Wert.'],
    [['tickets', '--status', '--blockiert'], 'Die Option --status braucht einen Wert.'],
    [['prs', '--offen=ja'], 'Die Option --offen nimmt keinen Wert.']
  ])('%j nennt den Fehler auf Deutsch', (args, sentence) => {
    const { err, exitCode } = run(...args)
    expect(exitCode).toBe(2)
    expect(err.split('\n')[0]).toBe(sentence)
    expect(JSON.parse(run(...args, '--json').out).error).toBe(sentence)
  })
})

describe('Das Projekt-Kit in einem Projekt ohne Tickets', () => {
  let root = ''
  const inProject = async (...args: string[]) => {
    root ||= await mkdtemp(join(tmpdir(), 'minimap-project-kit-'))
    return runKit(args, projectFiles(root), '')
  }
  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
    root = ''
  })

  it.each(['stand', 'board', 'tickets', 'blocker'])(
    '%s sagt, dass es keine gefunden hat, und endet mit 0',
    async (name) => {
      const { out, exitCode } = await inProject(name)
      expect(exitCode).toBe(0)
      expect(out).toContain('Keine Tickets gefunden: Der Ordner .scratch fehlt.')
      expect(out).not.toContain('Nicht lesbar')
      expect(JSON.parse((await inProject(name, '--json')).out).problems).toEqual([])
    }
  )

  it('ein Ticket oder Bereich darin ist ein falscher Aufruf, keine offene Frage', async () => {
    for (const args of [
      ['ticket', 'a/01'],
      ['tickets', 'a']
    ])
      expect(await inProject(...args)).toMatchObject({ exitCode: 2, err: expect.stringContaining('gibt es nicht.') })
  })

  it('ein in workflow.json genannter Ordner, der fehlt, bleibt ein Problem', async () => {
    await inProject('stand')
    await mkdir(join(root, '.minimap'))
    const columns = [{ id: 'offen', title: 'Offen', color: 'slate' }]
    const config = { version: 1, root: 'arbeit', columns, mapping: {}, fallback: 'offen', sessionTarget: 'offen' }
    await writeFile(join(root, '.minimap/workflow.json'), JSON.stringify(config))
    const { out, exitCode } = await inProject('stand', '--json')
    expect(exitCode).toBe(1)
    expect(JSON.parse(out).problems).toEqual([{ file: 'arbeit', reason: 'missing' }])
  })

  it.each([
    ['einen anderen Ordner nennt', '---\nbacklog: arbeit/tickets\n---\n'],
    ['einen ungültigen Ordner nennt', '---\nbacklog: ../weg\n---\n'],
    ['keinen Kopf hat', '# Laden\n'],
    ['kein gültiges YAML ist', '---\nbacklog: [\n---\n'],
    ['kein Text ist', Buffer.from([0xff, 0xfe])]
  ])('wenn ENVIRONMENT.md %s, bleibt der fehlende Ordner ein Problem', async (_, content) => {
    await inProject('stand')
    await writeFile(join(root, 'ENVIRONMENT.md'), content)
    for (const name of ['stand', 'board', 'tickets', 'blocker']) {
      const { out, exitCode } = await inProject(name)
      expect(exitCode, name).toBe(1)
      expect(out, name).not.toContain('Keine Tickets gefunden')
      expect(JSON.parse((await inProject(name, '--json')).out).problems, name).toEqual([
        { file: '.scratch', reason: 'missing' }
      ])
    }
    await writeFile(join(root, 'plan.md'), '# Plan\n')
    expect(wertstrom(['plan.md'], root)).toMatchObject({ exitCode: 1, err: '.scratch fehlt' })
  })

  it.each(['---\nname: Laden\n---\n', '---\nbacklog: ./.scratch/\n---\n'])(
    'eine ENVIRONMENT.md ohne anderen Ordner ändert nichts (%j)',
    async (content) => {
      await inProject('stand')
      await writeFile(join(root, 'ENVIRONMENT.md'), content)
      expect(await inProject('stand')).toMatchObject({
        exitCode: 0,
        out: expect.stringContaining('Keine Tickets gefunden')
      })
    }
  )

  it('ein Verweis ins Leere an der Stelle des Ordners, der ENVIRONMENT.md oder der workflow.json bleibt ein Problem', async () => {
    await inProject('stand')
    await symlink(join(root, 'nirgends'), join(root, '.scratch'), 'junction')
    expect((await inProject('stand')).exitCode).toBe(1)
    await rm(join(root, '.scratch'))
    await symlink(join(root, 'nirgends'), join(root, 'ENVIRONMENT.md'), 'junction')
    expect((await inProject('stand')).exitCode).toBe(1)
    await rm(join(root, 'ENVIRONMENT.md'))
    await mkdir(join(root, '.minimap'))
    await symlink(join(root, 'nirgends'), join(root, '.minimap/workflow.json'), 'junction')
    expect((await inProject('stand')).exitCode).toBe(1)
  })
})

describe('Filter des Projekt-Kits', () => {
  const data = (...args: string[]) => JSON.parse(run(...args, '--json').out)

  it('board --spalte nimmt auch den angezeigten Namen', () => {
    expect(data('board', '--spalte', 'bau').columns).toHaveLength(1)
    for (const name of ['Im Bau', 'im bau'])
      expect(run('board', '--spalte', name)).toEqual(run('board', '--spalte', 'bau'))
    expect(run('board', '--spalte', 'Bau!').err).toContain('Spalten: offen, bau, fertig.')
  })

  it('prs --stufe nimmt auch den angezeigten Namen', () => {
    expect(data('prs', '--stufe', 'in-development').pullRequests).toHaveLength(1)
    for (const name of ['Entwicklung', 'entwicklung'])
      expect(run('prs', '--stufe', name)).toEqual(run('prs', '--stufe', 'in-development'))
    expect(run('prs', '--stufe', 'ohne Stufe')).toMatchObject({ exitCode: 0, out: expect.stringContaining('(0)') })
  })

  it('tickets nennt zu einem Status ohne Treffer die vorkommenden', () => {
    expect(run('tickets', '--status', 'quatsch')).toMatchObject({
      exitCode: 0,
      out: '# Tickets (0)\n\nDen Status „quatsch“ hat kein Ticket. Es gibt: archived, claimed, needs-info, ready-for-agent, resolved.'
    })
    expect(run('tickets', 'lager', '--status', 'claimed').out).toContain('Es gibt: needs-info, ready-for-agent.')
    // Den Status gibt es, nur kein blockiertes Ticket damit.
    expect(run('tickets', '--status', 'claimed', '--blockiert').out).toBe('# Tickets (0)')
  })
})

it('ein Blocker nennt seinen Zeitpunkt wie der Abgleich; was keiner ist, bleibt, wie es dasteht', () => {
  const line = (since: string) => blockerLine({ ref: '#7', kind: 'pr', reason: '', since })
  expect(line('2026-12-21T09:00:00+01:00')).toBe('- #7 · Pull Request · seit 2026-12-21 08:00 UTC')
  for (const since of ['2026-12-21', 'Woche 3', '2026-99-99T08:00:00Z'])
    expect(line(since)).toBe(`- #7 · Pull Request · seit ${since}`)
})
