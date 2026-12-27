// Bewertung und Versuche bleiben im Speicher der Simulation.
const tasks = [
  {
    topic: 'Zustellung',
    title: 'Ein MCP-Warteaufruf endet ohne Antwort. Was ist passiert?',
    choices: ['Die Frage ist abgelehnt.', 'Der Agent hat noch kein Ergebnis.', 'Die Empfehlung ist bestätigt.'],
    key: [1],
    hint: 'Frage und Transport haben unterschiedliche Fristen.',
    why: 'Ein abgelaufener Warteaufruf lässt die Entscheidung offen. Nur eine explizite Antwort oder der Ablauf der Frage ändert ihren Status.'
  },
  {
    topic: 'Datenschutz',
    title: 'Was bleibt ohne Live-Freigabe im lokalen Entwurf?',
    choices: ['Eine Variante auswählen', 'Antworten senden', 'Einen Kommentar tippen'],
    key: [0, 2],
    hint: 'Achte auf den Unterschied zwischen Bearbeiten und Senden.',
    why: 'Die Auswahl und der Kommentar gehören zum Entwurf. Erst der Versand übermittelt die bestätigten Daten.'
  },
  {
    topic: 'Status',
    title:
      'Drei Fragen sind offen. Eine wird beantwortet, dazu kommen zwei Berichte ohne Antwortpflicht. Was zeigt der Zähler?',
    key: '2',
    type: 'number',
    hint: 'Welche Einträge brauchen eine Entscheidung?',
    why: 'Zwei Fragen bleiben offen. Reine Berichte erhöhen den Zähler nicht.'
  },
  {
    topic: 'Codeprüfung',
    title: 'Welches Protokoll verbindet den Agenten mit dem Interaktionsserver?',
    key: 'MCP',
    type: 'text',
    hint: 'Gesucht ist die Abkürzung mit drei Buchstaben.',
    why: 'MCP steht für Model Context Protocol. Die Schnittstelle transportiert Anfragen und Ergebnisse.'
  }
]
function newQuiz() {
  return { stage: 'start', mode: 'learn', order: tasks.map((_, i) => i), pos: 0, answers: {}, marks: [], history: [] }
}
const quizCorrect = (q, i) => {
  const value = q.answers[i],
    key = tasks[i].key
  if (Array.isArray(key)) return value?.length === key.length && key.every((k) => value.includes(k))
  return tasks[i].type === 'number'
    ? String(value || '').trim() !== '' && Number(value) === Number(key)
    : value?.trim().toUpperCase() === key
}
const quizAnswered = (q, i) => Boolean(tasks[i].choices ? q.answers[i]?.length : q.answers[i]?.trim())
function quizText(i, value) {
  return tasks[i].choices ? value.map((k) => tasks[i].choices[k]).join(' · ') : value
}
function quizInput(el) {
  const q = s.quiz,
    i = q.order[q.pos]
  q.answers[i] = tasks[i].choices
    ? Array.from(document.querySelectorAll('[name=pick]:checked'), (x) => Number(x.value))
    : el.value
  if ($('.flowError')) $('.flowError').textContent = ''
}
function quizFeedback(q, i) {
  const ok = quizCorrect(q, i)
  return (
    '<section class="flowList feedback"><strong>' +
    (ok ? 'Richtig · 1 Punkt' : 'Noch nicht richtig · 0 Punkte') +
    '</strong><p>Deine Antwort · ' +
    esc(quizText(i, q.answers[i])) +
    '</p>' +
    (!ok ? '<p>Lösung · ' + esc(quizText(i, tasks[i].key)) + '</p>' : '') +
    '<p>' +
    tasks[i].why +
    '</p></section>'
  )
}
function quizPage() {
  const q = s.quiz,
    i = q.order[q.pos],
    t = tasks[i],
    learn = q.mode === 'learn'
  if (q.stage === 'start')
    return (
      header(
        'Wie möchtest du üben?',
        'Vier Aufgaben zu Entscheidungen in Minimap. Ein Punkt je vollständig richtiger Antwort. Deine Antworten bleiben lokal.',
        '<div class="eyebrow">Quiz · Agentenwissen</div>'
      ) +
      '<div class="flowList">' +
      [
        ['learn', 'Lernen', 'Nach jeder Frage erhältst du eine Erklärung. Hinweise kosten keine Punkte.'],
        ['test', 'Selbsttest', 'Du kannst Antworten ändern und markieren. Lösungen siehst du erst nach der Abgabe.']
      ]
        .map(([key, title, desc]) =>
          btn(
            'quizMode:' + (key === 'learn' ? 0 : 1),
            '<strong>' + title + '</strong><small>' + desc + '</small>',
            'modeChoice ' + (q.mode === key ? 'active' : ''),
            'aria-pressed="' + (q.mode === key) + '"'
          )
        )
        .join('') +
      '</div><p>Ab drei von vier Punkten ist das Lernziel erreicht.</p>' +
      attempts(q)
    )
  if (q.stage === 'result') {
    const last = q.history.at(-1)
    return (
      header(
        last.score + ' von ' + last.total + ' Punkten',
        last.total !== tasks.length
          ? 'Wiederholung · Dieser Versuch umfasst nur frühere Fehler.'
          : last.score >= 3
            ? 'Lernziel erreicht.'
            : 'Wiederhole die Aufgaben, bei denen du unsicher warst.',
        '<div class="eyebrow">Auswertung · Versuch ' + q.history.length + '</div>'
      ) +
      progressLine(last.score, last.total) +
      '<div class="flowList">' +
      q.order
        .map(
          (k) =>
            '<details ' +
            (!quizCorrect(q, k) && k === q.order.find((id) => !quizCorrect(q, id)) ? 'open' : '') +
            '><summary>' +
            tasks[k].topic +
            ' · ' +
            (quizCorrect(q, k) ? 'Richtig' : 'Noch üben') +
            '</summary><h3>' +
            tasks[k].title +
            '</h3>' +
            quizFeedback(q, k) +
            '</details>'
        )
        .join('') +
      '</div>' +
      attempts(q) +
      (last.shared ? '<p>Gesamtpunktzahl mit Onboarding geteilt · Simulation</p>' : '')
    )
  }
  if (q.stage === 'review')
    return (
      header('Antworten prüfen', 'Markierte Fragen kannst du vor der Abgabe erneut öffnen.') +
      '<div class="flowList">' +
      q.order
        .map(
          (k) =>
            '<div class="flowRow"><div class="grow"><small>' +
            tasks[k].topic +
            (q.marks.includes(k) ? ' · Markiert' : '') +
            '</small><h3>' +
            esc(quizText(k, q.answers[k])) +
            '</h3></div>' +
            btn('quizEdit:' + k, 'Ändern') +
            '</div>'
        )
        .join('') +
      '</div>'
    )
  const lead =
    '<div class="row"><strong class="eyebrow">' +
    (learn ? 'Lernen' : 'Selbsttest') +
    ' · ' +
    (q.pos + 1) +
    ' von ' +
    q.order.length +
    '</strong><small class="push">' +
    t.topic +
    '</small></div>' +
    progressLine(q.pos + (q.stage === 'feedback' ? 1 : 0), q.order.length)
  const many = t.choices && t.key.length > 1
  const inputs = t.choices
    ? '<div role="group" aria-labelledby="task" class="choices">' +
      t.choices
        .map(
          (label, k) =>
            '<label class="option"><input data-flow="quiz" name="pick" type="' +
            (many ? 'checkbox' : 'radio') +
            '" value="' +
            k +
            '" ' +
            (q.answers[i]?.includes(k) ? 'checked' : '') +
            '>' +
            label +
            '</label>'
        )
        .join('') +
      '</div>'
    : '<label class="stack">' +
      (t.type === 'number' ? 'Anzahl' : 'Abkürzung') +
      '<input data-flow="quiz" type="' +
      t.type +
      '" value="' +
      esc(q.answers[i] || '') +
      '"></label>'
  return (
    lead +
    '<h1 id="task" tabindex="-1">' +
    t.title +
    '</h1>' +
    (q.stage === 'feedback'
      ? quizFeedback(q, i)
      : '<p>' +
        (many ? 'Wähle alle zutreffenden Antworten.' : t.choices ? 'Wähle eine Antwort.' : 'Trage deine Antwort ein.') +
        '</p>' +
        inputs +
        (learn
          ? '<details><summary>Hinweis anzeigen</summary><p>' + t.hint + '</p></details>'
          : '<div>' +
            btn('quizMark', q.marks.includes(i) ? 'Markierung entfernen' : 'Für später markieren', 'quiet') +
            '</div>') +
        '<p class="flowError" role="alert"></p>')
  )
}
function attempts(q) {
  return q.history.length
    ? '<details><summary>Versuche (' +
        q.history.length +
        ')</summary>' +
        q.history
          .map((v, k) => '<p>' + (k + 1) + '. ' + v.mode + ' · ' + v.score + ' von ' + v.total + ' Punkten</p>')
          .join('') +
        '</details>'
    : ''
}
function quizFooter() {
  const q = s.quiz
  if (q.stage === 'start') return '<small>Nur lokal</small>' + btn('quizStart', 'Quiz starten', 'primary push')
  if (q.stage === 'review') return btn('quizBack', 'Zurück') + btn('quizFinish', 'Lokal auswerten', 'primary push')
  if (q.stage === 'result')
    return (
      btn('quizReset', 'Neues Quiz', 'quiet') +
      (q.history.at(-1).shared ? '' : btn('quizShare', 'Ergebnis teilen …', 'quiet')) +
      (q.history.at(-1).score < q.order.length ? btn('quizRetry', 'Fehler wiederholen', 'primary push') : '')
    )
  return (
    (q.mode === 'test' && (q.pos > 0 || q.edit) ? btn('quizBack', 'Zurück') : '') +
    btn(
      'quizNext',
      q.mode === 'learn' && q.stage === 'ask'
        ? 'Antwort prüfen'
        : q.edit
          ? 'Zur Übersicht'
          : q.pos === q.order.length - 1
            ? q.mode === 'test'
              ? 'Zur Übersicht'
              : 'Auswertung'
            : 'Weiter',
      'primary push'
    )
  )
}
function quizAction(a, n) {
  const q = s.quiz,
    i = q.order[q.pos]
  if (a === 'quizMode') {
    q.mode = n ? 'test' : 'learn'
    render(true)
    return
  }
  if (a === 'quizStart') q.stage = 'ask'
  if (a === 'quizBack') {
    if (q.edit) {
      q.edit = false
      q.stage = 'review'
    } else {
      if (q.stage !== 'review') q.pos--
      q.stage = 'ask'
    }
  }
  if (a === 'quizMark') {
    q.marks = q.marks.includes(i) ? q.marks.filter((k) => k !== i) : [...q.marks, i]
    render(true)
    return
  }
  if (a === 'quizEdit') {
    q.pos = q.order.indexOf(n)
    q.stage = 'ask'
    q.edit = true
  }
  if (a === 'quizNext') {
    if (!quizAnswered(q, i)) return flowError('Beantworte die Frage, um fortzufahren.')
    if (q.mode === 'learn' && q.stage === 'ask') q.stage = 'feedback'
    else if (q.edit) {
      q.edit = false
      q.stage = 'review'
    } else if (q.pos + 1 < q.order.length) {
      q.pos++
      q.stage = 'ask'
    } else if (q.mode === 'test') q.stage = 'review'
    else a = 'quizFinish'
  }
  if (a === 'quizFinish') {
    q.stage = 'result'
    q.history.push({
      mode: q.mode === 'learn' ? 'Lernen' : 'Selbsttest',
      total: q.order.length,
      score: q.order.filter((k) => quizCorrect(q, k)).length,
      answers: q.answers
    })
  }
  if (a === 'quizRetry' || a === 'quizReset') {
    s.quiz = { ...newQuiz(), history: q.history }
    if (a === 'quizRetry') {
      s.quiz.order = q.order.filter((k) => !quizCorrect(q, k))
      s.quiz.stage = 'ask'
    }
  }
  if (a === 'quizShare') {
    const r = q.history.at(-1)
    return pop(
      'Punktzahl mit Onboarding teilen?',
      '<p>Versuch ' +
        q.history.length +
        ' · ' +
        r.score +
        ' von ' +
        r.total +
        ' Punkten. Einzelantworten bleiben lokal.</p>',
      btn('quizShared', 'Punktzahl senden', 'primary')
    )
  }
  if (a === 'quizShared') {
    const r = q.history.at(-1)
    r.shared = true
    s.chat[4].push({ text: 'Quiz · ' + r.score + ' von ' + r.total + ' Punkten', reply: 'Ergebnis erhalten.' })
  }
  render()
}
