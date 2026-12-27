// Die Beispieldaten sind lokal bekannt. Erst am Ende geht die Auswahl an die simulierte Session.
const prompts = [
  [
    'Zielgruppe',
    'Wer erhält die erste Version?',
    'Die Zielgruppe bestimmt, ob wir eine Pilotdauer oder einen Starttag brauchen.',
    [
      ['Pilotteam', 'Fünf Personen testen zuerst. Der breite Start verschiebt sich.'],
      ['Alle Nutzer', 'Alle können sofort starten. Fehler betreffen das ganze Team.']
    ],
    'Das Pilotteam begrenzt die Folgen eines Fehlers. Bei einem festen öffentlichen Termin kann der direkte Start sinnvoller sein.'
  ],
  [
    'Rückmeldungen',
    'Wie sammeln wir Probleme?',
    'Wähle, wie schnell das Team auf Rückmeldungen reagieren soll.',
    [
      ['Agent Inbox', 'Direkte Zuordnung zur Session, dafür mehr einzelne Hinweise.'],
      ['Wöchentliches Review', 'Weniger Unterbrechungen, dringende Fehler können länger warten.']
    ],
    'Ein eigener Eingang hilft, frühe Fehler schnell zuzuordnen.'
  ],
  [
    'Pilotdauer',
    'Wie lange soll der Pilot laufen?',
    'Du hast das Pilotteam gewählt. Nach dem Test entscheidet ihr über die Freigabe.',
    [
      ['Eine Woche', 'Frühe Auswertung, kleinere Stichprobe.'],
      ['Zwei Wochen', 'Mehr Beobachtungen, späterer Start.']
    ],
    'Für fünf Personen reicht eine erste Woche, wenn ihr bei Bedarf verlängern könnt.'
  ],
  [
    'Starttag',
    'Wann soll die Veröffentlichung starten?',
    'Du hast alle Nutzer gewählt. Der Wochentag beeinflusst die verfügbare Unterstützung.',
    [
      ['Montag', 'Das Team kann die ganze Woche reagieren.'],
      ['Freitag', 'Mehr Vorbereitungszeit, weniger Unterstützung am Wochenende.']
    ],
    'Am Montag ist das ganze Team erreichbar.'
  ]
]
function newGuide() {
  return { page: 0, answers: {}, deferred: [], recheck: [], own: {}, research: {} }
}
const route = () => [0, 1, ...(Number.isInteger(s.guide.answers[0]) ? [s.guide.answers[0] + 2] : [])]
const answered = (i) => s.guide.answers[i] != null && !s.guide.recheck.includes(i) && !s.guide.deferred.includes(i)
const picked = (i) => (s.guide.answers[i] === 'own' ? s.guide.own[i] : prompts[i][3][s.guide.answers[i]]?.[0])
function progressLine(n, total) {
  return '<div class="meter" aria-hidden="true"><span style="width:' + (100 * n) / total + '%"></span></div>'
}
function guideData() {
  const out = {}
  route().forEach((i) => {
    if (!answered(i)) return
    out[['zielgruppe', 'feedback', 'pilotdauer', 'starttag'][i]] = picked(i)
    if (s['note' + i]?.trim()) out['kommentar' + (i + 1)] = s['note' + i].trim()
  })
  return out
}
function guideSelect(i, value) {
  const g = s.guide
  if (i === 0 && value !== g.answers[0]) {
    const branch = Number.isInteger(value) ? value + 2 : null
    g.recheck = branch !== null && g.answers[branch] != null ? [branch] : []
  }
  g.answers[i] = value
  g.deferred = g.deferred.filter((n) => n !== i)
  g.recheck = g.recheck.filter((n) => n !== i)
}
function guideInput(el) {
  const i = Number(el.name.slice(4))
  guideSelect(i, Number(el.value))
  render(true)
  document.querySelector('[name="' + el.name + '"]:checked')?.focus({ preventScroll: true })
}
function guideOverview() {
  const g = s.guide,
    list = route()
  const ready = list.every(answered)
  return (
    header(
      ready ? 'Sind deine Antworten vollständig?' : 'Was ist noch offen?',
      ready
        ? 'Prüfe die Folgen deiner Auswahl. Nur die hier gezeigten Antworten und Kommentare werden gesendet.'
        : 'Du kannst jede Frage direkt öffnen. Zurückgestellte Fragen bleiben offen.',
      '<div class="eyebrow">Release planen · Übersicht</div>'
    ) +
    '<div class="flowList">' +
    list
      .map(
        (i) =>
          '<div class="flowRow"><div class="grow"><small>' +
          prompts[i][0] +
          '</small><h2>' +
          esc(g.deferred.includes(i) ? 'Zurückgestellt' : (picked(i) ?? 'Offen')) +
          '</h2>' +
          (g.recheck.includes(i) ? '<p class="warnText">Frühere Auswahl erneut prüfen</p>' : '') +
          (answered(i) && Number.isInteger(g.answers[i]) ? '<p>' + prompts[i][3][g.answers[i]][1] + '</p>' : '') +
          (s['note' + i] ? '<p>Kommentar · ' + esc(s['note' + i]) + '</p>' : '') +
          '</div>' +
          btn('guideEdit:' + i, answered(i) ? 'Ändern' : 'Prüfen') +
          '</div>'
      )
      .join('') +
    '</div>' +
    (g.answers[0] == null ? '<p>Die Terminfrage folgt, sobald die Zielgruppe feststeht.</p>' : '') +
    (g.answers[0] === 'own'
      ? '<p>Deine eigene Zielgruppe geht als Freitext an den Agenten. Die Terminfrage entfällt in diesem Beispiel.</p>'
      : '') +
    '<div>' +
    btn('guideAll', 'Sichtbare Empfehlungen übernehmen') +
    '</div>'
  )
}
function grill() {
  const g = s.guide,
    i = g.page,
    list = route()
  if (i === -1) return guideOverview()
  const [, title, reason, choices, why] = prompts[i]
  return (
    '<div class="row"><strong class="eyebrow">Grilling · ' +
    list.filter(answered).length +
    ' beantwortet</strong>' +
    btn('guideMap', 'Übersicht', 'push') +
    '</div>' +
    '<div class="stepStrip">' +
    list
      .map((k, pos) =>
        btn(
          'guideEdit:' + k,
          pos + 1 + ' · ' + prompts[k][0] + (answered(k) ? ' ✓' : ''),
          i === k ? 'active' : 'quiet',
          'aria-label="' +
            prompts[k][0] +
            (answered(k) ? ', beantwortet' : ', offen') +
            '"' +
            (i === k ? ' aria-current="step"' : '')
        )
      )
      .join('') +
    '</div>' +
    header(title, reason) +
    (g.recheck.includes(i)
      ? '<p class="warnText">Du bist zu einem früheren Zweig zurückgekehrt. Bitte prüfe die Auswahl erneut.</p>'
      : '') +
    '<div class="choices" role="radiogroup" aria-label="' +
    title +
    '">' +
    choices
      .map(
        ([label, desc], k) =>
          '<label class="option"><input type="radio" data-flow="guide" name="step' +
          i +
          '" value="' +
          k +
          '" ' +
          (g.answers[i] === k ? 'checked' : '') +
          '><span><strong>' +
          label +
          '</strong>' +
          (k === 0 ? '<span class="rec">Empfohlen</span>' : '') +
          '<small>' +
          desc +
          '</small></span></label>'
      )
      .join('') +
    (g.answers[i] === 'own'
      ? '<div class="flowRow"><strong>Eigene Antwort</strong><span>' + esc(g.own[i]) + '</span></div>'
      : '') +
    '</div>' +
    '<details><summary>Warum diese Empfehlung?</summary><p>' +
    why +
    '</p>' +
    btn('guideAsk', 'Hintergrund bei der Session anfragen …', 'quiet') +
    '</details>' +
    (g.research[i]
      ? '<div class="flowList"><small>Antwort der Produktplanung · Simulation</small><p>' + g.research[i] + '</p></div>'
      : '') +
    '<div class="row noteRow">' +
    noteControl(i) +
    btn('guideOwn', g.answers[i] === 'own' ? 'Antwort bearbeiten' : 'Eigene Antwort', 'quiet') +
    '</div>' +
    '<p class="flowError" role="alert"></p>'
  )
}
function guideFooter() {
  const g = s.guide,
    list = route(),
    i = g.page,
    prev = list.indexOf(i) - 1
  if (i === -1)
    return (
      (inConversation() ? '' : btn('later', 'Pausieren', 'quiet')) +
      btn('decline', 'Ablehnen', 'quiet') +
      '<span class="push"></span>' +
      (list.every(answered)
        ? btn('guideSend', 'An Produktplanung senden', 'primary')
        : btn('guideEdit:' + list.find((n) => !answered(n)), 'Offene Frage prüfen', 'primary'))
    )
  return (
    (prev >= 0
      ? btn('guideEdit:' + list[prev], 'Zurück')
      : inConversation()
        ? ''
        : btn('later', 'Pausieren', 'quiet')) +
    btn('guideSkip', 'Überspringen', 'quiet', 'title="Frage später klären"') +
    '<span class="push tiny muted">Entwurf · nur lokal</span>' +
    btn('guideNext', i === list.at(-1) ? 'Auswahl prüfen' : 'Weiter', 'primary')
  )
}
function guideAction(a, n) {
  const g = s.guide,
    i = g.page,
    list = route()
  const move = () => {
    g.page = list[list.indexOf(i) + 1] ?? -1
  }
  if (a === 'guideAsk')
    return pop(
      'Hintergrund anfragen?',
      '<p>Die Produktplanung erhält nur die Frage. Dein Entwurf und deine Kommentare bleiben lokal.</p><strong>' +
        prompts[i][1] +
        '</strong>',
      btn('guideResearch', 'Frage senden', 'primary')
    )
  if (a === 'guideResearch') {
    const reply = [
      'Im Beispiel stehen fünf Testpersonen bereit. Ein fester Veröffentlichungstermin ist noch nicht vereinbart.',
      'Die Inbox wird werktags geprüft. Das gemeinsame Review findet jeden Donnerstag statt.',
      'Alle fünf Pilotnutzer können in der ersten Woche testen. Zwei sind in der zweiten Woche abwesend.',
      'Das Team bietet am Wochenende keinen regulären Support.'
    ][i]
    g.research[i] = reply
    s.chat[0].push({ text: prompts[i][1], reply })
  }
  if (a === 'guideMap') g.page = -1
  if (a === 'guideEdit') g.page = n
  if (a === 'guideOwn') {
    s.customNote = g.own[i] || ''
    return pop('Eigene Antwort', area('customNote', prompts[i][1]), btn('guideSave', 'Übernehmen', 'primary'))
  }
  if (a === 'guideSave') {
    if (!s.customNote.trim()) return guideAction('guideOwn')
    g.own[i] = s.customNote.trim()
    guideSelect(i, 'own')
  }
  if (a === 'guideSkip') {
    if (!g.deferred.includes(i)) g.deferred.push(i)
    move()
  }
  if (a === 'guideNext') {
    if (g.answers[i] == null) return flowError('Wähle eine Antwort oder überspringe die Frage.')
    g.deferred = g.deferred.filter((k) => k !== i)
    g.recheck = g.recheck.filter((k) => k !== i)
    move()
  }
  if (a === 'guideAll' && list.some((k) => g.answers[k] != null && g.answers[k] !== 0))
    return pop(
      'Auswahl ersetzen?',
      'Abweichende Antworten der sichtbaren Fragen werden ersetzt. Kommentare bleiben erhalten.',
      btn('guideReplace', 'Ersetzen', 'primary')
    )
  if (a === 'guideAll' || a === 'guideReplace') {
    for (const k of list) if (route().includes(k)) guideSelect(k, 0)
  }
  if (a === 'guideSend' && i === -1 && list.every(answered)) return complete('Beantwortet', guideData())
  s.editor = null
  render()
}
function flowError(message) {
  const line = $('.flowError')
  line.textContent = message
  line.scrollIntoView({ block: 'nearest' })
  $('article input,article textarea')?.focus({ preventScroll: true })
}
