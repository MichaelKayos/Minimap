import { describe, expect, it } from 'vitest'
import { appMenuCommands } from '@src/shared/app-menu-commands'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { ribbonAreas } from '@src/shared/ribbon-areas'
import { planGo, type GoState } from '@src/renderer/src/frame/go-commands'
import { advance, viewOf } from '@src/renderer/src/frame/main-view'
import { frameOf } from '../../../builders'
import { pageOf, pageResolves, type PageFacts } from '@src/renderer/src/frame/pages'
import { areaOfPage, chooseArea, followedArea } from '@src/renderer/src/frame/ribbon'
import { headingLink } from '@src/renderer/src/frame/sidebar-heading'
import { empty, go, push, viewKey, type View } from '@src/renderer/src/frame/view-history'

const id = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const foreign = '8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22'
const state: GoState = {
  covered: false,
  hasLayout: false,
  multiplePanes: false,
  sessions: [],
  currentId: undefined,
  canOpen: () => true
}
const shown = (view: View) => ({ kind: view.kind, page: pageOf(view), workflowView: undefined, fullscreen: false })

describe('Navigation zu Arbeitsständen (M15, Ticket 53)', () => {
  it('Ribbon, Gehe zu und Suche nennen denselben Bereich mit Übersicht, auf Deutsch und Englisch', () => {
    const area = ribbonAreas.find((entry) => entry.id === 'workContexts')
    expect(area).toEqual({ id: 'workContexts', overview: true, command: 'go-workContexts' })
    expect(appMenuCommands['go-workContexts'].menu).toBe('go')
    expect(appMenuCommands['go-workContexts'].title(de)).toBe('Arbeitsstände')
    expect(appMenuCommands['go-workContexts'].title(en)).toBe('Work Contexts')
    expect(de.sidebar.ribbon.areas.workContexts).toBe('Arbeitsstände')
    expect(en.sidebar.ribbon.areas.workContexts).toBe('Work Contexts')
    expect(planGo('workContexts', state)).toEqual({ do: 'area', area: 'workContexts', overview: true, focus: true })
    expect(chooseArea('workContexts', 'workspace')).toEqual({ do: 'show', area: 'workContexts', overview: true })
  })

  it('die Übersicht und ein Stand im Editor sind Ansichten des Hauptbereichs und gehören zum Bereich', () => {
    const overview = viewOf(advance(frameOf([{ kind: 'loose', view: { kind: 'grid' } }]), { type: 'workContext' }))
    expect(overview).toEqual({ kind: 'workContext' })
    const editor = viewOf(advance(frameOf([{ kind: 'loose', view: overview }]), { type: 'workContext', id }))
    expect(editor).toEqual({ kind: 'workContext', id })
    expect(viewKey(editor)).not.toBe(viewKey(overview))
    expect(pageOf(editor)).toBe('workContext')
    expect(areaOfPage(shown(editor))).toBe('workContexts')
    // Zurück oder Vor aus einem Bereich mit Seite zu einem Stand: Der gewählte Bereich folgt.
    expect(followedArea('features', areaOfPage(shown(editor)))).toBe('workContexts')
  })

  it('die Kopfzeile führt zur Übersicht; mit offenem Stand ist ihr Name der Weg zurück', () => {
    expect(headingLink('workContexts', { kind: 'workContext', sessionOpen: false })).toEqual({
      current: true,
      back: false
    })
    expect(headingLink('workContexts', { kind: 'workContext', id, sessionOpen: false })).toEqual({
      current: false,
      back: true
    })
    expect(headingLink('workContexts', { kind: 'grid', sessionOpen: false })).toEqual({ current: false, back: false })
  })

  it('D50: Zurück und Vor überspringen einen Stand, den es im Projekt dieses Fensters nicht gibt', () => {
    const facts: PageFacts = {
      featureExists: () => true,
      epicExists: () => true,
      ticketExists: () => true,
      sessionExists: () => true,
      workContextExists: (candidate) => candidate === id
    }
    expect(pageResolves({ kind: 'workContext', id }, facts)).toBe(true)
    expect(pageResolves({ kind: 'workContext', id: foreign }, facts)).toBe(false)
    expect(pageResolves({ kind: 'workContext' }, facts)).toBe(true)
    // Ohne Auskunft (Liste noch nicht geladen) gilt der Stand.
    expect(
      pageResolves(
        { kind: 'workContext', id: foreign },
        {
          featureExists: facts.featureExists,
          epicExists: facts.epicExists,
          ticketExists: facts.ticketExists,
          sessionExists: facts.sessionExists
        }
      )
    ).toBe(true)

    let history = push(empty, { kind: 'workContext', id })
    history = push(history, { kind: 'workContext', id: foreign })
    history = push(history, { kind: 'grid' })
    const resolves = (view: View) => pageResolves(view, facts)
    const back = go(history, -1, resolves)
    expect(back?.view).toEqual({ kind: 'workContext', id })
    expect(go(back!.history, 1, resolves)?.view).toEqual({ kind: 'grid' })
  })
})
