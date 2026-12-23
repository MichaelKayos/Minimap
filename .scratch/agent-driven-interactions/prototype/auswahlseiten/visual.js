const directions = () => exampleRequests.style.directions
const lookOptions = {
  layout: ['Aufbau', { dashboard: 'Dashboard', editorial: 'Magazin', ledger: 'Tabelle' }],
  palette: ['Farbwelt', { ink: 'Tinte', paper: 'Papier', mint: 'Minze' }],
  typeface: ['Schrift', { sans: 'Sans Serif', serif: 'Serif', mono: 'Monospace' }],
  density: ['Abstand', { normal: 'Normal', airy: 'Luftig', compact: 'Kompakt' }]
}
function initialLook() {
  return { index: 0, small: false, locked: [], state: 'ready', target: 'Seite', rounds: [], ...directions()[0] }
}
function styleSample(v) {
  const state = s.look.state
  if (state !== 'ready') {
    const msg = {
      loading: ['Lädt …', 'Meldungen werden gesammelt.'],
      empty: ['Noch keine Meldungen', 'Wähle einen anderen Zeitraum.'],
      error: ['Daten nicht verfügbar', 'Lade den Bericht erneut.'],
      long: [
        '18 Rückmeldungen zum Import für das internationale Pilotteam',
        'Dieser längere Text prüft den Umbruch auf schmalen Flächen.'
      ]
    }[state]
    return (
      '<div class="specimen sampleState ' +
      [v.layout, v.palette, v.typeface, v.density].join(' ') +
      '"><div class="printHead"><b>Atlas</b><span>Produktteam / KW 50</span></div><div class="stateBody"><strong>' +
      msg[0] +
      '</strong><span>' +
      msg[1] +
      '</span></div></div>'
    )
  }
  const entries = [
    ['Import', '8'],
    ['Datum', '5'],
    ['Tastatur', '3'],
    ['Export', '2']
  ]
  return (
    '<div class="specimen ' +
    [v.layout, v.palette, v.typeface, v.density].join(' ') +
    '"><div class="printHead"><b>Atlas</b><span>Produktteam / KW 50</span></div><div class="printBody"><div class="printTitle"><b>18</b><span>Rückmeldungen</span></div><div class="printStats">' +
    entries
      .map(
        ([key, count]) =>
          '<div><span>' +
          key +
          '</span><i style="--pct:' +
          Number(count) * 12.5 +
          '%"></i><strong>' +
          count +
          '</strong></div>'
      )
      .join('') +
    '</div></div></div>'
  )
}
function stylePage() {
  const v = s.look
  return (
    header(
      'Welcher Stil passt zum Wochenbericht?',
      'Alle Entwürfe zeigen dieselben Daten. Wähle eine Grundlage und passe sie an.'
    ) +
    '<div class="directions">' +
    directions()
      .map((variant, i) =>
        btn(
          'visualBase:' + i,
          '<span class="lookName">' + variant.label + '</span>' + styleSample(variant),
          v.index === i ? 'active' : '',
          'aria-pressed="' + (v.index === i) + '"'
        )
      )
      .join('') +
    '</div>' +
    '<div class="row"><h2 class="grow">Dein Entwurf · ' +
    v.label +
    '</h2><div class="segments">' +
    btn('visualWide', 'Breit', v.small ? 'quiet' : 'active') +
    btn('visualSmall', 'Schmal', v.small ? 'active' : 'quiet') +
    '</div></div>' +
    '<div class="row"><select aria-label="Beispielzustand" data-look="state">' +
    Object.entries({ ready: 'Mit Daten', empty: 'Leer', loading: 'Lädt', error: 'Fehler', long: 'Langer Text' })
      .map(([k, label]) => '<option value="' + k + '" ' + (v.state === k ? 'selected' : '') + '>' + label + '</option>')
      .join('') +
    '</select>' +
    btn('visualPin', v.pinned ? 'Vergleich lösen' : 'Vergleichen', 'quiet') +
    btn('visualChecks', 'Prüfen', 'quiet') +
    '</div>' +
    (v.pinned
      ? '<div class="styleCompare"><div><small>Gemerkt · ' +
        v.pinned.label +
        '</small>' +
        styleSample(v.pinned) +
        '</div><div><small>Aktuell · ' +
        v.label +
        '</small>' +
        styleSample(v) +
        '</div></div>'
      : '<div class="liveLook ' + (v.small ? 'narrow' : '') + '">' + styleSample(v) + '</div>') +
    '<details><summary>Wann passt dieser Stil?</summary><p>' +
    [
      'Das Dashboard betont die Gesamtzahl und die Verteilung. Für lange Begründungen bleibt wenig Platz.',
      'Das Magazin führt den Blick über eine starke Überschrift und ruhige Trennlinien. Es benötigt mehr Höhe.',
      'Das Raster erleichtert den Vergleich vieler Werte auf engem Raum. Der Einstieg ist weniger erzählerisch.'
    ][v.index] +
    '</p></details>' +
    '<div class="lookFields">' +
    Object.entries(lookOptions)
      .map(
        ([field, [name, choices]]) =>
          '<div class="lookControl"><div class="row"><label for="look-' +
          field +
          '">' +
          name +
          '</label>' +
          btn(
            'visualLock:' + field,
            v.locked.includes(field) ? 'Lösen' : 'Fixieren',
            'quiet push',
            'aria-pressed="' + v.locked.includes(field) + '" aria-label="' + name + ' fixieren"'
          ) +
          '</div><select id="look-' +
          field +
          '" data-look="' +
          field +
          '" ' +
          (v.locked.includes(field) ? 'disabled' : '') +
          '>' +
          Object.entries(choices)
            .map(
              ([id, label]) =>
                '<option value="' + id + '" ' + (v[field] === id ? 'selected' : '') + '>' + label + '</option>'
            )
            .join('') +
          '</select></div>'
      )
      .join('') +
    '</div>' +
    '<div class="row">' +
    btn('visualReset', 'Zurücksetzen', 'quiet') +
    btn('visualToken', 'Designregeln ansehen') +
    btn('visualSuggest', 'Weitere Variante', 'push') +
    '</div>' +
    (v.rounds.length
      ? '<div class="flowList"><h3>Bisherige Stände</h3>' +
        v.rounds
          .map((r, i) =>
            btn(
              'visualRestore:' + i,
              i +
                1 +
                ' · ' +
                r.label +
                ' · ' +
                lookOptions.palette[1][r.palette] +
                ' · ' +
                lookOptions.density[1][r.density],
              'quiet'
            )
          )
          .join('') +
        '</div>'
      : '') +
    '<label class="row">Hinweis bezieht sich auf <select data-look="target">' +
    ['Seite', 'Überschrift', 'Diagramm', 'Zahlen']
      .map((t) => '<option ' + (t === v.target ? 'selected' : '') + '>' + t + '</option>')
      .join('') +
    '</select></label>' +
    '<label class="stack">Hinweis an den Agenten (optional)' +
    area('styleNote', 'Was soll der Agent beibehalten oder ändern?') +
    '</label>' +
    '<details><summary>MCP-Beispiel und Auswahl</summary>' +
    data(quickRequest('style')) +
    data(styleData()) +
    '</details>'
  )
}
function styleData() {
  const { id, layout, palette, typeface, density } = s.look
  return {
    directionId: id,
    layout,
    palette,
    typeface,
    density,
    locked: [...s.look.locked],
    target: s.look.target,
    ...(s.styleNote?.trim() ? { comment: s.styleNote.trim() } : {})
  }
}
function styleFooter() {
  return (
    btn('later', 'Später', 'quiet') +
    btn('decline', 'Ablehnen', 'quiet') +
    btn('visualReview', 'Stil prüfen', 'primary push')
  )
}
function visualAction(action, arg) {
  if (action.startsWith('visualMap')) return mapAction(action, arg)
  const v = s.look
  if (action === 'visualToken')
    return pop(
      'Entwurf für DESIGN.md',
      styleRules(v) + '<p>Diese Vorschau verändert keine Projektdatei.</p>',
      btn('visualDownload', 'Entwurf speichern', 'primary')
    )
  if (action === 'visualDownload') return downloadVisual('DESIGN.entwurf.md', 'text/markdown', designText(v))
  if (action === 'visualChecks') return styleChecks(v)
  if (action === 'visualLock') {
    v.locked = v.locked.includes(arg) ? v.locked.filter((k) => k !== arg) : [...v.locked, arg]
  }
  if (action === 'visualSuggest') {
    if (v.locked.length === 4) return notice('Löse zuerst eine Eigenschaft.')
    v.rounds.push(snapshotLook(v))
    const k = Object.keys(lookOptions).find((k) => !v.locked.includes(k))
    const options = Object.keys(lookOptions[k][1])
    v[k] = options[(options.indexOf(v[k]) + 1) % options.length]
    notice('Simulierte Variante · ' + lookOptions[k][0] + ' geändert')
  }
  if (action === 'visualRestore') {
    const old = v.rounds[Number(arg)]
    v.rounds.push(snapshotLook(v))
    Object.assign(v, old, { locked: [...old.locked] })
  }
  if (action === 'visualBase' || action === 'visualReset') {
    const frozen = Object.fromEntries(v.locked.map((k) => [k, v[k]]))

    const i = action === 'visualBase' ? Number(arg) : v.index
    v.edits ??= {}
    if (action === 'visualBase') v.edits[v.index] = styleData()
    else delete v.edits[i]
    Object.assign(v, directions()[i])
    for (const key of Object.keys(lookOptions)) if (v.edits[i]) v[key] = v.edits[i][key]
    v.index = i
    Object.assign(v, frozen)
  }
  if (action === 'visualSmall' || action === 'visualWide') {
    v.small = action === 'visualSmall'
    v.pinned = null
  }
  if (action === 'visualPin') v.pinned = v.pinned ? null : { ...styleData(), label: v.label }
  if (action === 'visualReview')
    return pop(
      'Stil an Design senden?',
      styleSample(v) +
        styleRules(v) +
        '<p>Die Auswahl beschreibt den Entwurf. Es wird keine Projektdatei geändert.</p>' +
        summary(styleData()),
      btn('visualSend', 'Stil senden', 'primary')
    )
  if (action === 'visualSend') return complete('Beantwortet', styleData())
  render(true)
}
function snapshotLook(v) {
  const { id, index, label, palette, typeface, density, layout, locked } = v
  return { id, index, label, palette, typeface, density, layout, locked: [...locked] }
}
function designText(v) {
  return (
    '# Atlas · Wochenbericht\n\n' +
    Object.entries(lookOptions)
      .map(([k, [name, labels]]) => '- ' + name + ' · ' + labels[v[k]] + (v.locked.includes(k) ? ' (fixiert)' : ''))
      .join('\n') +
    '\n- Farben · ' +
    styleColors[v.palette].join(' / ') +
    (s.styleNote?.trim() ? '\n\n' + v.target + ' · ' + s.styleNote.trim() : '')
  )
}
const styleColors = {
  ink: ['#202435', '#f3f5ff', '#bbb5ff'],
  paper: ['#f6f0df', '#30271c', '#93341b'],
  mint: ['#d4f5e1', '#072e2c', '#116655']
}
function styleRules(v) {
  const base = directions()[v.index]
  return (
    '<div class="flowList"><strong>Abweichungen von ' +
    base.label +
    '</strong>' +
    Object.entries(lookOptions)
      .filter(([k]) => base[k] !== v[k])
      .map(([k, [label, values]]) => '<div>' + label + ' · ' + values[base[k]] + ' → ' + values[v[k]] + '</div>')
      .join('') +
    (Object.keys(lookOptions).every((k) => base[k] === v[k]) ? '<small>Keine Änderungen</small>' : '') +
    '<pre>' +
    esc(designText(v)) +
    '</pre></div>'
  )
}
function styleChecks(v) {
  const lum = (hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((pair) => parseInt(pair, 16) / 255)
      .reduce(
        (sum, c, i) => sum + [0.2126, 0.7152, 0.0722][i] * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
        0
      )
  const [bg, ...inks] = styleColors[v.palette].map(lum)
  const ratios = inks.map((c) => (Math.max(c, bg) + 0.05) / (Math.min(c, bg) + 0.05))
  const sample =
    document.querySelector('.liveLook .specimen') || [...document.querySelectorAll('.styleCompare .specimen')].at(-1)
  const overflow = [sample, ...sample.querySelectorAll('*')].some(
    (el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth
  )
  pop(
    'Prüfung der Vorschau',
    ratios
      .map(
        (ratio, i) =>
          '<p>' +
          (i ? 'Akzent' : 'Text') +
          ' auf Hintergrund · ' +
          ratio.toFixed(2) +
          ' : 1 · ' +
          (ratio >= 4.5 ? 'mindestens 4,5 erreicht' : 'prüfen') +
          '</p>'
      )
      .join('') +
      '<p>' +
      sample.clientWidth +
      ' px · ' +
      (overflow ? 'Möglicher Überlauf' : 'Kein horizontaler Überlauf erkannt') +
      '</p><small>Nur die aktuelle Vorschau und zwei Farbpaare. Eine vollständige Prüfung der Barrierefreiheit steht aus.</small>'
  )
}
function downloadVisual(file, type, body) {
  const url = URL.createObjectURL(new Blob([body], { type })),
    a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1200)
}
