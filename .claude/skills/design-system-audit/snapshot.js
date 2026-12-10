// Vergleich berechneter Stile vor und nach einem Umbau, in der Web-Vorschau (npm run dev:web).
// Einmal einfügen: localStorage.setItem('ds-snap', <Inhalt dieser Datei als String>), dann je Ansicht
//   (await eval(localStorage.getItem('ds-snap')))('base' | 'cmp', 'name-der-ansicht', 'zusätzliche, selektoren')
// 'base' speichert, 'cmp' meldet Abweichungen. Der Schlüssel ist Position und Tag, nicht die Klasse:
// Neue Klassen verschieben so nichts; fehlt ein Element, verschieben sich alle danach (dann Selektoren prüfen).
/* global document, getComputedStyle */
// eslint-disable-next-line @typescript-eslint/no-unused-expressions -- der Ausdruck ist das Ergebnis von eval in der Vorschau
;(mode, name, extra = '') => {
  const selectors =
    'input, select, textarea, button, a, kbd, h1, h2, h3, label, small, svg, [role=menuitem], dialog[open], header' +
    (extra ? `, ${extra}` : '')
  const props = [
    'display', 'width', 'height', 'min-height', 'padding', 'margin', 'gap', 'background-color', 'background-image',
    'border-top', 'border-bottom', 'border-radius', 'font-size', 'font-family', 'font-weight', 'line-height',
    'letter-spacing', 'color', 'opacity', 'cursor', 'outline-offset', 'stroke-width', 'stroke-linecap',
    'align-items', 'flex-direction', 'overflow-wrap', 'appearance', 'overflow', 'white-space', 'text-overflow'
  ]
  const now = {}
  document.querySelectorAll(selectors).forEach((element, index) => {
    if (!element.getClientRects().length) return
    const style = getComputedStyle(element)
    now[`${index}:${element.tagName}`] = Object.fromEntries(props.map((prop) => [prop, style.getPropertyValue(prop)]))
  })
  const key = `ds-snap:${name}`
  if (mode === 'base') {
    localStorage.setItem(key, JSON.stringify(now))
    return `${name}: ${Object.keys(now).length} gespeichert`
  }
  const before = JSON.parse(localStorage.getItem(key) ?? '{}')
  const diffs = []
  for (const id of new Set([...Object.keys(before), ...Object.keys(now)])) {
    if (!before[id] || !now[id]) diffs.push(`${id} ${before[id] ? 'fehlt jetzt' : 'neu'}`)
    else for (const prop of props) if (before[id][prop] !== now[id][prop]) diffs.push(`${id} ${prop}: ${before[id][prop]} -> ${now[id][prop]}`)
  }
  return `${name}: ${Object.keys(now).length} Elemente, ${diffs.length} Abweichungen${diffs.length ? ' :: ' + diffs.slice(0, 20).join(' | ') : ''}`
}
