/** Die Antwort des mitgelieferten Agenten ohne Modell: was der Nutzer sieht und das Angebot (REL-6, E253). */
import { describe, expect, it } from 'vitest'
import type { ViewSubject } from '@src/shared/agent-api/view'
import { viewText } from '@src/shared/agent-api/view-text'
import { messagesFor, type Language } from '@src/shared/i18n'
import { corePlugins } from '@src/shared/plugins'
import { pagesOf, pageTitleOf } from '@src/shared/plugins/registry'

const answer = (language: Language, subject: ViewSubject, panes: ViewSubject[] = []): string => {
  const m = messagesFor(language)
  return m.agentMessages.shipped.replies.viewAndOffer(
    viewText(subject, panes, { page: m.sidebar.pageContext, status: m.status })
  )
}
const page = (name: string): ViewSubject => ({ kind: 'page', page: name })
const languages: Language[] = ['de', 'en']

describe('Antwort mit der Ansicht', () => {
  it('spricht den Nutzer an, nennt die Seite beim Namen und bietet die Anmeldung beim Anbieter an', () => {
    expect(answer('de', page('inbox'))).toBe(
      'Du siehst gerade:\nSeite · Inbox\n\nFür Antworten Claude Code anmelden: Einstellungen › Anbieter › Konten.'
    )
    expect(answer('en', page('inbox'))).toBe(
      'You are looking at:\nPage · Inbox\n\nSign in to Claude Code for answers: Settings › Providers › Accounts.'
    )
  })

  it('lässt die übrigen Zeilen stehen und nennt auch weitere Felder beim Namen', () => {
    expect(answer('de', { kind: 'file', entry: 'a.ts', line: 3 }, [page('gitRemoteBranches')])).toContain(
      'Du siehst gerade:\nDatei · a.ts\nZeile 3\nDaneben: Seite · Remote-Branches\n\n'
    )
  })

  it.each(['demo.start', 'unbekannt', 'constructor', ''])('zeigt nie eine rohe Kennung: „%s“', (name) => {
    expect(answer('de', page(name))).toMatch(/^Du siehst gerade:\nSeite\n\n/)
  })

  it.each(languages)('kennt jede Seite des Kerns und der Erweiterungen unter ihrem Namen (%s)', (language) => {
    const m = messagesFor(language)
    const { ribbon, newSession, pageContext } = m.sidebar
    const titles = {
      archive: m.sessionDialogs.lists.archive,
      ended: m.sessionDialogs.lists.ended,
      settings: ribbon.settings,
      imports: ribbon.imports,
      projectMap: ribbon.areas.projectMap,
      workContext: ribbon.areas.workContexts,
      costs: m.costs.title,
      starting: newSession,
      gitRemoteBranches: m.gitBranches.remoteBranches,
      ...Object.fromEntries(pagesOf(corePlugins).map((name) => [name, pageTitleOf(corePlugins, name, m)]))
    }
    for (const [name, title] of Object.entries(titles))
      expect(answer(language, page(name)).split('\n')[1]).toBe(`${pageContext.pages.page} · ${title}`)
  })
})

describe('Angebot', () => {
  it.each(languages)('nennt den Weg mit den Namen der Einstellungen und den Anbieter, nie das Big-Brain (%s)', (l) => {
    const { sidebar, settingsPage, agentMessages } = messagesFor(l)
    const { offer } = agentMessages.shipped.replies
    expect(offer).toContain(
      [sidebar.ribbon.settings, settingsPage.groups.providers, settingsPage.sections.accounts].join(' › ')
    )
    expect(offer).toContain('Claude Code')
    expect(offer).not.toMatch(/brain/i)
  })
})
