// Befunde aus dem geprüften Quellstand. Die zwei Prüfumfänge dienen als Vergleichsbeispiel.
const findings = [
  {
    title: 'Beim Start fehlt der Server',
    state: 'Belegt',
    delta: 'Unverändert',
    file: 'request.ts',
    line: 54,
    code: 'JSON.stringify({ mcpServers: {} })',
    meaning: 'Claude startet mit einer leeren Serverliste. Die Interaktionswerkzeuge stehen damit nicht bereit.',
    task: 'Den Interaktionsserver nur für aktivierte Testumgebungen übergeben.'
  },
  {
    title: 'Die Initialisierung prüft die Serverliste',
    state: 'Belegt',
    delta: 'Neu geprüft',
    file: 'activities.ts',
    line: 21,
    code: 'mcp_servers: v.optional(v.pipe(v.array(v.unknown()), v.empty()))',
    meaning:
      'Eine befüllte Liste würde die aktuelle Prüfung nicht bestehen. Zusätzlich prüft der Adapter die Werkzeugnamen.',
    task: 'Nur den erwarteten Server und die freigegebenen Werkzeuge zulassen. Einen fremden Server im Test ablehnen.'
  },
  {
    title: 'Rückweg zum Agenten',
    state: 'Nicht geprüft',
    delta: 'Weiter offen',
    meaning:
      'Es fehlt ein Versuch mit einer echten nativen Session. Aus dem Quellcode allein folgt keine Zustellgarantie.',
    task: 'Mit zwei isolierten Test-Sessions nachweisen, dass jede Antwort den richtigen Empfänger genau einmal erreicht.'
  }
]
function newReport() {
  return { tab: 0, selected: [], active: 0, comment: {}, draft: null, confirmed: null, edits: {} }
}
const reportKey = (r) => JSON.stringify(r.selected.map((i) => [i, r.comment[i] || '']))
const revision = '97a83bd4b0dd1bbb11ff4c3e0ade9dec926a8235'
const proofLink = (f) =>
  'https://github.com/MichaelKayos/Minimap/blob/' +
  revision +
  '/src/main/adapters/claude-native/' +
  f.file +
  '#L' +
  f.line
function reportPage() {
  const r = s.report
  if (r.draft !== null)
    return (
      header('Ticketentwurf prüfen', 'Nur lokal. Die Simulation schreibt keine Datei und vergibt keine Freigabe.') +
      '<label class="stack">Vorgesehener Inhalt<textarea class="draft" data-flow="report" name="draft">' +
      esc(r.draft) +
      '</textarea></label><p class="flowError" role="alert"></p>'
    )
  const tabs = ['Befunde', 'Änderungen', 'Offene Prüfungen']
  const filtered = findings.map((f, i) => ({ ...f, i })).filter((f) => r.tab !== 2 || !f.file)
  const current = filtered.find((f) => f.i === r.active) || filtered[0]
  const f = current
  return (
    header(
      'Ist die native Session bereit für MCP-Seiten?',
      'Noch nicht. Der Start übergibt keine Server. Auch die Prüfung der Serverliste muss angepasst werden.',
      '<div class="eyebrow">Codeprüfung · Claude · Stand ' + revision.slice(0, 9) + '</div>'
    ) +
    '<div class="row"><strong>2 Befunde mit Beleg</strong><span class="warnText">1 Prüfung ausstehend · kein Live-Test</span></div>' +
    '<div class="row">' +
    tabs
      .map((t, i) => btn('reportTab:' + i, t, r.tab === i ? 'active' : 'quiet', 'aria-pressed="' + (r.tab === i) + '"'))
      .join('') +
    '</div>' +
    (r.tab === 1
      ? '<p>Vergleich zweier simulierter Prüfungen desselben Quellstands. Im zweiten Durchgang wurde zusätzlich die Initialisierung untersucht.</p>'
      : '') +
    '<div class="evidenceGrid"><div class="evidenceNav">' +
    filtered
      .map((row) =>
        btn(
          'reportView:' + row.i,
          '<small>' +
            (r.tab === 1 ? row.delta : row.state) +
            (r.selected.includes(row.i) ? ' · Ausgewählt' : '') +
            '</small><strong>' +
            row.title +
            '</strong>',
          row.i === f.i ? 'active' : 'quiet',
          'aria-pressed="' + (row.i === f.i) + '"'
        )
      )
      .join('') +
    '</div>' +
    '<section class="flowList stack proof"><h2 tabindex="-1">' +
    f.title +
    '</h2><p>' +
    f.meaning +
    '</p>' +
    (f.file
      ? '<div><small>' +
        f.file +
        ' · Zeile ' +
        f.line +
        '</small><pre>' +
        esc(f.code) +
        '</pre><a target="_blank" rel="noopener noreferrer" href="' +
        proofLink(f) +
        '">Quelle auf GitHub öffnen ↗</a></div>'
      : '<strong class="warnText">Keine Ausführung belegt</strong>') +
    '<div><small>Nächster Schritt</small><p>' +
    f.task +
    '</p></div>' +
    '<details ' +
    (r.comment[f.i] ? 'open' : '') +
    '><summary>Hinweis zum Befund</summary><textarea aria-label="Hinweis zum Befund" data-flow="report" name="' +
    f.i +
    '">' +
    esc(r.comment[f.i] || '') +
    '</textarea></details>' +
    '<label class="row"><input type="checkbox" name="include" data-flow="report" value="' +
    f.i +
    '" ' +
    (r.selected.includes(f.i) ? 'checked' : '') +
    '>In Ticketentwurf aufnehmen</label></section></div>' +
    (r.confirmed
      ? '<details><summary>Bestätigten Entwurf ansehen · Simulation</summary><pre>' +
        esc(r.confirmed) +
        '</pre></details>'
      : '')
  )
}
function reportFooter() {
  const r = s.report
  if (r.draft !== null)
    return btn('reportCancel', 'Zurück') + btn('reportConfirm', 'Entwurf bestätigen', 'primary push')
  return (
    '<span class="muted" role="status">' +
    r.selected.length +
    ' von ' +
    findings.length +
    ' ausgewählt</span>' +
    btn(
      'reportDraft',
      'Ticketentwurf prüfen',
      'primary push',
      r.selected.length ? '' : 'disabled title="Wähle mindestens einen Befund aus"'
    )
  )
}
function reportInput(el) {
  const r = s.report
  if (el.name === 'draft') {
    r.draft = el.value
    $('.flowError').textContent = ''
    r.edits[reportKey(r)] = el.value
    return
  }
  if (el.name !== 'include') {
    r.comment[el.name] = el.value
    return
  }
  const i = Number(el.value)
  r.selected = el.checked ? [...r.selected, i] : r.selected.filter((k) => k !== i)
  render(true)
  $('[name=include]').focus({ preventScroll: true })
}
function reportAction(a, n) {
  const r = s.report
  if (a === 'reportTab') {
    r.tab = n
    r.active = n === 2 ? 2 : 0
  }
  if (a === 'reportView') r.active = n
  if (a === 'reportDraft' && r.selected.length) {
    r.draft =
      r.edits[reportKey(r)] ??
      '# Native Session für MCP-Seiten vorbereiten\n\nStand ' +
        revision.slice(0, 9) +
        ' · Live-Test ausstehend\n\n' +
        r.selected
          .map((i) => {
            const f = findings[i]
            return (
              '- [ ] ' +
              f.task +
              (f.file ? '\n  Beleg · ' + proofLink(f) : '\n  Status · Nicht geprüft') +
              (r.comment[i]?.trim() ? '\n  Hinweis · ' + r.comment[i].trim() : '')
            )
          })
          .join('\n\n')
  }
  if (a === 'reportConfirm') {
    if (!r.draft.trim()) return flowError('Ergänze den Entwurf vor der Bestätigung.')
    r.confirmed = r.draft
    r.draft = null
    notice('Entwurf lokal bestätigt · Keine Projektdatei geändert')
  }
  if (a === 'reportCancel') r.draft = null
  render(a === 'reportView' || a === 'reportTab')
  if ((a === 'reportView' || a === 'reportTab') && $('main').clientWidth <= 620) {
    $('.proof h2').focus({ preventScroll: true })
    $('.proof').scrollIntoView({ block: 'nearest' })
  }
}
