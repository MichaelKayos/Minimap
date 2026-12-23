// Im Chat wird dieselbe Fachansicht mit demselben Entwurf wie im Bereich Entscheidungen verwendet.
function inConversation() {
  return s.page === 'session' && s.term && !examples[currentSession()].terminal
}
function nativeSession() {
  const i = currentSession()
  if (s.work) return workConversation(i)
  const { prompt, reply } = examples[i]
  return (
    '<div class="talk stack" aria-label="Gespräch"><div class="prompt">' +
    prompt +
    '</div><div class="authorLine"><strong>Claude</strong>' +
    (s.quick || (s.folded[i] && !done(i)) ? '<p>' + reply + '</p>' : '') +
    '</div>' +
    transcript(i) +
    (s.quick
      ? s.quickSent
        ? questionCard()
        : ''
      : dayState().selected
        ? '<small>' + items[i][0] + ' · Beim Schließen des Werkzeugs geht es hier weiter.</small>'
        : inlineInteraction(i)) +
    '</div>'
  )
}
function inlineInteraction(i) {
  const folded = s.folded[i],
    title = items[i][0]
  const hint = done(i)
    ? resultLine(i)
    : i === 0
      ? route().filter(answered).length + ' beantwortet'
      : i === 4 && s.quiz.stage === 'result'
        ? 'Auswertung lokal verfügbar'
        : status(i)
  if (folded)
    return (
      '<section class="folded flowRow"><div class="grow"><strong>' +
      title +
      '</strong><p>' +
      hint +
      '</p></div>' +
      btn('inlineResume', done(i) ? 'Antwort prüfen' : 'Fortsetzen') +
      '</section>'
    )
  return (
    '<section class="inlineFlow" aria-label="' +
    title +
    '"><div class="flowHead row"><strong class="grow">' +
    title +
    '</strong>' +
    btn('inlineFold', 'Einklappen', 'quiet') +
    btn('open', icon('focus'), 'quiet', 'aria-label="Großansicht öffnen" title="Großansicht öffnen"') +
    '</div><div class="flowContent">' +
    interactionBody() +
    '</div><div class="actions">' +
    footer() +
    '</div></section>'
  )
}
function topicFor(i) {
  if (i === 3 && !s.map.planned) return currentNode()?.label || 'Architektur'
  if (i === 6) return 'Stil · ' + directions()[s.look.index].label
  if (i >= codingId) return examples[i].title
  if (i === 0 && !done(i) && s.guide.page >= 0) return prompts[s.guide.page][0]
  if (i === 4 && ['ask', 'feedback'].includes(s.quiz.stage)) return tasks[s.quiz.order[s.quiz.pos]].topic
  if (i === 5) return findings[s.report.active].title
  return items[i]?.[0] || examples[i].title
}
function composer(i) {
  const ctx = s.contexts[i]
  const key = ctx?.key || 'msg' + i
  const own = ctx?.kind === 'own'
  const label =
    i === codingId && s.review === 'running'
      ? 'Für danach vormerken'
      : own
        ? 'Als lokale Auswahl übernehmen'
        : ctx
          ? 'Rückfrage senden'
          : 'Nachricht senden'
  const hint =
    i === codingId && s.review === 'running'
      ? 'Nachricht für danach'
      : own
        ? 'Eigene Antwort eingeben'
        : ctx
          ? 'Was möchtest du klären?'
          : 'Nachricht an Claude'
  const context = ctx
    ? '<div class="contextLine row"><span class="grow">' +
      (own ? 'Eigene Antwort' : 'Rückfrage') +
      ' · ' +
      esc(ctx.topic) +
      '</span>' +
      btn('inlineClear', 'Zur Nachricht', 'quiet') +
      '</div>'
    : ''
  return (
    '<div class="composer">' +
    context +
    area(key, hint) +
    '<div class="composeRow row">' +
    btn('inlineMenu', '+', 'quiet addButton', 'aria-label="Aktionen im Gespräch" title="Aktionen im Gespräch"') +
    (!s.quick && !ctx ? btn('inlineAsk', icon('comment') + 'Rückfrage', 'quiet') : '') +
    '<small class="push">' +
    (own ? 'Nur im Entwurf' : 'Claude') +
    '</small>' +
    btn(
      'compose',
      own ? 'Übernehmen' : icon('arrow'),
      'sendButton',
      'aria-label="' + label + '" title="' + label + ' · Enter" ' + (s[key]?.trim() ? '' : 'disabled')
    ) +
    '</div></div>'
  )
}
function inlineAction(a) {
  const i = currentSession()
  if (s.work && a === 'inlineMenu') return workMenu(i)
  if (a === 'inlineMenu') {
    const actions = s.quick
      ? btn('inlineClear', 'Nachricht verfassen')
      : btn('inlineResume', s.folded[i] ? 'Im Chat fortsetzen' : 'Zur aktuellen Stelle') +
        btn('inlineAsk', 'Rückfrage zu „' + esc(topicFor(i)) + '“') +
        (i === 0 && !done(i) && s.guide.page >= 0 ? btn('inlineOwn', 'Eigene Antwort verfassen') : '') +
        btn('inlineRequest', 'Interaktiv darstellen …')
    return pop(
      'Aktionen im Gespräch',
      actions + btn('dayPicker', icon('grid') + 'Komponenten für den Alltag') + btn('devBrowser', 'Dev-Browser öffnen')
    )
  }
  if (a === 'inlineRequest')
    return pop(
      'Interaktive Darstellung anfordern?',
      '<p>Claude erhält die Bitte, „' +
        items[i][0] +
        '“ im Gespräch zu zeigen. Dein Nachrichtenentwurf bleibt erhalten.</p>',
      btn('inlineRequested', 'Anfrage senden', 'primary')
    )
  if (a === 'inlineRequested') {
    s.chat[i].push({ text: 'Zeige mir „' + items[i][0] + '“ interaktiv.', reply: 'Hier ist der aktuelle Stand.' })
    a = 'inlineResume'
  }
  if (a === 'inlineFold' || a === 'inlineResume') {
    s.folded[i] = a === 'inlineFold'
    render()
    const target = $(s.folded[i] ? '.folded' : '.inlineFlow')
    target?.scrollIntoView({ block: s.folded[i] ? 'nearest' : 'start' })
    ;(target?.querySelector('h1') || target?.querySelector('button'))?.focus({ preventScroll: true })
    return
  }
  if (a === 'inlineClear') delete s.contexts[i]
  else {
    const own = a === 'inlineOwn'
    const step = i === 0 ? s.guide.page : null
    const topic = topicFor(i)
    const key = (own ? 'own' : 'ask') + '-' + i + '-' + topic
    if (own && !s[key]) s[key] = s.guide.own[step] || ''
    s.contexts[i] = { kind: own ? 'own' : 'ask', step, topic, key }
  }
  render(true)
  $('.composer textarea').focus()
}
function sendNativeMessage() {
  const i = currentSession(),
    ctx = s.contexts[i],
    key = ctx?.key || 'msg' + i
  const value = s[key]?.trim()
  if (!value) return
  if (i === codingId && s.review === 'running') {
    s.queue.push((ctx ? ctx.topic + ' · ' : '') + value)
    s[key] = ''
    delete s.contexts[i]
    render(true)
    return
  }
  if (ctx?.kind === 'own') {
    if (i !== 0 || done(i) || ctx.step !== s.guide.page || !route().includes(ctx.step)) {
      return notice('Öffne zuerst die Frage „' + ctx.topic + '“. Der Entwurf bleibt erhalten.')
    }
    s.guide.own[ctx.step] = value
    guideSelect(ctx.step, 'own')
    s.folded[i] = false
  } else {
    const replies = [
      'Der Pilot ist für fünf Personen geplant. Ein fester Starttermin steht noch aus.',
      'Die Inbox wird werktags geprüft. Das Review findet am Donnerstag statt.',
      'Alle fünf Testpersonen sind in der ersten Woche verfügbar.',
      'Am Wochenende ist kein regulärer Support eingeplant.'
    ]
    const reply =
      i === codingId
        ? 'Ich habe den Hinweis zum Import vorgemerkt. Der Teststatus bleibt unverändert.'
        : i === insightsId
          ? 'Der Hinweis ist für die Übergabe vorgemerkt.'
          : ctx && i === 0 && ctx.step >= 0
            ? replies[ctx.step]
            : ctx && i === 5
              ? 'Die Belege beziehen sich auf den angegebenen Quellstand. Ein Live-Test steht noch aus.'
              : ctx && i === 4
                ? 'Einzelantworten bleiben lokal. Im Lernmodus kannst du dir einen Hinweis anzeigen lassen.'
                : 'Deine Nachricht ist für den nächsten Schritt vorgemerkt.'
    s.chat[i].push({ text: (ctx ? ctx.topic + ' · ' : '') + value, reply })
  }
  s[key] = ''
  delete s.contexts[i]
  render(true)
  $('.composer textarea').focus({ preventScroll: true })
  if (ctx?.kind === 'own') $('.inlineFlow h1')?.scrollIntoView({ block: 'nearest' })
  else {
    const prompts = $('.talk').querySelectorAll('.prompt')
    prompts[prompts.length - 1]?.scrollIntoView({ block: 'start' })
  }
}
