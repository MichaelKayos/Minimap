// Beispieldaten für den nativen Verlauf. Kein Befehl, Dateizugriff oder Versand wird ausgeführt.
const sampleCode = 'function parseRow(row: string) {\n  return row.split(",").map(value => value.trim())\n}'
const feedbackRows = [
  ['Leere Felder', 8, 'Import prüfen', 'Vier Zeilen verlieren beim Einlesen eine Spalte.'],
  ['Datum', 5, 'Format ergänzen', 'Die Eingabe 12.01. wird im Export anders dargestellt.'],
  ['Tastatur', 3, 'Fokus prüfen', 'Nach dem Import fehlt mir der Fokus auf der Tabelle.'],
  ['Export', 2, 'Später klären', 'Eine CSV mit Semikolon wäre praktisch.']
]
function block(id, label, body, expanded = false) {
  return (
    '<details data-block="' +
    id +
    '" class="activity" ' +
    ((s.blocks[id] ?? expanded) ? 'open' : '') +
    '><summary>' +
    label +
    '</summary><div class="detailBody">' +
    body +
    '</div></details>'
  )
}
function bubble(text, file) {
  return (
    '<div class="prompt">' +
    esc(text) +
    (file ? '<div>' + btn('workFile:' + file, icon('list') + file, 'quiet') + '</div>' : '') +
    '</div>'
  )
}
function author(time) {
  return '<div class="authorLine"><strong>Claude</strong><small>' + time + ' · Beispiel</small></div>'
}
function codePreview() {
  return (
    '<div class="codePane"><div class="row"><small class="grow">TypeScript · parse.ts</small>' +
    btn('workCopy', 'Kopieren', 'quiet') +
    '</div>' +
    '<pre tabindex="0"><code><span>function</span> parseRow(row: <span>string</span>) {\n  <span>return</span> row.split(<em>","</em>).map(value =&gt; value.trim())\n}</code></pre></div>'
  )
}
function patchPreview() {
  return (
    '<div class="codePane"><div class="row"><strong class="grow">src/parse.ts</strong><small>+1 −1</small>' +
    btn('workLine', 'Zeile 18 kommentieren', 'quiet') +
    '</div>' +
    '<pre class="patch" tabindex="0"><code>17   const cells = row.split(",")\n<del>18 − return cells.filter(Boolean)</del><ins>18 + return cells.map(value =&gt; value.trim())</ins>19 }</code></pre></div>'
  )
}
function reviewStep() {
  const state = s.review
  const command = 'npm test -- parse.test.ts'
  if (state === 'waiting')
    return (
      '<section class="decision stack" aria-label="Befehl freigeben"><div class="row"><strong>Testlauf erlauben?</strong><small class="push">Einmalig · Simulation</small></div><code>' +
      command +
      '</code><p>Ordner „Import-Demo“ · Das Testskript des Projekts wird ausgeführt.</p><div class="row">' +
      btn('workDeny', 'Ablehnen', 'quiet') +
      btn('workApprove', 'Einmal erlauben', 'push primary') +
      '</div></section>'
    )
  if (state === 'running' || (state === 'finished' && s.paused))
    return (
      '<div class="runningTest stack"><div class="row"><strong class="running">' +
      (s.paused ? 'Anzeige pausiert' : 'Tests laufen') +
      '</strong>' +
      (state === 'running' ? btn('workStop', 'Unterbrechen', 'push') : '') +
      '</div><pre id="stream" tabindex="0">' +
      esc((s.paused ? s.frozen : s.testLines).join('\n')) +
      '</pre><div class="row">' +
      btn('workPause', s.paused ? 'Anzeige fortsetzen' : 'Anzeige pausieren') +
      '<small>Simulation</small></div></div>'
    )
  if (state === 'finished')
    return (
      '<section class="stack"><div role="status"><strong>3 von 3 Tests bestanden</strong> · <span class="warnText">Build nicht ausgeführt</span></div>' +
      block(
        'success',
        'Testausgabe · Exit 0',
        '<pre>' +
          esc(s.testLines.join('\n')) +
          '</pre><small>Gleicher Befehl und Ordner wie beim ersten Versuch.</small>'
      ) +
      '<p>Die leere Spalte bleibt erhalten. Der Test deckt keine in Anführungszeichen eingeschlossenen Kommas ab.</p>' +
      btn('workHandoff', 'Übergabe prüfen') +
      '</section>'
    )
  return (
    '<div class="row"><strong class="warnText">' +
    (state === 'denied' ? 'Abgelehnt · kein neuer Test' : 'Unterbrochen · Ergebnis offen') +
    '</strong>' +
    btn('workAgain', 'Erneut anfragen', 'push') +
    '</div>'
  )
}
function codeTurn() {
  return [
    bubble(examples[codingId].prompt, 'beispiel.csv'),
    author('09:41'),
    '<p>Der Import entfernt leere Spalten. Dadurch rutschen die folgenden Werte nach links.</p>',
    block(
      'plan',
      'Plan · ' + (s.review === 'finished' ? '3 von 3' : '2 von 3') + ' Schritte',
      '<ol><li>Fehler reproduzieren · erledigt</li><li>Parser ändern · erledigt</li><li>Änderung testen · ' +
        (s.review === 'finished' ? 'erledigt' : 'offen') +
        '</li></ol>'
    ),
    block(
      'activity',
      '2 Dateien gelesen · 1 Unterauftrag',
      '<ul><li>src/parse.ts · Zeilen 14–19</li><li>tests/parse.test.ts · Zeilen 1–30</li></ul>' +
        block(
          'sub',
          'Unterauftrag „Reproduktion“ · beendet · 8 s',
          '<p>Auftrag war, das Beispiel mit einer leeren Spalte zu prüfen. Aus drei Eingabefeldern wurden zwei Werte.</p>'
        )
    ),
    block(
      'failure',
      '<span class="warnText">Erster Test fehlgeschlagen</span> · Exit 1',
      '<pre>npm test -- parse.test.ts\nFAIL parse.test.ts:12\nErwartet  ["A", "", "C"]\nErhalten  ["A", "C"]</pre><p>Ordner · Import-Demo</p>'
    ),
    '<div class="row"><h2 class="grow">Eine Datei geändert</h2><small>Arbeitsbaum gegen HEAD · Demo</small></div>',
    patchPreview(),
    block('code', 'Vereinfachtes Codebeispiel', codePreview()),
    s.review === 'waiting' ? '' : reviewStep()
  ].join('')
}
function sampleChart() {
  const rows = [...feedbackRows].sort((a, b) =>
    s.sampleSort === 'count' ? b[1] - a[1] : a[0].localeCompare(b[0], 'de')
  )
  return (
    '<section class="sampleChart"><div class="row"><h2 class="grow">18 Rückmeldungen</h2><div class="segments">' +
    btn('workGraph', 'Diagramm', s.table ? 'quiet' : 'active') +
    btn('workTable', 'Tabelle', s.table ? 'active' : 'quiet') +
    '</div></div>' +
    (s.table
      ? '<div class="tableScroll" tabindex="0"><table><caption>Rückmeldungen je Thema · Pilotwoche 1</caption><thead><tr><th>' +
        btn('workSort:name', 'Thema' + (s.sampleSort === 'name' ? ' ↑' : ''), 'quiet') +
        '</th><th>' +
        btn('workSort:count', 'Anzahl' + (s.sampleSort === 'count' ? ' ↓' : ''), 'quiet') +
        '</th><th>Aufgabe</th></tr></thead><tbody>' +
        rows
          .map(
            (r) =>
              '<tr><th scope="row">' +
              btn('workRow:' + feedbackRows.indexOf(r), r[0], 'quiet') +
              '</th><td>' +
              r[1] +
              '</td><td>' +
              r[2] +
              '</td></tr>'
          )
          .join('') +
        '</tbody></table></div>'
      : '<div class="bars">' +
        rows
          .map((r) =>
            btn(
              'workRow:' + feedbackRows.indexOf(r),
              '<span>' +
                r[0] +
                '</span><span class="barTrack" aria-hidden="true"><i style="width:' +
                (r[1] / 8) * 100 +
                '%"></i></span><strong>' +
                r[1] +
                '</strong>',
              'quiet'
            )
          )
          .join('') +
        '</div>') +
    '<div class="row"><small class="grow">Auswahl öffnet den Beleg · Beispieldaten</small>' +
    btn('workCSV', 'CSV exportieren', 'quiet') +
    '</div></section>'
  )
}
function insightTurn() {
  const row = feedbackRows[s.evidence ?? 0]
  return [
    bubble(examples[insightsId].prompt, 'pilot.csv'),
    author('10:12'),
    '<p><strong>Leere Felder führen die Liste an.</strong> 8 von 18 Meldungen betreffen den Import. Eine Person konnte mehrere Meldungen abgeben. ' +
      btn('workRow:0', '[1]', 'quiet citation', 'aria-label="Quelle zur häufigsten Meldung"') +
      '</p>',
    sampleChart(),
    '<section class="sourceQuote" tabindex="-1" aria-label="Ausgewählter Beleg"><small>Quelle ' +
      ((s.evidence ?? 0) + 1) +
      ' · pilot.csv · ' +
      row[0] +
      '</small><blockquote>„' +
      row[3] +
      '“</blockquote>' +
      btn('workQuote', 'Als Kontext übernehmen', 'quiet') +
      '</section>',
    block(
      'media',
      'Interview · Transkriptauszug · 00:42',
      '<p>„Wenn das mittlere Feld leer ist, steht der Preis am falschen Platz.“</p><small>Nur das Transkript lag vor. Die Aufnahme wurde nicht ausgewertet.</small>'
    ),
    block(
      'visual',
      'Bildbeleg · Importvorschau',
      '<figure><svg class="sheetExample" role="img" aria-label="Der Preis 42 steht in der Spalte Ort. Die Spalte Preis ist leer." viewBox="0 0 360 86"><rect width="360" height="86" fill="#13171d"/><path stroke="#45536b" d="M0 40h360M120 0v86M240 0v86"/><g fill="#ebeff5" font-size="14"><text x="12" y="24">Artikel</text><text x="132" y="24">Ort</text><text x="252" y="24">Preis</text><text x="12" y="67">Stuhl</text><text x="132" y="67" fill="#ffa9ac">42</text></g></svg><figcaption>Beispiel · Der Preis steht in der Spalte „Ort“.</figcaption></figure>'
    ),
    '<div class="row"><strong class="grow">Nächster Schritt</strong>' +
      btn('workHandoff', 'Übergabe prüfen', 'primary') +
      '</div><p>Zuerst den Import korrigieren, dann den Pilot wiederholen.</p>'
  ].join('')
}
function nativeDock(i) {
  const gate = i === codingId && s.review === 'waiting' ? reviewStep() : s.quick && !s.quickSent ? questionCard() : ''
  return (
    '<div class="nativeDock"><div class="dockWidth">' +
    btn('workLatest', 'Zum neuesten Beitrag ↓', 'latest', 'hidden') +
    gate +
    composer(i) +
    '</div></div>'
  )
}
function workConversation(i) {
  return (
    '<div class="talk stack workTalk" role="region" aria-label="Gesprächsverlauf">' +
    (i === codingId ? codeTurn() : insightTurn()) +
    (s.handoffs?.[i] ? block('handoff' + i, 'Übergabe lokal vorgemerkt', '<p>' + esc(s.handoffs[i]) + '</p>') : '') +
    '<div class="row followActions">' +
    btn('workCite', 'Antwort zitieren', 'quiet') +
    btn('workRestore', 'Auftrag übernehmen', 'quiet') +
    btn('workContext', 'Kontext', 'quiet') +
    '</div>' +
    (i === codingId && s.queue.length ? '<p role="status">Für danach vorgemerkt · ' + s.queue.length + '</p>' : '') +
    transcript(i) +
    '</div>'
  )
}
function workMenu(i) {
  return pop(
    'Aktionen im Gespräch',
    btn('inlineAsk', 'Rückfrage stellen') +
      btn('workCite', 'Antwort zitieren') +
      btn('workContext', 'Kontext prüfen') +
      btn('workHandoff', 'Übergabe vorbereiten') +
      btn('dayPicker', icon('grid') + 'Komponenten für den Alltag') +
      btn('devBrowser', 'Dev-Browser öffnen')
  )
}
function searchBar() {
  return (
    '<div class="row searchLine"><input class="grow" type="search" data-search aria-label="Im Gespräch suchen" placeholder="Im Gespräch suchen">' +
    btn('workFind', 'Weiter') +
    btn('workSearch', 'Schließen', 'quiet') +
    '<small role="status"></small></div>'
  )
}
function findText() {
  const field = $('[data-search]'),
    query = field.value.trim().toLowerCase()
  const hits = [
    ...document.querySelectorAll(
      '.talk p,.talk summary,.talk h2,.talk h1,.talk blockquote,.talk .prompt,.talk pre,.talk label,.talk li,.talk th,.talk .bars button'
    )
  ].filter((el) => query && el.textContent.toLowerCase().includes(query))
  document.querySelectorAll('.match').forEach((el) => el.classList.remove('match'))
  s.findPos = s.lastQuery === query ? (s.findPos + 1) % Math.max(1, hits.length) : 0
  s.lastQuery = query
  $('.searchLine small').textContent = hits.length ? s.findPos + 1 + ' von ' + hits.length : 'Keine Treffer'
  const hit = hits[s.findPos]
  if (!hit) return
  for (let parent = hit.parentElement; parent; parent = parent.parentElement)
    if (parent.tagName === 'DETAILS') parent.open = true
  hit.classList.add('match')
  hit.scrollIntoView({ block: 'center' })
}
function startTests() {
  const lines = [
    'npm test -- parse.test.ts',
    'Leere Spalte · bestanden',
    'Leerzeichen · bestanden',
    'Drei Spalten · bestanden',
    'Exit 0'
  ]
  s.review = 'running'
  s.paused = false
  s.testLines = [lines[0]]
  const owner = s,
    token = Symbol()
  s.runToken = token
  const timer = setInterval(() => {
    if ((owner !== s && owner !== saved) || owner.review !== 'running' || owner.runToken !== token) {
      clearInterval(timer)
      return
    }
    owner.testLines.push(lines[owner.testLines.length])
    const log = owner === s ? $('#stream') : null,
      scroll = $('.scroll')
    const follow = log && scroll.scrollHeight - scroll.clientHeight - scroll.scrollTop < 30
    if (log && !s.paused) log.textContent = s.testLines.join('\n')
    if (owner.testLines.length === lines.length) {
      clearInterval(timer)
      owner.review = 'finished'
      owner.queue.forEach((text) => owner.chat[codingId].push({ text, reply: 'Für den nächsten Schritt vorgemerkt.' }))
      owner.queue = []
      if (!log && owner === s && s.page === 'session') {
        const button = $('[data-act="selectSession:' + codingId + '"] small')
        if (button) button.innerHTML = sessionWord(codingId)
      }
      if (log && !s.paused) {
        const field = $('.composer textarea'),
          writing = document.activeElement === field
        const caret = field.selectionStart
        render(true)
        if (writing) {
          $('.composer textarea').focus({ preventScroll: true })
          $('.composer textarea').setSelectionRange(caret, caret)
        }
        notice('Testlauf abgeschlossen · 3 bestanden')
      } else if (log) notice('Testlauf beendet · Anzeige pausiert')
    }
    if (follow && !s.paused) $('.scroll').scrollTop = $('.scroll').scrollHeight
  }, 1400)
}
function workAction(a, arg) {
  const i = currentSession()
  if (a === 'workLatest') {
    const list = $('.scroll')
    list.scrollTop = list.scrollHeight
    list.focus({ preventScroll: true })
    return
  }
  if (a === 'workFind') return findText()
  if (a === 'workSearch') {
    s.searching = !s.searching
    s.lastQuery = null
    render(true)
    $(s.searching ? '[data-search]' : '[data-act=workSearch]')?.focus()
    return
  }
  if (a === 'workFile')
    return pop(
      arg,
      '<small>Lokaler Beispieldatensatz · nur Vorschau</small><pre>' +
        esc(i === codingId ? 'Artikel,Ort,Preis\nStuhl,,42' : csv()) +
        '</pre>'
    )
  if (a === 'workContext')
    return pop(
      'Kontext des Auftrags',
      '<p>Claude · Simulation</p><strong>Ausdrücklich angehängt</strong><p>' +
        (i === codingId ? 'beispiel.csv' : 'pilot.csv') +
        '</p><strong>Zusätzlich ausgewertet</strong><p>' +
        (i === codingId ? 'src/parse.ts und tests/parse.test.ts' : 'Transkript, Auszug ab 00:42') +
        '</p><small>Eine aktuelle Kontextbelegung ist für dieses Beispiel nicht verfügbar.</small>'
    )
  if (a === 'workCopy') {
    const fallback = () => pop('Code zum Kopieren', '<pre>' + esc(sampleCode) + '</pre>')
    if (!navigator.clipboard) return fallback()
    return navigator.clipboard
      .writeText(sampleCode)
      .then(() => notice('Code kopiert'))
      .catch(fallback)
  }
  if (a === 'workCSV') {
    const url = URL.createObjectURL(new Blob([csv()], { type: 'text/csv;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url
    link.download = 'pilot-beispiel.csv'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return
  }
  if (['workCite', 'workLine', 'workRow', 'workQuote', 'workRestore'].includes(a)) {
    if (a === 'workRow') {
      s.evidence = Number(arg)
      render(true)
      $('.sourceQuote').focus({ preventScroll: true })
      $('.sourceQuote').scrollIntoView({ block: 'nearest' })
      return
    }
    const topic =
      a === 'workLine'
        ? 'parse.ts · Zeile 18'
        : a === 'workQuote'
          ? 'pilot.csv · ' + feedbackRows[s.evidence ?? 0][0]
          : a === 'workRestore'
            ? 'Früherer Auftrag'
            : i === codingId
              ? 'CSV-Import · Fehlerursache'
              : 'Pilot · Auswertung'
    const key = 'ref' + i + topic
    s.contexts[i] = { topic, kind: 'ask', key }
    if (!s[key])
      s[key] =
        a === 'workRestore'
          ? examples[i].prompt
          : a === 'workQuote'
            ? feedbackRows[s.evidence ?? 0][3]
            : a === 'workCite'
              ? i === codingId
                ? 'Der Import entfernt leere Spalten.'
                : '8 von 18 Meldungen betreffen den Import.'
              : ''
    render(true)
    $('.composer textarea').focus()
    return
  }
  if (a === 'workHandoff') {
    s.handoffText =
      s.handoffs?.[i] ??
      (i === codingId
        ? 'CSV-Import · ' +
          (s.review === 'finished' ? '3 Tests bestanden.' : 'Testnachweis offen.') +
          ' Build ausstehend.\nNächster Schritt · Felder mit Kommas prüfen.'
        : 'Pilot · 8 von 18 Rückmeldungen betreffen leere Felder.\nQuelle · pilot.csv\nNächster Schritt · Parser korrigieren und erneut testen.')
    return pop(
      'Übergabe prüfen',
      area('handoffText', 'Übergabe') +
        '<small>Nur dieser Text wird lokal vorgemerkt. Keine Nachricht wird verschickt.</small>',
      btn('workSave', 'Lokal vormerken', 'primary')
    )
  }
  if (a === 'workSave' && !s.handoffText.trim()) return notice('Die Übergabe ist leer.')
  if (a === 'workSave') {
    s.handoffs ??= {}
    s.handoffs[i] = s.handoffText
  }
  if (a === 'workTable') s.table = true
  if (a === 'workGraph') s.table = false
  if (a === 'workSort') s.sampleSort = arg
  if (a === 'workApprove' && i === codingId && s.review === 'waiting') {
    startTests()
    render(true)
    $('.scroll').scrollTop = $('.scroll').scrollHeight
    return
  }
  if (a === 'workDeny' && i === codingId && s.review === 'waiting') {
    s.review = 'denied'
    render(true)
    $('.scroll').scrollTop = $('.scroll').scrollHeight
    return
  }
  if (a === 'workAgain' && ['denied', 'stopped'].includes(s.review)) s.review = 'waiting'
  if (a === 'workStop' && s.review === 'running') {
    s.review = 'stopped'
    s.paused = false
    s.queue.forEach((text) => s.chat[codingId].push({ text, reply: 'Nicht gesendet · Lauf unterbrochen.' }))
    s.queue = []
  }
  if (a === 'workPause') {
    s.paused = !s.paused
    if (s.paused) s.frozen = [...s.testLines]
  }
  render(true)
}
function csv() {
  return ['Thema,Anzahl,Aufgabe', ...feedbackRows.map((r) => r.slice(0, 3).join(','))].join('\n')
}
