// Gemeinsame Beispiele für den Katalog und den nativen Chat. Entwürfe bleiben je Session getrennt.
const dailyTools = [
  ['budget', 'Tagesplanung', 'Welche Aufgaben passen in deine Zeit?', 'list'],
  ['scope', 'Auftragsrahmen', 'Was soll ich ändern und was soll bleiben?', 'layers'],
  ['sources', 'Quellenauswahl', 'Welche Belege darf ich heranziehen?', 'book'],
  ['matrix', 'Entscheidungsmatrix', 'Welche Variante passt zu deinen Zielen?', 'settings'],
  ['batch', 'Sammelreview', 'Wie soll ich mit den Vorschlägen umgehen?', 'split'],
  ['bug', 'Fehlerprotokoll', 'Wo weicht das Ergebnis ab?', 'session'],
  ['handoff', 'Übergabe', 'Was braucht die nächste Person?', 'report']
]
const dayTasks = exampleRequests.budget.tasks.map(({ label, minutes }) => [label, minutes])
const sourceFiles = exampleRequests.sources.options.map(({ label, detail }) => [label, detail])
const weights = exampleRequests.matrix.criteria.map((row) => row.label)
const strategies = exampleRequests.matrix.variants.map(({ label, scores }) => [label, ...scores])
const batchRows = exampleRequests.batch.items.map((row) => row.label)
const decisions = ['Übernehmen', 'Zurückstellen', 'Verwerfen']
function freshDay() {
  return {
    ...engineeringDefaults(),
    minutes: String(exampleRequests.budget.minutes),
    task0: true,
    task1: true,
    task2: true,
    order: [0, 1, 2, 3],
    scope: '',
    exclude: '',
    goal: '',
    source0: false,
    source1: false,
    source2: false,
    ...Object.fromEntries(exampleRequests.matrix.criteria.map((row, k) => ['w' + k, row.weight])),
    choice: '',
    row0: '',
    row1: '',
    row2: '',
    platform: 'Windows',
    steps: '',
    expected: '',
    actual: '',
    handoff: '',
    next: '',
    open: '',
    owner: '',
    review: false
  }
}
function dayState() {
  const key = s.page === 'daily' ? 'preview' : currentSession()
  return (s.daily[key] ??= { selected: null, drafts: {} })
}
function toolList(prefix, tools = dailyTools) {
  return (
    '<div class="dailyList">' +
    tools
      .map(([key, title, question, symbol]) =>
        btn(
          prefix + ':' + key,
          icon(symbol) +
            '<span><strong>' +
            title +
            '</strong><small>' +
            question +
            '</small></span><span aria-hidden="true">›</span>',
          'quiet'
        )
      )
      .join('') +
    '</div>'
  )
}
function dayField(d, key, title, hint = '', multi = false) {
  const attr = ' data-day="' + key + '" placeholder="' + hint + '"'
  return (
    '<label class="dayField">' +
    title +
    (multi
      ? '<textarea' + attr + '>' + esc(d[key] ?? '') + '</textarea>'
      : '<input type="text"' + attr + ' value="' + esc(d[key] ?? '') + '">') +
    '</label>'
  )
}
function daySelect(d, key, title, options) {
  return (
    '<label class="daySelect"><span>' +
    title +
    '</span><select data-day="' +
    key +
    '">' +
    options
      .map(
        (v) =>
          '<option value="' +
          esc(v) +
          '" ' +
          (d[key] === v ? 'selected' : '') +
          '>' +
          (v || 'Bitte wählen') +
          '</option>'
      )
      .join('') +
    '</select></label>'
  )
}
function dayCheck(d, key, label, sub) {
  return (
    '<label class="option"><input type="checkbox" data-day="' +
    key +
    '" ' +
    (d[key] ? 'checked' : '') +
    '><span><strong>' +
    label +
    '</strong><small>' +
    sub +
    '</small></span></label>'
  )
}
function dayBudget(d) {
  const minutes = d.order.reduce((sum, k) => sum + (d['task' + k] ? dayTasks[k][1] : 0), 0)
  const left = Number(d.minutes) - minutes
  return (
    daySelect(d, 'minutes', 'Verfügbare Zeit', ['60', '90', '120', '180']) +
    '<div class="row"><strong>' +
    minutes +
    ' von ' +
    d.minutes +
    ' Minuten</strong><span class="push ' +
    (left < 0 ? 'warnText' : 'muted') +
    '">' +
    Math.abs(left) +
    ' Min. ' +
    (left < 0 ? 'zu viel' : 'frei') +
    '</span></div>' +
    progressLine(Math.min(minutes, Number(d.minutes)), Number(d.minutes)) +
    '<div class="choices">' +
    d.order
      .map(
        (k, pos) =>
          '<div class="priority">' +
          dayCheck(d, 'task' + k, dayTasks[k][0], dayTasks[k][1] + ' Min.') +
          [-1, 1]
            .map((delta) =>
              btn(
                'dayMove:' + k + ',' + delta,
                delta === 1 ? '↓' : '↑',
                'quiet',
                'aria-label="' +
                  dayTasks[k][0] +
                  (delta === 1 ? ' nach unten' : ' nach oben') +
                  '" ' +
                  (pos + delta < 0 || pos + delta >= d.order.length ? 'disabled' : '')
              )
            )
            .join('') +
          '</div>'
      )
      .join('') +
    '</div>'
  )
}
function dayScores(d) {
  const sum = weights.reduce((v, _, k) => v + Number(d['w' + k]), 0)
  return strategies
    .map(([name, ...scores]) => ({
      name,
      score: sum ? scores.reduce((a, v, i) => a + v * Number(d['w' + i]), 0) / sum : 0,
      scores
    }))
    .sort((a, b) => b.score - a.score)
}
function dayRanking(d) {
  return dayScores(d)
    .map(
      ({ name, score }) =>
        '<div class="scoreRow"><span>' +
        name +
        '</span><span class="barTrack"><i style="width:' +
        score * 20 +
        '%"></i></span><strong>' +
        score.toFixed(2).replace('.', ',') +
        '</strong></div>'
    )
    .join('')
}
function dayMatrix(d) {
  return (
    '<p>Gewichte von 0 bis 5. Höhere Punktzahlen sind besser.</p>' +
    weights
      .map(
        (label, k) =>
          '<label class="weight">' +
          label +
          '<input type="range" min="0" max="5" data-day="w' +
          k +
          '" value="' +
          d['w' + k] +
          '"><output>' +
          d['w' + k] +
          '</output></label>'
      )
      .join('') +
    '<div class="dailyScores" role="status">' +
    dayRanking(d) +
    '</div><details><summary>Bewertungen nachvollziehen</summary><p>Beispielwerte in der Reihenfolge der Kriterien. Die gewichtete Summe wird durch die Summe der Gewichte geteilt.</p>' +
    strategies.map(([label, ...values]) => '<p>' + label + ' · ' + values.join(' / ') + '</p>').join('') +
    '</details>' +
    daySelect(d, 'choice', 'Meine Wahl', ['', ...strategies.map((row) => row[0])])
  )
}
function dayEditor(key, d) {
  if (getComponent(key)) return componentForm(getComponent(key), d)
  if (Object.hasOwn(engineeringExamples, key)) return engineeringEditor(key, d)
  switch (key) {
    case 'budget':
      return dayBudget(d)
    case 'scope':
      return (
        dayField(d, 'scope', 'Im Auftrag', 'Zum Beispiel den CSV-Import korrigieren', true) +
        dayField(d, 'exclude', 'Unverändert lassen', 'Zum Beispiel Dateiformat und Export') +
        dayField(d, 'goal', 'Fertig, wenn …', 'Woran lässt sich das Ergebnis prüfen?')
      )
    case 'sources':
      return (
        '<p>Nur markierte Ausschnitte werden im Beispiel angefragt. Die Auswahl erteilt keine Dateirechte.</p><div class="choices">' +
        sourceFiles.map(([name, desc], k) => dayCheck(d, 'source' + k, name, desc)).join('') +
        '</div>'
      )
    case 'matrix':
      return dayMatrix(d)
    case 'batch':
      return (
        '<p>Jede Änderung einzeln einordnen. Es werden keine Dateien geschrieben.</p>' +
        batchRows.map((label, k) => daySelect(d, 'row' + k, label, ['', ...decisions])).join('')
      )
    case 'bug':
      return (
        daySelect(d, 'platform', 'System', ['Windows', 'macOS', 'Linux']) +
        dayField(d, 'steps', 'Schritte zum Nachstellen', 'Eine Aktion pro Zeile', true) +
        dayField(d, 'expected', 'Erwartet', 'Zum Beispiel drei Spalten') +
        dayField(d, 'actual', 'Beobachtet', 'Zum Beispiel nur zwei Spalten')
      )
    case 'handoff':
      return (
        dayField(d, 'handoff', 'Bisheriges Ergebnis', 'Was ist erledigt?', true) +
        dayField(d, 'open', 'Offene Punkte (optional)') +
        dayField(d, 'next', 'Nächster Schritt') +
        dayField(d, 'owner', 'Zuständig', 'Name oder Rolle') +
        '<small>Der Agent erhält einen Entwurf. Es wird niemand kontaktiert.</small>'
      )
  }
}
function dayResult(key, d) {
  if (getComponent(key)) {
    const answer = componentAnswer(getComponent(key), d)
    return answer.error
      ? answer
      : { Gegenstand: componentRequest(getComponent(key), d).content.inputs.subject, ...answer.summary }
  }
  if (Object.hasOwn(engineeringExamples, key)) return engineeringResult(key, d)
  const required = {
    scope: ['scope', 'goal'],
    bug: ['steps', 'expected', 'actual'],
    handoff: ['handoff', 'next', 'owner'],
    batch: ['row0', 'row1', 'row2'],
    matrix: ['choice']
  }
  const missing = required[key]?.find((k) => !d[k].trim())
  if (missing) return { error: 'Bitte ergänze diese Angabe.', field: missing }
  switch (key) {
    case 'budget': {
      const tasks = d.order.filter((k) => d['task' + k])
      const used = tasks.reduce((sum, k) => sum + dayTasks[k][1], 0)
      if (!used || used > Number(d.minutes))
        return {
          error: used ? 'Wähle weniger Aufgaben oder erhöhe die Zeit.' : 'Wähle mindestens eine Aufgabe.',
          field: 'minutes'
        }
      return {
        Zeit: d.minutes + ' Minuten',
        Reihenfolge: tasks.map((k, i) => i + 1 + '. ' + dayTasks[k][0]).join('\n'),
        Restzeit: Number(d.minutes) - used + ' Minuten'
      }
    }
    case 'scope':
      return { Auftrag: d.scope, Grenzen: d.exclude || 'Keine angegeben', Abnahme: d.goal }
    case 'sources': {
      const selected = sourceFiles.filter((row, k) => d['source' + k])
      return selected.length
        ? { Quellen: selected.map((row) => row.join(' · ')).join('\n') }
        : { error: 'Wähle mindestens eine Quelle.', field: 'source0' }
    }
    case 'matrix':
      return dayScores(d)[0].score
        ? { Kriterien: weights.map((w, i) => w + ' · ' + d['w' + i]).join('\n'), Auswahl: d.choice }
        : { error: 'Gewichte mindestens ein Kriterium.', field: 'w0' }
    case 'batch':
      return Object.fromEntries(batchRows.map((v, k) => [v, d['row' + k]]))
    case 'bug':
      return { System: d.platform, Schritte: d.steps, Erwartet: d.expected, Beobachtet: d.actual }
    case 'handoff':
      return { Ergebnis: d.handoff, ...(d.open.trim() ? { Offen: d.open } : {}), Aufgabe: d.next, Zuständig: d.owner }
  }
}
function dayPanel() {
  const state = dayState(),
    key = state.selected
  if (!key) return ''
  const definition = getComponent(key)
  const [, title, question] = definition
    ? [key, esc(definition.title), 'Version ' + definition.version + ' · ' + definition.id]
    : [...dailyTools, ...engineeringTools].find((row) => row[0] === key)
  const d = state.drafts[key],
    preview = s.page === 'daily'
  const content = d.review
    ? '<dl>' +
      Object.entries(dayResult(key, d))
        .map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>')
        .join('') +
      '</dl>' +
      dayExample(key, d)
    : dayEditor(key, d)
  return (
    '<section class="inlineFlow dayTool"><div class="flowHead row"><strong class="grow">' +
    title +
    '</strong>' +
    btn('dayClose', preview ? 'Zurück zu Komponenten' : 'Einklappen', 'quiet') +
    '</div><div class="flowContent"><h2 tabindex="-1">' +
    (d.review ? (preview ? 'Beispielantwort' : 'Antwort an ' + examples[currentSession()].title) : question) +
    '</h2>' +
    content +
    (definition
      ? '<div class="row">' +
        btn('kitVersion', 'Neue Version', 'quiet') +
        btn('kitExport', 'Definition exportieren', 'quiet') +
        '</div>'
      : '') +
    '<p class="flowError" role="alert"></p></div><div class="actions">' +
    (d.review
      ? btn('dayEdit', 'Ändern') +
        btn(preview ? 'dayClose' : 'daySend', preview ? 'Zurück zum Katalog' : 'Antwort senden', 'primary push')
      : btn('dayPicker', 'Wechseln', 'quiet') + btn('dayPreview', 'Antwort prüfen', 'primary push')) +
    '</div></section>'
  )
}
function dayInput(el) {
  const state = dayState(),
    d = state.drafts[state.selected]
  d[el.dataset.day] = el.type === 'checkbox' ? el.checked : el.value
  $('.dayTool .flowError').textContent = ''
  if (state.selected === 'database' && el.dataset.day === 'fieldName') $('#sqlPreview').innerHTML = migrationPreview(d)
  if (el.type === 'range') {
    el.nextElementSibling.value = el.value
    $('.dailyScores').innerHTML = dayRanking(d)
  } else if (
    state.selected === 'budget' ||
    ['columnType', 'mandatory', 'strategy', 'attempts', 'pause', 'guest_raw', 'root'].includes(el.dataset.day)
  ) {
    const focus = el.dataset.day
    render(true)
    document.querySelector('[data-day="' + focus + '"]').focus({ preventScroll: true })
  }
}
function dayAction(a, arg) {
  if (a === 'dayPicker')
    return pop(
      'Werkzeug auswählen',
      componentMenu('dayChoose') +
        '<h2>Entwicklung und Architektur</h2>' +
        toolList('dayChoose', engineeringTools) +
        '<h2>Im Arbeitsalltag</h2>' +
        toolList('dayChoose')
    )
  if (a === 'dayPreviewTool') {
    s.page = 'daily'
    s.focus = false
    s.showChat = false
  }
  const state = dayState()
  if (a === 'dayChoose' || a === 'dayPreviewTool') {
    state.selected = arg
    state.drafts[arg] ??= freshDay()
  }
  const key = state.selected,
    d = state.drafts[key]
  if (a === 'dayCopy') {
    const value = JSON.stringify(quickRequest(key, d), null, 2)
    const fallback = () => pop('Argumente zum Kopieren', data(quickRequest(key, d)))
    if (!navigator.clipboard) return fallback()
    return navigator.clipboard
      .writeText(value)
      .then(() => notice('MCP-Argumente kopiert'))
      .catch(fallback)
  }
  if (a === 'dayMove') {
    const [k, step] = arg.split(',').map(Number),
      pos = d.order.indexOf(k)
    d.order.splice(pos, 1)
    d.order.splice(pos + step, 0, k)
    render(true)
    const next = document.querySelector('[data-act="dayMove:' + k + ',' + step + '"]')
    if (next.disabled) document.querySelector('[data-act="dayMove:' + k + ',' + -step + '"]').focus()
    else next.focus()
    return
  }
  if (a === 'dayEdit') d.review = false
  if (a === 'dayPreview') {
    const result = dayResult(key, d)
    if (result.error) {
      const field = document.querySelector('[data-day="' + result.field + '"]')
      $('.dayTool .flowError').textContent = result.error
      field.focus()
      return
    }
    d.review = true
  }
  if (a === 'daySend' && d.review && inConversation()) {
    const data = dayResult(key, d)
    if (data.error) return
    const title = getComponent(key)?.title || [...dailyTools, ...engineeringTools].find((t) => t[0] === key)[1]
    const payload = dayAnswer(key, d)
    s.chat[currentSession()].push({
      text:
        title +
        '\n' +
        Object.entries(data)
          .map(([k, v]) => k + ' · ' + v)
          .join('\n'),
      reply: 'Auswahl erhalten · Simulation',
      payload
    })
    delete state.drafts[key]
    state.selected = null
  }
  if (a === 'dayClose') {
    if (s.page === 'daily') s.page = 'templates'
    state.selected = null
  }
  render(s.page !== 'templates')
  const target = $('.dayTool h2') || [...document.querySelectorAll('.talk .prompt')].at(-1) || $('article h1')
  if (target) {
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: 'nearest' })
  }
}
