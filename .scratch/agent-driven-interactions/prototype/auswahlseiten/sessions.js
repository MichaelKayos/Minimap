// Jede Interaktion gehört genau einer Session. Die letzte Beispielsession zeigt nur eine native Frage.
const examples = [
  {
    title: 'Produktplanung',
    prompt: 'Plane den Rollout mit mir. Kläre zuerst Zielgruppe und Rückmeldungen.',
    reply: 'Klären wir zuerst, wer die neue Version bekommt. Deine Auswahl bestimmt die nächsten Schritte.'
  },
  {
    title: 'Frontend',
    terminal: true,
    prompt: 'Vergleiche Seitenleiste und Kopfleiste für die Projektansicht.',
    reply: 'Zwei Varianten stehen in Minimap zum Vergleich bereit.'
  },
  {
    title: 'Desktop',
    prompt: 'Hilf mir, die Benachrichtigungen einzurichten.',
    reply: 'Wähle die Ereignisse und den Mindestabstand. Du kannst die Einstellungen vor dem Senden prüfen.'
  },
  {
    title: 'Technik',
    terminal: true,
    prompt: 'Zeige mir den Weg einer Antwort durch die App.',
    reply: 'Die interaktive Architekturübersicht ist bereit. Keine Antwort erforderlich.'
  },
  {
    title: 'Onboarding',
    prompt: 'Teste mein Wissen zu den Agenten-Sessions.',
    reply: 'Das Quiz läuft lokal. Du entscheidest, ob du das Ergebnis teilst.'
  },
  {
    title: 'Code-Review',
    prompt: 'Ist die native Claude-Session bereit für MCP-Seiten?',
    reply: 'Der geprüfte Startweg lässt den Server noch nicht zu. Die Belege und offenen Prüfungen stehen im Bericht.'
  },
  {
    title: 'Design',
    prompt: 'Zeige mir mögliche Stile für unseren Wochenbericht.',
    reply: 'Vergleiche die drei Entwürfe. Du kannst einzelne Eigenschaften kombinieren.'
  },
  {
    title: 'Zusammenfassung',
    prompt: 'Fasse das Release für mich zusammen.',
    reply: 'Damit ich die passenden Details auswähle, brauche ich noch eine Angabe.'
  }
]
const quickId = examples.length - 1
const codingId = examples.length
examples.push({
  title: 'CSV-Import reparieren',
  prompt: 'Der Import verschluckt leere Werte. Finde die Ursache und zeige mir den Fix vor dem Testlauf.'
})
const insightsId = examples.length
examples.push({
  title: 'Pilot auswerten',
  prompt: 'Was hat das Pilotteam am häufigsten gemeldet? Bereite eine Übergabe für das Team vor.'
})
const currentSession = () => s.work ?? (s.quick ? quickId : s.id)
const needsReply = (i) =>
  i === codingId ? s.review === 'waiting' : i === quickId ? !s.quickSent : pending().includes(i)
const sessionWord = (i) =>
  i === codingId && s.review === 'running'
    ? '<span class="running">läuft</span>'
    : needsReply(i)
      ? '<span class="wait">braucht dich</span>'
      : '<span class="free">frei</span>'
function sessionList() {
  const group = (terminal) =>
    examples
      .map(({ title, terminal: kind }, i) => {
        if (Boolean(kind) !== terminal) return ''
        return btn(
          'selectSession:' + i,
          '<span class="row">' +
            icon(terminal ? 'session' : 'layers') +
            title +
            '</span><small>' +
            sessionWord(i) +
            '</small>',
          'entry ' + (currentSession() === i ? 'active' : 'quiet')
        )
      })
      .join('')
  return (
    '<aside class="sessionList"><h2>Sessions</h2><h3>Agenten-Sessions</h3>' +
    group(false) +
    '<h3>Terminal-Sessions</h3>' +
    group(true) +
    '</aside>'
  )
}
function sessionHeader() {
  const i = currentSession()
  const { title, terminal } = examples[i]
  return (
    '<header class="sessionHead row">' +
    btn('showSessions', icon('list'), 'quiet', 'aria-label="Sessions auswählen" title="Sessions auswählen"') +
    '<div class="grow"><h1 class="row" tabindex="-1">' +
    icon(terminal ? 'session' : 'layers') +
    title +
    '</h1><small>' +
    sessionWord(i) +
    ' · ' +
    (terminal ? 'Claude Code · Terminal' : 'Claude · Agenten-Session') +
    '</small></div>' +
    (!terminal
      ? btn(
          'workSearch',
          icon('search'),
          'quiet',
          'aria-label="Im Gespräch suchen" title="Im Gespräch suchen · Strg+F"'
        )
      : '<div class="segments">' +
        btn('conversation', terminal ? 'Terminal' : 'Gespräch', s.term ? 'active' : 'quiet') +
        btn(
          'open',
          i === 4
            ? 'Quiz'
            : i === 5
              ? 'Bericht'
              : i === 3
                ? 'Übersicht'
                : 'Entscheidung' + (needsReply(i) ? ' (1)' : ''),
          !s.term ? 'active' : 'quiet'
        ) +
        '</div>') +
    '</header>'
  )
}
function questionCard() {
  if (s.quickSent)
    return (
      '<p>' +
      (s.quickSent === 'Abgelehnt' ? 'Die Frage wurde abgelehnt.' : 'Du hast „' + esc(s.quickSent) + '“ ausgewählt.') +
      '</p>'
    )
  return (
    '<section class="decision stack"><strong>Frage von Claude</strong><p>Für wen soll ich die Zusammenfassung schreiben?</p>' +
    '<label>Antwort <select data-key="quickChoice"><option value="">Bitte wählen</option>' +
    ['Entwicklung', 'Produktteam']
      .map((x) => '<option ' + (s.quickChoice === x ? 'selected' : '') + '>' + x + '</option>')
      .join('') +
    '</select></label>' +
    '<div class="row">' +
    btn('quickEnd', 'Ablehnen', 'quiet') +
    btn('quickSend', 'Antwort senden', 'primary push', s.quickChoice ? '' : 'disabled') +
    '</div></section>'
  )
}
function resultLine(i) {
  if (i === quickId || !done(i)) return ''
  const event = s.answers[i].at(-1)
  if (event.kind === 'Abgelehnt') return 'Die Frage wurde abgelehnt.'
  return event.kind + ' · ' + Object.values(event.data).map(esc).join(' · ')
}
function openLabel(i) {
  if (i === 4) return s.quiz.stage === 'result' ? 'Auswertung ansehen' : 'Quiz öffnen'
  if (i === 5) return 'Bericht öffnen'
  if (i === 3) return 'Übersicht öffnen'
  return done(i) ? 'Antwort ansehen' : 'Entscheidung öffnen'
}
function interactionBody() {
  return done(s.id) ? receipt() : [grill, compare, wizard, architecture, quizPage, reportPage, stylePage][s.id]()
}
function transcript(i) {
  return s.chat[i]
    .map(
      (entry) =>
        '<div class="prompt">' +
        esc(entry.text) +
        '</div><p>' +
        entry.reply +
        '</p>' +
        (entry.payload ? '<details><summary>Übermittelte Daten</summary>' + data(entry.payload) + '</details>' : '')
    )
    .join('')
}
const interactionTargets = new Map([
  ['#interaktion-stil', 6],
  ['#interaktion-grilling', 0],
  ['#interaktion-quiz', 4],
  ['#interaktion-report', 5],
  ['#interaktion-navigation', 1],
  ['#interaktion-architektur', 3]
])

function terminal(i = s.id) {
  const { prompt, reply } = examples[i]
  const waiting = needsReply(i)
  const tool = done(i)
    ? 'Antwort erhalten · ' + resultLine(i)
    : waiting
      ? 'Warte auf Antwort in Minimap …'
      : i === 4
        ? 'Quiz bereit · Antworten bleiben lokal'
        : i === 5
          ? 'Bericht bereit · Kein Live-Test'
          : 'Übersicht bereit'
  return (
    '<div class="console"><div class="consoleIntro"><strong>Claude Code</strong> · Minimap / ' +
    examples[i].title +
    '</div>' +
    '<div class="cmd">❯ ' +
    prompt +
    '</div><div>● ' +
    reply +
    '</div><div class="toolLog">↳ minimap-interactions · create_interaction<br>  ' +
    '<a class="interactionLink" href="' +
    [...interactionTargets].find(([, id]) => id === i)[0] +
    '">' +
    items[i][0] +
    ' · ' +
    openLabel(i) +
    '</a>' +
    '<br>  ' +
    tool +
    '</div>' +
    s.chat[i].map((e) => '<div class="cmd">❯ ' + esc(e.text) + '</div><div>● ' + e.reply + '</div>').join('') +
    (waiting
      ? '<div class="waiting">● braucht dich · Antwort über „Entscheidung“</div>'
      : '<div class="cmd">❯ <span class="cursor"></span></div>') +
    '</div>'
  )
}
function terminalAction() {
  return (
    '<div class="actions"><strong class="grow">' +
    items[s.id][0] +
    '</strong>' +
    btn('devBrowser', 'Dev-Browser', 'quiet') +
    btn('open', openLabel(s.id), needsReply(s.id) ? 'primary' : '') +
    '</div>'
  )
}
