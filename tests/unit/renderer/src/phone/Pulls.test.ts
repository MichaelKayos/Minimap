// Pull Requests auf dem Handy gegen einen nachgestellten Rechner (remote-control/12).
import { enableAutoUnmount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RemotePullView } from '@src/shared/remote/pulls'
import { fakeComputer } from './fake-computer'
import { click, narrow, open, pairedPage, settle } from './phone-page'

let computer: ReturnType<typeof fakeComputer>
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  computer = fakeComputer()
  computer.state.pulls = true
  vi.stubGlobal('fetch', computer.fetch)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  localStorage.clear()
})

const local: RemotePullView['view'] = {
  description: 'Listen **exportieren**.\n\n[Klick](https://boese.example) <img src=x onerror=alert(1)>',
  author: 'kim',
  assignees: ['kim'],
  branch: 'csv',
  base: 'main',
  tickets: { items: [{ name: 'export/04 CSV schreiben', state: 'Prüfen' }, { name: 'export/05-weg' }], total: 2 }
}
const github: Partial<RemotePullView['view']> = {
  commits: { count: 3, more: false },
  files: {
    items: [
      { path: 'src/export.ts', added: 1, removed: 1, patch: '@@ -1 +1 @@\n-alt\n+neu\n' },
      { path: 'bild.png', added: 0, removed: 0, patch: '', gap: 'none' },
      { path: 'gross.ts', added: 900, removed: 0, patch: '@@ -0,0 +1 @@\n+viel\n', gap: 'cut' },
      { path: 'umbenannt.ts', added: 0, removed: 0, patch: '' }
    ],
    total: 9,
    added: 901,
    removed: 1
  },
  checks: [
    { name: 'Unit-Tests', state: 'passed', ms: 150_000 },
    { name: 'Lint', state: 'failed', ms: 45_000 }
  ],
  comments: {
    items: [{ author: 'alex', body: '<b>Bitte</b> **prüfen**', agoMs: 120_000, place: 'src/export.ts:1', cut: true }],
    total: 101
  }
}
function csv(view: Partial<RemotePullView['view']> = github) {
  const row = computer.addPull({ id: 'a', number: 12, title: 'CSV-Export', ci: 'pending' })
  computer.pullViews.set('a', { row, view: { ...local, ...view } })
}
async function openPull() {
  const page = await pairedPage()
  await click(page, 'Pull Requests')
  await open(page)
  return page
}
const titles = (page: Awaited<ReturnType<typeof pairedPage>>) => page.findAll('.row-title').map((row) => row.text())

describe('Liste', () => {
  it('fehlt ohne die Erweiterung und verschwindet, wenn sie am Rechner ausgeht', async () => {
    csv()
    const page = await openPull()
    expect(page.get('h1').text()).toBe('Pull Requests')
    computer.state.pulls = false
    computer.drop()
    await settle(5_000)
    expect(page.get('nav').text()).not.toContain('Pull Requests')
    expect(page.text()).not.toContain('CSV-Export')
    expect(page.get('h1').text()).toBe('Sessions')
  })

  it('zeigt Zustände als Wort, das Alter des Abgleichs und lädt keine Einzelheiten', async () => {
    csv()
    computer.addPull({ id: 'b', title: 'Neu', project: 'shop', blocked: true, blockers: ['#9'], quietMs: 60_000 })
    computer.pulls.projects[1] = { name: 'shop' }
    const page = await pairedPage()
    expect(computer.reads).not.toContain('/pulls')
    await click(page, 'Pull Requests')
    expect(titles(page)).toEqual(['Neu', 'CSV-Export'])
    const [first, second] = page.findAll('.row-meta').map((row) => row.text())
    expect(first).toMatch(/shop.*Blockiert durch #9.*vor 1 Min/)
    expect(second).toMatch(/#12 minimap.*Draft.*CI läuft/)
    expect(page.get('.synced').text()).toMatch(/minimap.*vor 5 Min.*shop.*Noch nicht abgeglichen/)
    expect(computer.reads.filter((path) => path.startsWith('/pull/'))).toEqual([])
  })

  it('schreibt die Nummer wie die Plattform', async () => {
    const row = computer.addPull({ id: 'b', number: 12, platform: 'azure-devops', title: 'Azure' })
    computer.pullViews.set('b', { row, view: local })
    const page = await pairedPage()
    await click(page, 'Pull Requests')
    expect(page.get('.row-meta').text()).toMatch(/!12 minimap/)
    await open(page)
    expect(page.get('.state').text()).toMatch(/^!12/)
  })

  it('filtert und behält die Wahl auf dem Weg in einen Pull Request und zurück', async () => {
    csv()
    const row = computer.addPull({ id: 'b', title: 'Meiner', mine: true })
    computer.pullViews.set('b', { row, view: local })
    const page = await pairedPage()
    await click(page, 'Pull Requests')
    await click(page, 'Meine')
    expect(titles(page)).toEqual(['Meiner'])
    await open(page)
    await page.get('.back').trigger('click')
    await settle()
    expect(titles(page)).toEqual(['Meiner'])
    await click(page, 'Blockiert')
    expect(titles(page)).toEqual([])
  })

  it('zeigt nach dem Laden der Einzelheiten deren CI, bis der Rechner wieder abgleicht', async () => {
    csv()
    const page = await openPull()
    const lists = () => computer.reads.filter((path) => path === '/pulls').length
    const before = lists()
    await page.get('.back').trigger('click')
    expect(page.get('.row-meta').text()).toContain('CI rot')
    expect(lists()).toBe(before)
    // Der Rechner nennt weiter seinen älteren Stand.
    await settle(61_000)
    expect(lists()).toBeGreaterThan(before)
    expect(page.get('.row-meta').text()).toContain('CI rot')
    computer.pulls.projects[0] = { name: 'minimap', syncedMs: 0 }
    await settle(61_000)
    expect(page.get('.row-meta').text()).toContain('CI läuft')
    expect(computer.reads.filter((path) => path === '/pull/a')).toHaveLength(1)
  })

  it('sagt, wenn nichts da ist oder sich nichts lesen ließ, und versucht es erneut', async () => {
    computer.pulls.projects.push({ name: 'minimap', problem: 'busy' })
    const page = await pairedPage()
    await click(page, 'Pull Requests')
    expect(page.text()).toContain('Eine andere Aktion läuft')
    expect(page.text()).toContain('Keine Pull Requests in den offenen Projekten')
  })

  it('sieht nach einer Minute selbst nach, aber nur solange der Reiter offen ist', async () => {
    const page = await pairedPage()
    const reads = () => computer.reads.filter((path) => path === '/pulls').length
    await click(page, 'Pull Requests')
    await settle(61_000)
    expect(reads()).toBe(2)
    await click(page, 'Sessions')
    await settle(180_000)
    expect(reads()).toBe(2)
  })
})

describe('Pull Request', () => {
  it('zeigt Beschreibung ohne wirksame Verweise, Tickets mit Stand und Details', async () => {
    csv()
    const page = await openPull()
    const text = page.get('[role="tabpanel"]').text()
    expect(text).toContain('Listen exportieren.')
    expect(text).toMatch(/export\/04 CSV schreiben\s*Prüfen.*export\/05-weg\s*Nicht lesbar/)
    expect(text).toMatch(/csv → main.*3 Commits, 9 Dateien/)
    expect(page.find('[role="tabpanel"] a[href]').exists()).toBe(false)
    expect(page.find('[role="tabpanel"] img').exists()).toBe(false)
    // Frisch gelesene Prüfungen gehen dem Stand der Liste vor.
    expect(page.get('.state').text()).toContain('CI rot')
  })

  it('zeigt Dateien mit Diff und nennt fehlende und gekürzte', async () => {
    csv()
    const page = await openPull()
    await click(page, 'Änderungen')
    const files = page.findAll('.file').map((file) => file.text())
    expect(files[0]).toContain('neu')
    expect(files[1]).toContain('Ohne Diff')
    expect(files.map((file) => /[+−]\d/.test(file))).toEqual([true, false, true, false])
    expect(files[2]).toContain('Diff gekürzt')
    expect(files[2]).not.toContain('viel')
    expect(files[3]).toContain('Ohne geänderte Zeilen')
    await page.findAll('.file button')[1]!.trigger('click')
    expect(page.findAll('.file')[2]!.text()).toContain('viel')
    expect(page.text()).toContain('Die ersten 4 von 9')
  })

  it('zeigt Prüfungen mit Dauer und die Diskussion als reinen Text', async () => {
    csv()
    const page = await openPull()
    await click(page, 'Prüfungen')
    expect(page.findAll('.rows li').at(-2)!.text()).toMatch(/Unit-Tests\s*Bestanden · 2 min 30 s/)
    await click(page, 'Diskussion')
    const panel = page.get('[role="tabpanel"]')
    expect(panel.get('.body').text()).toBe('<b>Bitte</b> **prüfen**')
    expect(panel.text()).toMatch(/Die jüngsten 1 von 101.*alex.*vor 2 Min.*src\/export\.ts:1.*Gekürzt/s)
  })

  it.each([
    ['offline', 'Plattform nicht erreichbar'],
    ['signed-out', 'Nicht angemeldet'],
    ['unavailable', 'Nicht verfügbar'],
    ['stale', 'Stand veraltet']
  ] as const)('nennt bei „%s“ den Grund, zeigt Lokales und versucht es erneut', async (problem, word) => {
    csv({ problem })
    const page = await openPull()
    expect(page.get('.problem').text()).toContain(word)
    expect(page.get('[role="tabpanel"]').text()).toContain('export/04 CSV schreiben')
    await click(page, 'Prüfungen')
    expect(page.get('[role="tabpanel"]').text()).toBe('Kein Stand der Plattform')
    csv()
    await click(page, 'Erneut versuchen')
    expect(page.find('.problem').exists()).toBe(false)
    expect(page.get('[role="tabpanel"]').text()).toContain('Unit-Tests')
  })

  it('wartet, solange der Rechner liest, und fragt nach dem Verlassen nicht weiter', async () => {
    csv()
    computer.pullViews.set('a', 'pending')
    const page = await openPull()
    expect(page.get('[role="tabpanel"]').text()).toBe('Lädt …')
    const reads = () => computer.reads.filter((path) => path === '/pull/a').length
    await settle(3_000)
    expect(reads()).toBeGreaterThan(1)
    await page.get('.back').trigger('click')
    await settle()
    const before = reads()
    await settle(20_000)
    expect(reads()).toBe(before)
    expect(page.text()).not.toContain('Verbindung unterbrochen')
  })

  it('kehrt zur Liste zurück, wenn es ihn nicht mehr gibt', async () => {
    computer.addPull({ id: 'a', title: 'Weg' })
    const page = await openPull()
    expect(page.find('.pull-tabs').exists()).toBe(false)
    expect(page.text()).toContain('Dieser Pull Request ist nicht mehr verfügbar.')
  })

  it('lädt nach einem Verbindungsabriss auf schmalem Schirm von selbst weiter', async () => {
    narrow()
    csv()
    const page = await pairedPage()
    await click(page, 'Pull Requests')
    computer.state.online = false
    await open(page)
    expect(page.find('.offline').exists()).toBe(true)
    computer.state.online = true
    await settle(15_000)
    expect(page.find('.offline').exists()).toBe(false)
    expect(page.get('.view').text()).toContain('exportieren')
  })

  it('schickt dem Rechner beim Lesen nichts', async () => {
    csv()
    const page = await openPull()
    for (const tab of ['Änderungen', 'Prüfungen', 'Diskussion', 'Übersicht']) await click(page, tab)
    expect(computer.sent).toEqual([])
  })
})

describe('Navigation über alle Bereiche', () => {
  const foreign = { provider: 'claude', place: 'external', kind: 'terminal' } as const
  function shared() {
    computer.state.start = true
    computer.projects.push({ id: 'p', name: 'minimap' })
    computer.offers.set('p', { worktree: true, providers: [] })
    computer.add({ id: 's', title: 'Suchindex', ...foreign }, { continueIn: 'p' })
    csv()
  }
  const back = async (page: Awaited<ReturnType<typeof pairedPage>>) => {
    await page.get('.view .back').trigger('click')
    await settle()
  }

  it('führt aus Fortsetzen über die Session zur Liste und aus dem Pull Request zu seiner', async () => {
    shared()
    const page = await pairedPage()
    await open(page)
    await click(page, 'In neuem Chat fortsetzen')
    expect(page.find('form.view textarea').exists()).toBe(true)
    await back(page)
    expect(page.find('form.view textarea').exists()).toBe(false)
    expect(page.get('.view h1').text()).toBe('Suchindex')
    await back(page)
    expect(page.find('.view').exists()).toBe(false)
    await click(page, 'Pull Requests')
    await open(page)
    expect(page.get('.view h1').text()).toBe('CSV-Export')
    await back(page)
    expect(page.find('.view').exists()).toBe(false)
    expect(page.get('.master h1').text()).toBe('Pull Requests')
    await click(page, 'Gerät')
    expect(page.get('.master h1').text()).toBe('Gerät')
    await click(page, 'Sessions')
    expect(titles(page)).toEqual(['Suchindex'])
  })

  it('behält den Auftrag des Formulars auf dem Weg über einen Pull Request', async () => {
    shared()
    const page = await pairedPage()
    await click(page, 'Neue Session')
    await page.get('textarea').setValue('Bau den Export')
    await back(page)
    await click(page, 'Pull Requests')
    await open(page)
    await back(page)
    await click(page, 'Sessions')
    await click(page, 'Neue Session')
    expect(page.get('textarea').element.value).toBe('Bau den Export')
  })

  it('nennt über der Liste der Pull Requests, warum ein Start scheiterte, und springt nicht weg', async () => {
    shared()
    computer.offers.set('p', {
      worktree: true,
      providers: [
        {
          id: 'claude',
          state: 'ready',
          models: [{ id: 'opus', efforts: ['high'], defaultEffort: 'high' }],
          profiles: ['read-only']
        }
      ]
    })
    computer.starts.push({ reason: 'setup' })
    // Der Start dauert, bis das Formular zu ist.
    vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
      if (path === '/start') await new Promise((resolve) => setTimeout(resolve, 1_000))
      return computer.fetch(path, init)
    })
    const page = await pairedPage()
    await click(page, 'Neue Session')
    await page.get('textarea').setValue('Bau den Export')
    await page.get('form.view').trigger('submit')
    await settle()
    await back(page)
    await click(page, 'Pull Requests')
    expect(page.find('.master .notice').exists()).toBe(false)
    await settle(2_000)
    expect(page.get('.master h1').text()).toBe('Pull Requests')
    expect(page.find('.master .notice').exists()).toBe(true)
  })

  it('wechselt den Abschnitt mit den Pfeiltasten reihum, nur der gewählte steht in der Tab-Reihenfolge', async () => {
    csv()
    const page = await openPull()
    const list = page.get('[role="tablist"]')
    const stops = () => list.findAll('[tabindex="0"]').map((tab) => tab.text())
    expect(list.attributes('aria-label')).toBe('Pull Request')
    expect(stops()).toEqual(['Übersicht'])
    await list.trigger('keydown', { key: 'ArrowRight' })
    expect(stops()).toEqual(['Änderungen'])
    expect(document.activeElement?.textContent.trim()).toBe('Änderungen')
    expect(page.get('[role="tabpanel"]').attributes('aria-label')).toBe('Änderungen')
    await list.trigger('keydown', { key: 'ArrowLeft' })
    await list.trigger('keydown', { key: 'ArrowLeft' })
    expect(stops()).toEqual(['Diskussion'])
  })
})
