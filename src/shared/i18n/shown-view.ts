/**
 * Die Ansicht in einer Antwort des mitgelieferten Agenten (REL-6, E253). `viewText` (`../agent-api/view-text.ts`) ist
 * der Kontext, den der Nutzer an Agenten schickt: Er spricht vom Nutzer als „ich“ und nennt eine einfache Seite nur mit
 * ihrer Kennung. Als Antwort an den Nutzer bekommt derselbe Text eine eigene Überschrift und den Namen der Seite.
 */
interface ShownViewWords {
  /** Die Wörter, mit denen `viewText` den Text gebaut hat. */
  page: { heading: string; pages: { page: string }; facts: { beside(label: string): string } }
  /** Die Überschrift der Antwort. */
  heading: string
  /** Der Name einer Seite je Kennung; eine Seite ohne Eintrag heißt nur „Seite“. */
  titles: Readonly<Record<string, string>>
}

/** Der Text der Ansicht für den Nutzer; Zeilen, die keine einfache Seite nennen, bleiben, wie sie sind. */
export function shownView(view: string, { page, heading, titles }: ShownViewWords): string {
  const [first = '', ...rest] = view.split('\n')
  const word = page.pages.page
  const named = (line: string): string => {
    const label = [word, page.facts.beside(word)].find((start) => line.startsWith(`${start} · `))
    if (label === undefined) return line
    const id = line.slice(label.length + 3)
    return Object.hasOwn(titles, id) ? `${label} · ${titles[id]}` : label
  }
  return [heading, ...(first === page.heading ? rest : [first, ...rest]).map(named)].join('\n')
}
