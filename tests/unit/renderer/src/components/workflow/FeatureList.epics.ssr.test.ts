import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import type { Session } from '@src/shared/session'
import type { Feature, Ticket, WorkflowEpic } from '@src/shared/workflow/model'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorkflowNavigationStore } from '@src/renderer/src/stores/workflow-navigation'
import FeatureList from '@src/renderer/src/components/workflow/FeatureList.vue'
import { feature, ticket, session as buildSession } from '@tests/unit/builders'
import { gameAttention, gameEpics, gameFeatures, gameTickets } from '@tests/unit/game-repo.testutil'
import { renderHtml } from '../render.testutil'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}

const session = (id: string, status: Session['status']): Session =>
  buildSession({ id, cwd: '', status, location: 'app' })

/** Je Feature mit Sessions ein Ticket je Session, damit „braucht dich“ und „läuft“ gezählt werden. */
function withSessions(): { tickets: Ticket[]; sessions: Session[] } {
  const tickets = [...gameTickets]
  const sessions: Session[] = []
  for (const [id, counts] of Object.entries(gameAttention)) {
    const add = (count: number, status: Session['status'], word: string): void => {
      for (let index = 1; index <= count; index++) {
        const sessionId = `${id}-${word}-${index}`
        sessions.push(session(sessionId, status))
        tickets.push(
          ticket({
            path: `.scratch/${id}/issues/9${index}-${word}.md`,
            feature: id,
            number: `9${index}`,
            sessions: [sessionId]
          })
        )
      }
    }
    add(counts.needsYou, 'needs-you', 'n')
    add(counts.running, 'running', 'r')
  }
  return { tickets, sessions }
}

interface Setup {
  features?: Feature[]
  epics?: WorkflowEpic[]
  tickets?: Ticket[]
  sessions?: Session[]
  query?: string
  showSunset?: boolean
  epicId?: string
  config?: boolean
}

function render(setup: Setup = {}): Promise<string> {
  const pinia = createPinia()
  setActivePinia(pinia)
  const workflow = useWorkflowStateStore()
  workflow.snapshot = {
    root: '.scratch',
    features: setup.features ?? gameFeatures,
    tickets: setup.tickets ?? [],
    unreadable: []
  }
  if (setup.config !== false)
    workflow.config = { ...defaultConfig(titles, 'P', 'F', 'B'), epics: setup.epics ?? gameEpics }
  if (setup.epicId) useWorkflowNavigationStore().showEpic(setup.epicId)
  else useWorkflowNavigationStore().showFeatures()
  useWorkflowNavigationStore().featureQuery = setup.query ?? ''
  useWorkflowNavigationStore().showSunset = setup.showSunset ?? false
  useSessionsStore().sessions = setup.sessions ?? []
  // Ein Tag je Zeile macht der Helfer; hier zusammengezogen, damit Muster über Tags hinweg lesbar bleiben.
  return renderHtml(FeatureList, {}, (app) => app.use(pinia)).then((html) => html.replace(/\n/g, ''))
}

/** Die Titel der Karten und Zeilen in der Reihenfolge, in der sie im Dokument stehen. */
function order(html: string): string[] {
  const found: [number, string][] = []
  for (const match of html.matchAll(/class="epic-title"><strong[^>]*>([^<]+)<\/strong>/g))
    found.push([match.index, `epic:${match[1]}`])
  for (const match of html.matchAll(/<span class="name"><strong>([^<]+)<\/strong>/g))
    found.push([match.index, `feature:${match[1]}`])
  return found.sort((a, b) => a[0] - b[0]).map(([, name]) => name)
}

describe('FeatureList mit Epics: Übersicht', () => {
  it('stellt die Epic-Karten in der Reihenfolge von epics, dann das nicht eingetragene, darunter die losen Features nach Dringlichkeit', async () => {
    const { tickets, sessions } = withSessions()
    const html = await render({ tickets, sessions })
    expect(order(html)).toEqual([
      'epic:Farm und Wirtschaft',
      'epic:Welt',
      'epic:Figuren',
      'epic:Steuerung',
      'epic:Darstellung',
      'epic:Werkzeuge',
      'epic:Später',
      'epic:aussenwelt',
      'feature:Ideen',
      'feature:Notizen'
    ])
    // Zwei Abschnitte mit Überschrift, ohne erklärenden Satz darunter (workflow-board/62).
    expect(html).toMatch(
      /id="section-epics"[^>]*><button[^>]*aria-expanded="true"[^>]*>.*?<span>Epics<\/span><span class="count">8<\/span>/
    )
    expect(html).toMatch(
      /id="section-loose"[^>]*><button[^>]*aria-expanded="true"[^>]*>.*?<span>Weitere Features<\/span><span class="count">2<\/span>/
    )
    expect(html).not.toContain('section-note')
    expect(html).not.toContain('Ohne Epic')
  })

  it('zeigt auf der Karte Symbol, „Epic · n Features“, Beschreibung, Stand und, nur wenn etwas los ist, die Zeile mit Namen', async () => {
    const { tickets, sessions } = withSessions()
    const html = await render({ tickets, sessions })
    const part = (title: string): string =>
      html.split('<li>').find((one) => one.includes(`>${title}</strong>`) && one.includes('epic-card')) ?? ''
    const welt = part('Welt')
    expect(welt).toContain('class="epic-glyph"')
    expect(welt).toContain('Epic · 5 Features')
    expect(welt).toContain('Karte, Dorf und Wege.')
    expect(welt).toContain('braucht dich:')
    expect(welt).toContain('<span class="names">Wege</span>')
    // Höchstens zwei Namen je Gruppe, dann „+n“.
    expect(welt).toContain('läuft:')
    expect(welt).toContain('<span class="names">Dorf, Karte</span>')
    expect(welt).toContain('<span class="more">+1</span>')
    expect(welt).toContain('class="bar"')
    expect(welt).toContain('offen')
    expect(welt).toContain('geschlossen')
    expect(welt).toContain('class="epic-card needs-you"')
    // Chips stehen nicht auf der Karte in der Übersicht, nur die Zeile.
    expect(welt).not.toContain('braucht dich</span>')

    const farm = part('Farm und Wirtschaft')
    expect(farm).toContain('Epic · 4 Features')
    expect(farm).not.toContain('epic-attention')
    expect(farm).not.toContain('needs-you')
  })

  it('zeigt das leere Epic mit „Noch keine Features“ ohne Zähler und das nicht eingetragene mit Hinweis in Worten', async () => {
    const html = await render({ tickets: gameTickets })
    const part = (title: string): string =>
      html.split('<li>').find((one) => one.includes(`>${title}</strong>`) && one.includes('epic-card')) ?? ''
    const empty = part('Später')
    expect(empty).toContain('Noch keine Features')
    expect(empty).not.toContain('class="bar"')
    expect(empty).not.toContain('offen')
    expect(empty).toContain('<span class="kind">Epic</span>')
    const unknown = html.split('<li>').find((one) => one.includes('>aussenwelt</strong>')) ?? ''
    expect(unknown).toMatch(/class="(?=[^"]*\bunknown\b)[^"]*epic-glyph"/)
    expect(unknown).toContain('Epic · 1 Feature · ohne Eintrag')
    expect(unknown).toContain('Titel und Beschreibung fehlen in workflow.json.')
  })

  it('zeigt „Alle Features eingestellt“, solange „Eingestellte zeigen“ aus ist, und zählt sie mit dem Haken wieder mit', async () => {
    const features = gameFeatures.map((one) => (one.epic === 'werkzeuge' ? { ...one, sunset: true } : one))
    const hidden = await render({ features, tickets: gameTickets })
    const part = (html: string): string => html.split('<li>').find((one) => one.includes('>Werkzeuge</strong>')) ?? ''
    expect(part(hidden)).toContain('Alle Features eingestellt')
    expect(part(hidden)).not.toContain('class="bar"')
    expect(hidden).toContain('Eingestellte zeigen (2)')
    const shown = await render({ features, tickets: gameTickets, showSunset: true })
    expect(part(shown)).not.toContain('Alle Features eingestellt')
    expect(part(shown)).toContain('Epic · 2 Features')
    expect(part(shown)).toContain('class="bar"')
  })

  it('nennt im Kopf die Zeile „brauchen dich“ nach Dringlichkeit mit dem Epic in Klammern, ohne Sprungziele', async () => {
    const { tickets, sessions } = withSessions()
    const html = await render({ tickets, sessions })
    const line = html.match(/<p class="needs-line">(.*?)<\/p>/)?.[1] ?? ''
    expect(line).toContain('5 Features brauchen dich:')
    expect(line).toContain('class="chip status-needs-you"')
    expect(line.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ')).toContain(
      'Wege (Welt), Gamepad (Steuerung), Zuschauer (Steuerung), Kamera (Darstellung), Ideen'
    )
    expect(line).not.toContain('Ideen (')
    expect(line).not.toContain('<button')
    expect(line).not.toContain('<a ')
    // Die Karten bleiben in fester Folge: „Farm“ steht vor „Welt“, obwohl dort mehr los ist.
    expect(html.indexOf('>Farm und Wirtschaft</strong>')).toBeLessThan(html.indexOf('>Welt</strong>'))
    expect(html).toContain('<span>8 Epics</span>')
  })

  it('lässt die Zeile ohne „braucht dich“ und bei der Suche weg', async () => {
    expect(await render({ tickets: gameTickets })).not.toContain('needs-line')
    const { tickets, sessions } = withSessions()
    expect(await render({ tickets, sessions, query: 'gamepad' })).not.toContain('needs-line')
  })

  it('zeigt ohne Epics die Prüfliste und darunter die Features ohne Gruppierung', async () => {
    const features = [feature({ id: 'a', title: 'A' }), feature({ id: 'b', title: 'B' })]
    const html = await render({ features, epics: [] })
    expect(html.match(/class="section-head"/g)).toHaveLength(1)
    expect(html).toContain('id="section-review"')
    expect(html).not.toContain('id="section-loose"')
    expect(html).not.toContain('epic-card')
    expect(html).not.toContain('needs-line')
    expect(html).toContain('id="feature-list"')
    expect(html).toContain('placeholder="Features suchen"')
    expect(html).toContain('Feature Backlog</h1>')
    expect(order(html)).toEqual(['feature:A', 'feature:B'])
  })

  it('zeigt vor dem Lesen der Konfiguration alle Features flach statt Epics ohne Eintrag', async () => {
    const html = await render({ config: false })
    expect(html).not.toContain('epic-card')
    expect(html).toContain('<strong>Acker</strong>')
  })
})

describe('FeatureList mit Epics: Suche', () => {
  it('wird flach: passende Epic-Karten mit Chips, dann alle passenden Features, in Epics mit „in <Epic>“', async () => {
    const { tickets, sessions } = withSessions()
    const html = await render({ tickets, sessions, query: 'steuerung' })
    // „Steuerung“ passt als Epic; „Gamepad“, „Zuschauer“ und „Tastatur“ über den Titel ihres Epics.
    expect(order(html)).toEqual(['epic:Steuerung', 'feature:Gamepad', 'feature:Zuschauer', 'feature:Tastatur'])
    expect(html).not.toContain('section-head')
    expect(html).toContain('3 brauchen dich')
    expect(html).not.toContain('epic-attention')
    expect(html).toContain('<span class="in-epic">in <b>Steuerung</b></span>')
    expect(html).toContain('4 Treffer: 1 Epic, 3 Features')
    expect(html).toContain('placeholder="Features und Epics suchen"')
  })

  it('findet ein Feature ohne Epic ohne die Zeile „in“ und sagt bei keinem Treffer, was nicht passt', async () => {
    const some = await render({ tickets: gameTickets, query: 'ideen' })
    expect(order(some)).toEqual(['feature:Ideen'])
    expect(some).not.toContain('in-epic')
    const none = await render({ tickets: gameTickets, query: 'gibtesnicht' })
    expect(none).toContain('Kein Epic und kein Feature passt zu „gibtesnicht“.')
  })
})

describe('FeatureList mit Epics: geöffnetes Epic', () => {
  it('zeigt den Kopf wie im Board: Titel, „Epic · id · n Features“, Beschreibung, Stand, ohne Weg zurück (app-rahmen/66)', async () => {
    const { tickets, sessions } = withSessions()
    const epics = gameEpics.map((one) => (one.id === 'welt' ? { ...one, features: ['karte', 'wetter'] } : one))
    const html = await render({ tickets, sessions, epics, epicId: 'welt' })
    expect(html).toContain('class="page features epic-page"')
    expect(html).not.toContain('back-link')
    expect(html).toMatch(/<h1 id="features-title" tabindex="-1"[^>]*>Welt<\/h1>/)
    expect(html).toMatch(
      /<span>Epic<\/span><span aria-hidden="true">·<\/span><code>welt<\/code><span aria-hidden="true">·<\/span><span>5 Features<\/span>/
    )
    expect(html).toContain('<p class="page-description">Karte, Dorf und Wege.</p>')
    expect(html).toContain('class="epic-summary"')
    expect(html).toContain('braucht dich')
    expect(html).toContain('class="bar"')
    expect(html).toContain('placeholder="Features in diesem Epic suchen"')
    // Nur seine Features, nach der Priorität (workflow-board/60): gelistete, dann alphabetisch; „Wege“ braucht dich
    // und springt nicht nach oben. Keine Karten, keine Abschnitte.
    expect(order(html)).toEqual(['feature:Karte', 'feature:Wetter', 'feature:Dorf', 'feature:Hoehlen', 'feature:Wege'])
    expect(html).not.toContain('epic-card')
    expect(html).not.toContain('needs-line')
  })

  it('filtert bei der Suche nur seine Features', async () => {
    const html = await render({ tickets: gameTickets, epicId: 'welt', query: 'dorf' })
    expect(order(html)).toEqual(['feature:Dorf'])
    expect(html).toContain('1 Treffer in diesem Epic')
    const none = await render({ tickets: gameTickets, epicId: 'welt', query: 'gamepad' })
    expect(none).toContain('Kein Feature in diesem Epic passt zu „gamepad“.')
  })

  it('sagt beim leeren Epic „Noch keine Features“ und beim ganz eingestellten „Alle Features eingestellt“', async () => {
    const empty = await render({ tickets: gameTickets, epicId: 'spaeter' })
    expect(empty).toContain('Noch keine Features in diesem Epic.')
    expect(empty).not.toContain('epic-summary')
    expect(empty).not.toContain('class="search"')
    const features = gameFeatures.map((one) => (one.epic === 'werkzeuge' ? { ...one, sunset: true } : one))
    const sunset = await render({ features, tickets: gameTickets, epicId: 'werkzeuge' })
    expect(sunset).toContain('Alle Features dieses Epics sind eingestellt.')
    expect(sunset).toContain('Eingestellte zeigen (2)')
    const shown = await render({ features, tickets: gameTickets, epicId: 'werkzeuge', showSunset: true })
    expect(order(shown)).toEqual(['feature:Debug', 'feature:Editor'])
  })

  it('zeigt ein Epic ohne Eintrag unter seiner ID mit Hinweis', async () => {
    const html = await render({ tickets: gameTickets, epicId: 'aussenwelt' })
    expect(html).toContain('class="epic-id page-title">aussenwelt</h1>')
    expect(html).toContain('Dieses Epic steht in epic: von 1 Feature, aber nicht in workflow.json.')
  })

  it('springt still nach oben, wenn es das Epic nicht mehr gibt', async () => {
    const html = await render({ tickets: gameTickets, epicId: 'gelöscht' })
    expect(html).not.toContain('epic-page')
    expect(html).toContain('class="section-head"')
  })
})
