// Lokale Beispieldaten für die gemeinsame Designprüfung.
const items = [
  ['Release planen', 'Produktplanung', 'Fragerunde', 'list'],
  ['Navigation vergleichen', 'Frontend', 'Variantenvergleich', 'split'],
  ['Benachrichtigungen', 'Desktop', 'Konfigurator', 'settings'],
  ['Architektur erkunden', 'Technik', 'Interaktives Diagramm', 'tree'],
  ['Agentenwissen', 'Onboarding', 'Quiz', 'book'],
  ['MCP im Code prüfen', 'Code-Review', 'Interaktiver Bericht', 'report'],
  ['Stil auswählen', 'Design', 'Stilauswahl', 'palette']
]
const nodes = [
  [
    'Agent',
    'Claude Code erstellt die Frage und wartet auf eine Entscheidung. Ein erneuter Abruf nutzt dieselbe Ereignis-ID.'
  ],
  [
    'Controller',
    'Prüft die Session und speichert die Antwort vor der Zustellung. Ein Verbindungsabbruch lässt die Frage bestehen.'
  ],
  [
    'Interaktionsseite',
    'Die Seite zeigt Optionen und speichert lokale Eingaben. Nur der App-Rahmen bestätigt die Übermittlung.'
  ]
]
function header(heading, description, tag = '') {
  return '<header>' + tag + '<h1 tabindex="-1">' + heading + '</h1><p>' + description + '</p></header>'
}
function options(key, labels, details = [], recommend = false) {
  return (
    '<div class="choices">' +
    labels
      .map(
        (label, i) =>
          '<label class="option"><input type="radio" name="' +
          key +
          '" data-key="' +
          key +
          '" value="' +
          i +
          '" ' +
          (s[key] === i ? 'checked' : '') +
          '><span><strong>' +
          label +
          '</strong>' +
          (recommend && !i ? ' <span class="rec">Empfohlen</span>' : '') +
          '<small>' +
          (details[i] || '') +
          '</small></span></label>'
      )
      .join('') +
    '</div>'
  )
}
function mock(i) {
  return (
    '<div class="mock ' +
    (i ? 'vertical' : '') +
    (s.version > 1 && !s.restored ? ' compact' : '') +
    '"><div class="menu"><b>Atlas</b><span>Projekte</span><span>Team</span></div><section><strong>Projekte</strong><div>Website</div><div>App</div><div>Dokumentation</div></section></div>'
  )
}
function compare() {
  return (
    header(
      'Welche Navigation passt besser?',
      'Vergleiche die Projektansicht. Über „Feedback“ kannst du eine Variante gezielt überarbeiten lassen.'
    ) +
    '<div class="row">' +
    btn('layout', s.vertical ? 'Nebeneinander' : 'Untereinander', 'layout') +
    btn('diff', 'Unterschiede', s.diff ? 'active' : '') +
    btn('refine', 'Kompakter gestalten') +
    '</div>' +
    '<div class="' +
    (s.vertical ? 'stack' : 'variants') +
    '">' +
    ['Seitenleiste', 'Kopfleiste']
      .map(
        (title, i) =>
          '<div class="stack"><label class="option stack" style="display:grid"><span class="row"><input type="radio" name="variant" value="' +
          i +
          '" data-key="variant" ' +
          (s.variant === i ? 'checked' : '') +
          '><strong>' +
          title +
          '</strong></span>' +
          mock(i) +
          (s.diff
            ? '<small>' +
              (i
                ? 'Mehr Breite für Inhalte, weniger Platz für Menüpunkte.'
                : 'Mehr Platz für Menüpunkte, weniger Breite für Inhalte.') +
              '</small>'
            : '') +
          '</label>' +
          btn('feedback:' + title, (s.marker === title ? '● Markiert · ' : '') + title + ' kommentieren', 'quiet') +
          '</div>'
      )
      .join('') +
    '</div>' +
    (s.version > 1 && s.restored
      ? '<p>Ursprüngliche Abstände wiederhergestellt.</p>'
      : s.version > 1
        ? '<p>Version ' +
          s.version +
          ' · Der simulierte Agent hat die Abstände reduziert. Deine Auswahl blieb erhalten.</p>'
        : '')
  )
}
function wizard() {
  return (
    header(
      'Wann darf Minimap dich informieren?',
      'Konfiguriere die Meldungen für deine Arbeitsumgebung. Die Vorschau bleibt lokal.'
    ) +
    '<section class="box"><h2>1. Anlass</h2>' +
    options('mode', ['Nur Entscheidungen', 'Auch Abschlüsse']) +
    '</section>' +
    '<section class="box"><h2>2. Mindestabstand</h2><label>Zwischen zwei Hinweisen mindestens <output>' +
    s.delay +
    '</output> Minuten warten<input type="range" min="0" max="60" step="5" data-key="delay" value="' +
    s.delay +
    '"></label><p>' +
    (s.mode === 0
      ? 'Nur offene Entscheidungen lösen einen Hinweis aus.'
      : 'Du erhältst auch Hinweise, wenn eine Aufgabe endet.') +
    '</p></section>'
  )
}
function plannedArchitecture() {
  return (
    header(
      'Wie erreicht die Antwort den Agenten?',
      'Wähle einen Baustein aus. Diese Informationsseite benötigt keine Antwort.'
    ) +
    '<div class="graph">' +
    nodes
      .map(
        ([title], i) =>
          (i ? '<span>↕ &nbsp; ' + ['', 'MCP über stdio', 'Geprüfte Nachrichten'][i] + '</span>' : '') +
          btn('node:' + i, title, i === s.node ? 'active' : '')
      )
      .join('') +
    '</div>' +
    '<div class="box"><h2>' +
    nodes[s.node][0] +
    '</h2><p>' +
    nodes[s.node][1] +
    '</p></div><div>' +
    btn('permission', 'Aktuelle Daten von GitHub anfragen') +
    '</div>'
  )
}
function payload() {
  if (s.id === 1) return { navigation: ['Seitenleiste', 'Kopfleiste'][s.variant] }
  return { anlass: s.mode ? 'Auch Abschlüsse' : 'Nur Entscheidungen', minuten: s.delay }
}
function receipt() {
  const history = s.answers[s.id]
  return (
    header(history.at(-1).kind, 'Die Simulation speichert den Verlauf bis zum Neuladen.') +
    history
      .map(
        (e, i) =>
          '<section class="box"><strong>' +
          (i + 1) +
          '. ' +
          e.kind +
          ' · Version ' +
          e.version +
          '</strong>' +
          summary(e.data) +
          '</section>'
      )
      .join('') +
    (s.applied && s.id === 0 ? '<p class="muted">Im Beispielprojekt übernommen</p>' : '')
  )
}
function library() {
  return (
    header('Komponenten', 'Probiere aus, wie dir ein Agent die nächste Entscheidung erleichtern kann.') +
    componentMenu('dayPreviewTool') +
    '<h2>Entwicklung und Architektur</h2>' +
    toolList('dayPreviewTool', engineeringTools) +
    '<h2>Im Arbeitsalltag</h2>' +
    toolList('dayPreviewTool') +
    '<h2>Geführte Abläufe und Ansichten</h2>' +
    '<div class="grid">' +
    items
      .map(
        (item, i) =>
          '<section class="box"><div class="preview">' +
          icon(item[3]) +
          '</div><h2>' +
          item[2] +
          '</h2><p>' +
          item[0] +
          '</p>' +
          btn('template:' + i, 'Beispiel ausprobieren') +
          '</section>'
      )
      .join('') +
    '</div>'
  )
}
function settings() {
  return (
    header('Entscheidungen', 'Einstellungen für diese Simulation · Minimap') +
    '<section class="box"><h2>Verhalten</h2>' +
    check('auto', 'Neue Fragen in der aktiven Session öffnen') +
    check('test', 'Entwürfe vor Veröffentlichung prüfen') +
    check('live', 'Live-Übertragung zur Freigabe anbieten') +
    '</section>' +
    '<section class="box"><h2>Berechtigungen</h2><p>Netzwerkzugriff wird für jede neue Quelle angefragt. Es werden keine echten Verbindungen hergestellt.</p><div class="row"><strong class="grow">api.github.com · ' +
    (s.grant ? 'Erlaubt' : 'Nachfragen') +
    '</strong>' +
    btn(s.grant ? 'revoke' : 'permission', s.grant ? 'Widerrufen' : 'Anfrage simulieren') +
    '</div></section>'
  )
}

function summary(value) {
  const words = {
    target: 'Bezug',
    locked: 'Fixiert',
    directionId: 'Stilrichtung',
    layout: 'Aufbau',
    palette: 'Farbwelt',
    typeface: 'Schrift',
    density: 'Dichte',
    comment: 'Anmerkung',
    zielgruppe: 'Zielgruppe',
    feedback: 'Rückmeldungen',
    offen: 'Offen',
    pilotdauer: 'Pilotdauer',
    starttag: 'Starttag',
    navigation: 'Navigation',
    anlass: 'Anlass',
    minuten: 'Mindestabstand',
    text: 'Nachricht'
  }
  if (!Object.keys(value).length) return '<p>Keine Antwort gesendet.</p>'
  return (
    '<dl>' +
    Object.entries(value)
      .map(
        ([k, v]) =>
          '<dt>' +
          esc(words[k] || 'Kommentar ' + (Number(k.at(-1)) + 1)) +
          '</dt><dd>' +
          esc(v) +
          (k === 'minuten' ? ' Minuten' : '') +
          '</dd>'
      )
      .join('') +
    '</dl><details><summary>Technische Daten</summary>' +
    data(value) +
    '</details>'
  )
}

function noteControl(n) {
  const key = 'note' + n
  const note = s[key]?.trim()
  const editing = s.editor === n
  const label = note ? 'Kommentar bearbeiten' : 'Kommentar hinzufügen'
  if (editing)
    return (
      '<div class="noteEditor">' +
      area(key, 'Kommentar zu Frage ' + (n + 1)) +
      '<div class="row"><small>Wird mit der Antwort gesendet</small>' +
      btn('noteDone:' + n, 'Fertig', 'push') +
      '</div></div>'
    )
  return btn(
    'note:' + n,
    icon('comment') +
      '<span>' +
      (note ? esc(note) : 'Kommentar') +
      '</span>' +
      (note ? '<small>Bearbeiten</small>' : ''),
    'quiet note' + (note ? ' written' : ''),
    'title="' + label + '" aria-label="' + label + ' zu Frage ' + (n + 1) + '"'
  )
}
