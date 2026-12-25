// `zaehlen` an einem kleinen Repository: Tickets auf dem Stand-Branch, geschlossene im Haupt-Branch, Merges aus Paketen.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { describe, expect, it } from 'vitest'
import { mergedTicket, ticketId } from '@scripts/leitstand/zaehlen.ts'
import { gitIn, workshop } from './leitstand.testutil.ts'

const TICKETS = ['k/1', 'k/2', 'k/3', 'k/04', 'k/5', 'k/9']
const run = (part: object = {}) => ({
  title: 'Kasse',
  stand: 'stand',
  main: 'main',
  strands: [
    {
      id: 'bau',
      title: 'Bau',
      milestones: [
        { title: 'Eins', total: 1, tickets: TICKETS },
        { title: 'Zwei', total: 7, built: 2 }
      ]
    }
  ],
  packages: [
    { id: 'gemergt', tickets: [{ id: 'k/05', merges: ['abc1234'] }] },
    { id: 'offen', tickets: ['k/1'] }
  ],
  ...part
})

function repository(run: object) {
  const place = workshop(run)
  const { root } = place
  const issues = join(root, '.scratch/k/issues')
  const put = (number: string, stage: string, status = 'claimed') =>
    writeFileSync(join(issues, `${number}-x.md`), `---\nstage: ${stage}\nstatus: ${status}\n---\n# ${number}: x\n`)
  const commit = () => {
    gitIn(root, 'add', '.scratch')
    gitIn(root, 'commit', '-q', '-m', 'x')
  }
  mkdirSync(issues, { recursive: true })
  gitIn(root, 'init', '-q', '-b', 'main')
  for (const number of ['01', '02', '03', '05']) put(number, 'ready')
  put('04', 'verify', 'resolved')
  commit()
  gitIn(root, 'switch', '-q', '-c', 'stand')
  put('02', 'build')
  put('03', 'verify')
  commit()
  // Der Arbeitsordner zählt nicht.
  put('01', 'verify')
  return place
}

it('rechnet die Zahlen aus den Branches und lässt Meilensteine ohne Tickets stehen', async () => {
  const { call, read } = repository(run())
  const { out, exitCode } = await call(['zaehlen'])
  expect(exitCode).toBe(0)
  expect(out.split('\n')).toEqual([
    'Meilenstein „bau/1“ geändert: gesamt 1 → 6, gebaut leer → 4, belegt leer → 2, im Hauptprojekt leer → 1. (Eins)',
    '  nicht auf stand: k/09',
    '  nur ein Teil der Meilensteine nennt Tickets, darum ohne Zahlen zum ganzen Strang'
  ])
  expect(read().strands[0].milestones).toEqual([
    { title: 'Eins', total: 6, tickets: TICKETS, built: 4, proven: 2, delivered: 1 },
    { title: 'Zwei', total: 7, built: 2 }
  ])
}, 30_000)

it('schreibt die Zahlen an den gezählten Meilenstein, auch wenn Kennungen Zahlen sind', async () => {
  const milestones = [
    { id: '2', title: 'Zwei', tickets: ['k/1'] },
    { id: '3', title: 'Drei', tickets: ['k/2', 'k/3'] }
  ]
  const { call, read } = repository(run({ strands: [{ title: 'Ohne id', milestones }] }))
  expect((await call(['zaehlen'])).exitCode).toBe(0)
  expect(read().strands[0].milestones).toMatchObject([
    { title: 'Zwei', total: 1 },
    { title: 'Drei', total: 2, built: 2 }
  ])
}, 30_000)

it('schreibt nichts, wenn Git einen Branch nicht kennt oder keiner genannt ist', async () => {
  for (const [part, says] of [
    [{ stand: 'fehlt' }, 'Den Branch „fehlt“ kennt Git hier nicht. Erst git fetch'],
    [{ stand: '--all' }, 'Den Branch „--all“ kennt Git hier nicht.'],
    [{ main: null }, 'Stand- und Haupt-Branch fehlen']
  ] as const) {
    const { call, text } = repository(run(part))
    const before = text()
    expect((await call(['zaehlen'])).err).toContain(says)
    expect(text()).toBe(before)
  }
}, 30_000)

it('sagt, was fehlt, wenn kein Meilenstein Tickets nennt', async () => {
  const { call } = repository(run({ strands: [] }))
  expect((await call(['zaehlen'])).out).toContain('--tickets')
}, 30_000)

it('versteht Tickets mit und ohne führende Null, aber keinen Pfad', () => {
  expect(['k/7', 'k/07', ' k/7 ', 'k/07-bon-2.md'].map(ticketId)).toEqual(['k/07', 'k/07', 'k/07', 'k/07'])
  expect(['7', 'k/x', 'a/b/7', ''].map(ticketId)).toEqual([undefined, undefined, undefined, undefined])
})

it('erkennt am Betreff eines Merges das Ticket, das er bringt, und sonst keines', () => {
  const found = {
    'kasse/04 in den Umbau gemergt': 'kasse/04',
    'kasse/4, Befunde und Entscheidung 78, gemergt': 'kasse/04',
    "Merge branch 'pr-12/bon-druck-04' into stand": 'bon-druck/04',
    "Merge remote-tracking branch 'origin/pr-12/kasse/04'": 'kasse/04',
    'Merge pull request #7 from wer/pr-12/kasse-04': 'kasse/04',
    'E260 in ADR 0059 und kasse/04 bis 06 gemergt': undefined,
    'main (#333, #378) gemergt': undefined,
    "Merge branch 'main' into stand": undefined
  }
  for (const [subject, ticket] of Object.entries(found)) expect(mergedTicket(subject), subject).toBe(ticket)
})

/** Zwei Stand-Branches über einem Haupt-Branch; `put` schreibt ein Ticket, wie der Tracker es kennt. */
function strandRepository(run: object) {
  const place = workshop(run)
  const { root } = place
  const git = (...args: string[]) => gitIn(root, ...args)
  const put = (file: string, lines: string, stage = '') => {
    const folder = join(root, '.scratch', file.split('/')[0] ?? '', 'issues')
    mkdirSync(folder, { recursive: true })
    const head = stage && `---\nstage: ${stage}\n---\n\n`
    const criteria = '## Abnahmekriterien\n\n- [x] Eins\n- [ ] Zwei\n\n## Comments\n\n- [ ] keines\n'
    writeFileSync(join(folder, `${file.split('/')[1]}.md`), `${head}# Ticket\n\n${lines}\n\n${criteria}`)
  }
  const commit = (message: string) => {
    git('add', '.scratch')
    git('commit', '-q', '--allow-empty', '-m', message)
  }
  const merge = (branch: string, message: string) => {
    git('switch', '-q', '-c', branch)
    commit('Arbeit')
    git('switch', '-q', '-')
    git('merge', '-q', '--no-ff', '-m', message, branch)
  }
  git('init', '-q', '-b', 'main')
  return { ...place, git, put, commit, merge }
}

const ready = '**Status:** ready-for-agent'
const by = (...ids: string[]) => `**Blocked by:** ${ids.join(', ')}\n\n${ready}`

describe('Zahlen eines Strangs', () => {
  const strand = (tickets: string[], part: object = {}) => ({ id: 's', title: 'S', stand: 'stand', tickets, ...part })
  const plan = (...strands: object[]) => ({ title: 'K', main: 'main', strands })

  it('sind baubar, Kriterien, Bereiche und Tickets für den Nutzer; baubar nur mit erfüllten Blockern', async () => {
    const inside = ['01', '02', '03', '04', '05', '06', '07', '08'].map((number) => `k/${number}`)
    const { call, read, put, commit, merge, git, root } = strandRepository(
      plan(strand([...inside, 'lager/01'], { metrics: { next: 'bald', ready: 9, eigenes: 1 } }))
    )
    put('k/01-a', ready)
    commit('Anfang')
    merge('eins', 'Merge pull request #7 from wer/kasse')
    put('k/02-b', by('01', 'fern/01'))
    put('k/03-c', by('fern/02'))
    put('k/04-d', by('fern/03'))
    put('k/05-e', `**Wartet auf:** Pull Request #7 in main\n\n${ready}`)
    put('k/06-f', `**Wartet auf:** Pull Request #8 in main\n\n${ready}`)
    put('k/07-g', '**Status:** claimed')
    put('k/08-h', by('fern/09'))
    put('lager/01-a', ready)
    put('fern/01-a', '**Status:** resolved')
    put('fern/02-b', `**Blocked by:** 04\n\n${ready}`)
    put('fern/03-c', ready, 'verify')
    put('fern/04-d', '**Status:** ready-for-human')
    writeFileSync(join(root, '.scratch/lager/spec.md'), '# Lager und Regal\n')
    git('switch', '-q', '-c', 'stand')
    commit('Tickets')
    merge('pr-1/k-01', 'k/01 gemergt')
    const { out } = await call(['zaehlen'])
    expect(out.split('\n')).toEqual([
      'Strang „S“: 4 jetzt baubar, 1 für dich, 9 von 18 Kriterien abgehakt.',
      '  jetzt baubar: k/02, k/04, k/05, lager/01',
      '  Blocker erfüllt, wartet aber auf einen Pull Request oder den Nutzer: k/06',
      '  für den Nutzer: fern/04',
      '  Der Satz unter „jetzt baubar“ ist älter als diese Zahl. Neu setzen: strang <id> --metriken \'{"next":"…"}\''
    ])
    const [counted] = read().strands
    expect(counted).toMatchObject({ total: 9, built: 1, proven: 0, delivered: 0 })
    expect(counted.metrics).toEqual({
      next: 'bald',
      eigenes: 1,
      ready: 4,
      yours: 1,
      criteria: { done: 9, total: 18 },
      areas: [
        { id: 'k', title: 'K', total: 8, built: 1 },
        { id: 'lager', title: 'Lager und Regal', total: 1, built: 0 }
      ]
    })
  }, 30_000)

  it('kommen je Strang von seinem eigenen Stand-Branch, und ein umbenannter Bereich behält seinen Titel', async () => {
    const areas = [{ id: 'lager', title: 'Regal', total: 9, built: 9 }]
    const { call, read, put, commit, git } = strandRepository(
      plan(
        strand(['k/01'], { milestones: [{ title: 'M', tickets: ['k/01'] }] }),
        strand(['k/01', 'lager/01'], { id: 't', stand: 'anderer', metrics: { areas } })
      )
    )
    put('k/01-a', ready)
    put('lager/01-a', ready)
    commit('Anfang')
    git('branch', 'stand')
    git('switch', '-q', '-c', 'anderer')
    put('k/01-a', ready, 'verify')
    commit('belegt')
    await call(['zaehlen'])
    const [one, two] = read().strands
    expect(one).toMatchObject({ built: 0, milestones: [{ total: 1, built: 0 }], metrics: { ready: 1 } })
    expect(one.metrics).not.toHaveProperty('areas')
    expect(two).toMatchObject({ total: 2, built: 1, proven: 1, metrics: { ready: 1 } })
    expect(two.metrics.areas.map(({ title }: { title: string }) => title)).toEqual(['K', 'Regal'])
  }, 30_000)

  it('nennen ein Ticket, das in keinem Meilenstein steht, und sagen, wenn es das auf dem Stand nicht gibt', async () => {
    const milestones = [{ title: 'M', tickets: ['k/01', 'k/08'] }]
    const { call, read, put, commit, git } = strandRepository(plan(strand(['k/01', 'k/02', 'k/09'], { milestones })))
    put('k/01-a', ready)
    put('k/02-b', ready)
    commit('Anfang')
    git('branch', 'stand')
    const { out } = await call(['zaehlen'])
    expect(out.split('\n').slice(1)).toEqual([
      '  nicht auf stand: k/08',
      'Strang „S“: 2 jetzt baubar, 0 für dich.',
      '  jetzt baubar: k/01, k/02',
      '  in keinem Meilenstein: k/02, k/09',
      '  nicht auf stand: k/09'
    ])
    expect(read().strands[0]).toMatchObject({ total: 4, milestones: [{ total: 2 }] })
  }, 30_000)

  it('lassen weg, was sich nicht belegen lässt, und raten nicht zwischen zwei Dateien mit einer Nummer', async () => {
    const { call, read, put, commit, git, text } = strandRepository(plan(strand(['k/01', 'k/02'])))
    put('k/01-a', ready)
    put('k/01-b', ready)
    commit('Anfang')
    git('branch', 'stand')
    expect((await call(['zaehlen'])).out.split('\n')).toEqual([
      'Strang „S“: 0 jetzt baubar, 0 für dich.',
      '  nicht auf stand: k/02',
      '  Nummer mehrfach vergeben, nenne den Dateinamen (<bereich>/<nummer>-<titel>): k/01 (01-a.md, 01-b.md)'
    ])
    expect(read().strands[0].metrics).toEqual({ ready: 0, yours: 0 })
    expect((await call(['strang', 's', '--tickets', 'k/01-b'])).exitCode).toBe(0)
    expect((await call(['zaehlen'])).out).toContain('1 jetzt baubar, 0 für dich, 1 von 2 Kriterien abgehakt')
    // Zweimal gezählt ändert nichts.
    const before = text()
    await call(['zaehlen'])
    expect(text()).toBe(before)
  }, 30_000)

  it('trennen zwei Tickets mit gleicher Nummer, wenn beide mit Dateinamen genannt sind', async () => {
    const both = ['k/01-eins', 'k/01-zwei']
    const apart = both.map((ticket) => ({ title: ticket, tickets: [ticket] }))
    const { call, read, put, commit, merge, git } = strandRepository(
      plan(
        strand([], { milestones: [{ title: 'M', tickets: [...both, 'k/02'] }] }),
        strand([], { id: 't', milestones: [...apart, { title: 'Rest', tickets: ['k/2'] }] })
      )
    )
    put('k/01-eins', ready, 'build')
    put('k/01-zwei', ready)
    put('k/02-c', by('01'))
    commit('Anfang')
    git('switch', '-q', '-c', 'stand')
    merge('x', 'k/01 gemergt')
    const { out } = await call(['zaehlen'])
    // Der Merge nennt nur die Nummer: Welches Ticket er bringt, weiß niemand, und wer auf 01 wartet, wartet weiter.
    expect(out).toContain('<bereich>/<nummer>-<titel>): k/01-zwei (ein Merge nennt nur k/01)')
    const [one, two] = read().strands
    expect(one.milestones).toMatchObject([{ total: 3, built: 1 }])
    expect(two.milestones).toMatchObject([{ built: 1 }, { built: 0 }, { built: 0 }])
    expect(one.metrics).toMatchObject({ ready: 1, criteria: { done: 3, total: 6 } })
    merge('y', 'k/01-zwei gemergt')
    expect((await call(['zaehlen'])).out).toContain('  jetzt baubar: k/02\n')
    expect(read().strands[0].milestones).toMatchObject([{ total: 3, built: 2 }])
  }, 30_000)

  it('melden ein Paket, das bei doppelter Nummer nur diese nennt', async () => {
    const [eins, zwei, drei] = ['k/01-eins', 'k/01-zwei', 'k/02-c']
    const packages = [
      { id: 'p', tickets: [{ id: 'k/01', merges: ['abc1234'] }, 'k/02'] },
      { id: 'q', started: true, tickets: ['k/1'] }
    ]
    const { call, put, commit, git } = strandRepository({ ...plan(strand([eins!, zwei!, drei!])), packages })
    for (const name of [eins, zwei, drei]) put(name!, ready)
    commit('Anfang')
    git('branch', 'stand')
    expect((await call(['zaehlen'])).out.split('\n').at(-1)).toBe(
      '  Nummer mehrfach vergeben, nenne den Dateinamen (<bereich>/<nummer>-<titel>): k/01-eins (ein Paket nennt nur k/01), k/01-zwei (ein Paket nennt nur k/01)'
    )
  }, 30_000)

  it('zählen einen Merge mit vollem Namen, auch wenn die Laufdatei nur eines der Tickets oder nur die Nummer nennt', async () => {
    const { call, read, put, commit, merge, git } = strandRepository(plan(strand(['k/01-eins', 'k/02', 'k/03'])))
    for (const name of ['k/01-eins', 'k/01-zwei', 'k/02-c', 'k/03-d']) put(name, ready)
    commit('Anfang')
    git('switch', '-q', '-c', 'stand')
    merge('x', 'k/01-zwei gemergt')
    await call(['zaehlen'])
    expect(read().strands[0]).toMatchObject({ total: 3, built: 0 })
    merge('y', 'k/01-eins gemergt')
    merge('z', 'k/02-c, Befunde, gemergt')
    await call(['zaehlen'])
    expect(read().strands[0]).toMatchObject({ total: 3, built: 2 })
  }, 30_000)

  it('halten ein Ticket ohne eindeutige Datei nicht für gebaut, nur weil irgendein Merge kein Ticket nennt', async () => {
    const { call, read, put, commit, merge, git } = strandRepository(plan(strand(['k/01', 'k/09', 'k/02-c', 'k/02-d'])))
    for (const name of ['k/01-eins', 'k/01-zwei', 'k/02-c', 'k/02-d']) put(name, ready)
    commit('Anfang')
    git('switch', '-q', '-c', 'stand')
    merge('x', 'main (#333) gemergt')
    const { out } = await call(['zaehlen'])
    expect(read().strands[0]).toMatchObject({ total: 4, built: 0 })
    expect(out).not.toContain('ein Merge nennt nur')
  }, 30_000)

  it('nennen ein Ticket aus einem begonnenen Paket nicht baubar, sondern im Bau', async () => {
    const departments = [
      { id: 'bau', updated: '2026-01-05T11:30:00Z', packages: [{ id: 'p', started: true }] },
      { id: 'merge', updated: '2026-01-05T11:30:00Z', packages: [{ id: 'p', tickets: [{ id: 'k/1' }] }] }
    ]
    const packages = [{ id: 'spaeter', tickets: ['k/02'] }]
    const { call, read, put, commit, git } = strandRepository({
      ...plan(strand(['k/01', 'k/02'])),
      departments,
      packages
    })
    put('k/01-a', ready)
    put('k/02-b', ready)
    commit('Anfang')
    git('branch', 'stand')
    expect((await call(['zaehlen'])).out.split('\n').slice(1)).toEqual([
      '  jetzt baubar: k/02',
      '  schon im Bau, darum nicht mitgezählt: k/01'
    ])
    expect(read().strands[0].metrics.ready).toBe(1)
  }, 30_000)

  it('melden ein Ticket, das in mehreren Meilensteinen oder Strängen steht', async () => {
    const milestones = [
      { title: 'Eins', tickets: ['k/01'] },
      { title: 'Zwei', tickets: ['k/1', 'k/02', 'k/2'] }
    ]
    const { call, put, commit, git } = strandRepository(
      plan(strand(['k/01', 'k/02', 'k/03'], { milestones }), { ...strand(['k/03']), id: undefined })
    )
    put('k/01-a', ready)
    commit('Anfang')
    git('branch', 'stand')
    expect((await call(['zaehlen'])).out.split('\n').at(-1)).toBe(
      'Mehrfach genannt, lass jedes Ticket nur an einer Stelle stehen: k/01 (s/1 und s/2), k/03 (s und 2)'
    )
  }, 30_000)
})

it('zählt in einem flachen Klon nichts, sondern nennt den Befehl, der ihn auffüllt', async () => {
  const { root, git, put, commit, merge } = strandRepository({})
  put('k/01-a', ready)
  commit('Anfang')
  git('switch', '-q', '-c', 'stand')
  merge('x', 'k/01 gemergt')
  commit('danach')
  const strands = [{ title: 'S', tickets: ['k/01'] }]
  const {
    root: clone,
    call,
    text
  } = workshop({
    title: 'K',
    summary: { updated: '2026-01-05T11:30:00Z' },
    stand: 'origin/stand',
    main: 'origin/main',
    strands
  })
  gitIn(clone, 'init', '-q')
  gitIn(clone, 'remote', 'add', 'origin', pathToFileURL(root).href)
  gitIn(clone, 'fetch', '-q', '--depth', '1', 'origin')
  const before = text()
  expect(await call(['zaehlen'])).toMatchObject({ err: expect.stringContaining('git fetch --unshallow'), exitCode: 1 })
  expect(text()).toBe(before)
  for (const args of [['pruefen'], ['bauen', 'seite']]) {
    const { out } = await call(args)
    expect(out).toContain('Was dem Stand aus main fehlt, ist unbekannt: Der Klon ist flach')
    expect(out).not.toContain('neue Commits')
  }
  gitIn(clone, 'fetch', '-q', '--unshallow', 'origin')
  expect((await call(['pruefen'])).out).toBe('Alles lesbar, nichts auffällig.')
  expect((await call(['zaehlen'])).exitCode).toBe(0)
  expect(JSON.parse(text()).strands[0]).toMatchObject({ total: 1, built: 1 })
}, 30_000)
