/**
 * Die Seite zum Dashboard (`dashboard.mjs`): aus Daten wird HTML, ohne Netz, ohne Uhr und ohne Zufall. Jeder Text aus dem
 * Kanal ist fremd und wird maskiert; aus Markdown wird nur gezeichnet, was hier steht.
 */

const esc = (text) =>
  String(text ?? '').replaceAll(/[&<>"']/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[sign])

/** Fett und Links mit https. Der Text ist schon maskiert, darum kann keine Adresse aus dem Attribut ausbrechen. */
const marked = (text) =>
  text
    .replaceAll(/\*\*(\S(?:.*?\S)?)\*\*/g, '<b>$1</b>')
    .replaceAll(/\[([^\]]+)\]\((https:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noreferrer">$1</a>')

const inline = (text) =>
  text
    .split(/(`[^`]+`)/)
    .map((part, index) => (index % 2 ? `<code>${esc(part.slice(1, -1))}</code>` : marked(esc(part))))
    .join('')

const cellsOf = (line) =>
  line
    .trim()
    .replace(/^\||\|$/g, '')
    .split(/(?<!\\)\|/)
    .map((cell) => cell.replaceAll(String.raw`\|`, '|').trim())

function table(lines) {
  const [head, , ...rows] = lines.map(cellsOf)
  // Ein Strich in Codeschrift trennt auch: Was über die Spalten hinausgeht, bleibt in der letzten stehen.
  const fitted = (cells) => (cells.length > head.length ? [...cells.slice(0, head.length - 1), cells.slice(head.length - 1).join(' | ')] : cells)
  const row = (cells) => `<tr>${head.map((name, index) => `<td data-l="${esc(name)}">${inline(cells[index] ?? '')}</td>`).join('')}</tr>`
  return `<table><thead><tr>${head.map((name) => `<th>${inline(name)}</th>`).join('')}</tr></thead><tbody>${rows.map(fitted).map(row).join('')}</tbody></table>`
}

const ITEM = /^\s*(?:[-*]|\d+\.)\s+/
const NUMBERED = /^\s*\d/
/** Die Nummer bleibt Text, wie sie dasteht: Andere Nachrichten beziehen sich darauf. */
const item = (line) => (NUMBERED.test(line) ? line.trim() : line.replace(ITEM, ''))
const list = (lines) =>
  `<ul${NUMBERED.test(lines[0]) ? ' class="numbered"' : ''}>${lines.map((line) => `<li>${inline(item(line))}</li>`).join('')}</ul>`

/** Die Arten von Blöcken: woran eine Zeile zu erkennen ist und was aus allen zusammenhängenden wird. */
const BLOCKS = [
  [/^\s*\|.*\|\s*$/, (lines) => (lines.length > 1 && /^[\s|:-]+$/.test(lines[1]) ? table(lines) : `<p>${lines.map(inline).join('<br>')}</p>`)],
  [ITEM, list],
  [/^#{1,6} /, (lines) => lines.map((line) => `<h4>${inline(line.replace(/^#+ /, ''))}</h4>`).join('')],
  [/\S/, (lines) => `<p>${lines.map(inline).join('<br>')}</p>`]
]

const FENCE = /^\s*(```|~~~)/

/** Was zwischen zwei Zäunen steht, bleibt, wie es ist; ein Zaun ohne Ende reicht bis zum Schluss. */
function markdown(text) {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => FENCE.test(line))
  if (start < 0) return prose(lines)
  const [, sign] = FENCE.exec(lines[start])
  const length = lines.slice(start + 1).findIndex((line) => line.trim() === sign)
  const end = length < 0 ? lines.length : start + 1 + length
  const code = `<pre><code>${esc(lines.slice(start + 1, end).join('\n'))}</code></pre>`
  return prose(lines.slice(0, start)) + code + markdown(lines.slice(end + 1).join('\n'))
}

function prose(lines) {
  const groups = []
  for (const line of lines) {
    const kind = BLOCKS.findIndex(([pattern]) => pattern.test(line))
    if (kind >= 0 && groups.at(-1)?.kind === kind) groups.at(-1).lines.push(line)
    else groups.push({ kind, lines: [line] })
  }
  return groups.map(({ kind, lines }) => (kind < 0 ? '' : BLOCKS[kind][1](lines))).join('')
}

const time = (iso) => `<time datetime="${esc(iso)}">${esc(`${iso.slice(8, 10)}.${iso.slice(5, 7)}. ${iso.slice(11, 16)}`)}</time>`
const count = (number, one, many) => `${number} ${number === 1 ? one : many}`
const word = (state) => `<span class="state ${esc(state.toLowerCase().replaceAll(/[^a-z]/g, '-'))}">${esc(state)}</span>`

/** Zeichner mit den Angaben dieses Kanals: Namen der Rollen und der Beleg auf GitHub. */
function drawer({ rollen, repo, commit }) {
  const short = (name) => name.replace(/ \([^)]*\)$/, '')
  // Der Zusatz in Klammern fällt nur weg, wenn die Namen dann noch verschieden sind.
  const isUnique = (name) => rollen.filter((one) => short(one.name) === short(name)).length === 1
  const names = new Map(rollen.map(({ id, name }) => [id, isUnique(name) ? short(name) : name]))
  const nameOf = (id) => names.get(id) ?? id
  const base = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(repo ?? '') ? repo.replace(/\.git$/, '') : undefined
  const source = (path, label) => (base ? `<a href="${esc(`${base}/blob/${commit}/kanal/${path}`)}">${label}</a>` : '')
  const way = ({ von, an }) => `${esc(nameOf(von))} an ${esc(an.map(nameOf).join(', '))}`

  /** Eine Zeile zum Aufklappen, die den Text der Nachricht erst beim Öffnen aus dem Verlauf holt. */
  const reference = (message) =>
    `<details class="ref" data-m="${esc(message.id)}"><summary>${time(message.zeit)} <b>${esc(message.art)}</b> ${way(message)}: ${esc(message.betreff)}</summary></details>`
  const roles = ({ message, states }) => esc([message.von, ...states.map(({ role }) => role)].join(' '))
  const task = (one) => {
    const { message, states, state, replies, last } = one
    const each = states.length > 1 ? `<p>${states.map(({ role, state: own }) => `${esc(nameOf(role))}: ${word(own)}`).join(' · ')}</p>` : ''
    return `<details class="task" data-r="${roles(one)}"><summary>${word(state)}<span class="what">${esc(message.betreff)}</span><small>${way(message)} · ${time(message.zeit)}${replies.length ? ` · ${count(replies.length, 'Antwort', 'Antworten')}, zuletzt ${time(last)}` : ''}</small></summary>${each}${[message, ...replies].map(reference).join('')}</details>`
  }
  const waiting = ({ message }) =>
    `<article><h3>${esc(message.betreff)}</h3><p class="meta">${esc(message.art)} von ${esc(nameOf(message.von))} · ${time(message.zeit)} ${source(`nachrichten/${message.id}.md`, 'Beleg')}</p>${markdown(message.text)}</article>`
  const entry = (message) =>
    `<details class="entry" id="m-${esc(message.id)}" data-a="${esc(message.art)}" data-r="${esc([message.von, ...message.an].join(' '))}"><summary>${time(message.zeit)} <b>${esc(message.art)}</b> <span class="what">${esc(message.betreff)}</span><small>${way(message)}</small></summary><div class="body">${markdown(message.text)}<p class="meta">${source(`nachrichten/${message.id}.md`, 'Beleg auf GitHub')}</p></div></details>`
  const role = ({ id, zustand, seit, offen, angenommen, lieferungen, stand }) => {
    const facts = [offen.length && `${offen.length} offen`, angenommen.length && `${angenommen.length} angenommen`, lieferungen.length && count(lieferungen.length, 'Lieferung', 'Lieferungen')]
    const since = seit ? `zuletzt ${esc(`${seit.slice(8, 10)}.${seit.slice(5, 7)}. ${seit.slice(11)}`)}` : 'noch nie gemeldet'
    return `<li id="r-${esc(id)}"><div><h3>${esc(nameOf(id))}</h3>${word(zustand)}<p class="meta">${[since, ...facts.filter(Boolean)].join('<br>')}</p></div><div class="stand">${stand ? markdown(stand) : '<p>Noch kein Stand.</p>'}</div></li>`
  }
  const document = ({ name, zweck, besitzer, text }) =>
    `<details class="doc"><summary><span class="what">${esc(zweck)}</span><small>${esc(name)}, geführt von ${esc(nameOf(besitzer))}</small></summary><div class="body">${markdown(text)}<p class="meta">${source(`dokumente/${name}`, 'Beleg auf GitHub')}</p></div></details>`
  return { nameOf, base, task, waiting, entry, role, document }
}

/** Die Entscheidungen des Nutzers offen auf der Seite, alles andere zum Aufklappen. */
const isDecisions = ({ name }) => name === 'ENTSCHEIDUNGEN.md'

function decisions(dokumente) {
  const text = dokumente.find(isDecisions)?.text.replace(/^# .*\n/, '').trim()
  return text ? `<div class="body">${markdown(text)}</div>` : '<p class="empty">Dieser Kanal führt noch kein Dokument ENTSCHEIDUNGEN.md.</p>'
}

function waitingPart({ hatAnlaufstelle, wartet }, draw) {
  if (!hatAnlaufstelle) return ['', '<p class="empty">Keine Rolle ist als deine Anlaufstelle eingetragen („anlaufstelle“ in der Rollendatei). Darum lässt sich nicht sagen, was auf dich wartet.</p>']
  const note = 'Fragen an deine Anlaufstelle, die im Kanal noch keine Antwort haben. Was eine Rolle dich direkt in ihrer Session fragt, steht nicht im Kanal, höchstens in ihrem Stand.'
  return [note, wartet.map(draw.waiting).join('') || '<p class="empty">Nichts.</p>']
}

const headline = ({ wartet, hatAnlaufstelle }) => {
  if (!hatAnlaufstelle) return 'Stand des Teams'
  return wartet.length ? `${count(wartet.length, 'Frage wartet', 'Fragen warten')} auf dich` : 'Keine unbeantwortete Frage an dich im Kanal'
}

const section = (id, title, note, content) =>
  `<section id="${id}"><h2>${title}</h2>${note ? `<p class="note">${note}</p>` : ''}${content}</section>`

function filters({ rollen, verlauf }, nameOf) {
  const kinds = [...new Set(verlauf.map(({ art }) => art))].toSorted()
  const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`
  return `<div class="filters"><label>Rolle<select id="f-rolle">${option('', 'alle')}${rollen.map(({ id }) => option(id, nameOf(id))).join('')}</select></label><label>Art<select id="f-art">${option('', 'alle')}${kinds.map((kind) => option(kind, kind)).join('')}</select></label><label class="wide">Suche im Verlauf<input id="f-text" type="search" autocomplete="off"></label><p id="f-zahl" role="status"></p></div>`
}

function pauseBanner({ pause }, nameOf) {
  return pause ? `<div class="pause"><h2>Das Team pausiert</h2><p>${pause.seit ? `Seit ${time(pause.seit)}, ` : ''}von ${esc(nameOf(pause.von))}. ${inline(pause.grund)}</p></div>` : ''
}

const group = (tasks, wanted, draw, empty) => tasks.filter(({ state }) => wanted.includes(state)).map(draw).join('') || `<p class="empty">${empty}</p>`

export function pageOf(view) {
  const draw = drawer(view)
  const { auftraege, fragen, verlauf, dokumente, rollen, days, aelter, ohneZeit } = view
  const number = (tasks, state) => tasks.filter((one) => one.state === state).length
  const figures = [
    [rollen.filter(({ zustand }) => zustand === 'arbeitet').length, `von ${rollen.length} Rollen haben sich zuletzt gemeldet`, 'team'],
    [number(auftraege, 'offen'), 'Aufträge ohne Antwort', 'arbeit'],
    [number(auftraege, 'angenommen'), 'angenommen, ohne Lieferung', 'arbeit'],
    [number(auftraege, 'geliefert'), 'geliefert', 'arbeit'],
    [number(fragen, 'offen'), 'offene Fragen im Team', 'fragen']
  ]
  const commit = view.commit.slice(0, 10)
  const sections = [
    section('wartet', 'Wartet auf dich', ...waitingPart(view, draw)),
    section('team', 'Wer arbeitet woran', 'In eigenen Worten der Rollen. „Kein Zeichen“ heißt: seit drei Stunden still, obwohl etwas offen ist.', `<ul class="team">${rollen.map(draw.role).join('')}</ul>`),
    section('arbeit', 'Aufträge', 'Zum Nachvollziehen aufklappen: der Auftrag und alles, was darauf kam. „Angenommen“ heißt beantwortet, aber ohne Lieferung dazu; manches davon ist fertig und nur nicht so gemeldet.',
      `<h3>Offen und angenommen</h3>${group(auftraege, ['offen', 'angenommen'], draw.task, 'Keine.')}<h3>Geliefert, letzte ${days} Tage</h3>${group(auftraege, ['geliefert'], draw.task, 'Keine.')}`),
    section('fragen', 'Fragen im Team', '', `<h3>Offen</h3>${group(fragen, ['offen', 'angenommen'], draw.task, 'Keine.')}<details class="more"><summary>Beantwortet, letzte ${days} Tage (${number(fragen, 'beantwortet')})</summary>${group(fragen, ['beantwortet'], draw.task, 'Keine.')}</details>`),
    section('entscheidungen', 'Deine Entscheidungen', '', decisions(dokumente)),
    dokumente.some((one) => !isDecisions(one)) && section('dokumente', 'Gemeinsame Dokumente', '', dokumente.filter((one) => !isDecisions(one)).map(draw.document).join('')),
    section('verlauf', 'Verlauf', `${count(verlauf.length, 'Nachricht', 'Nachrichten')} aus ${count(days, 'Tag', 'Tagen')}, neueste zuerst.${aelter ? ` ${count(aelter, 'ältere steht', 'ältere stehen')} nur im Kanal.` : ''}${ohneZeit ? ` ${count(ohneZeit, 'Nachricht', 'Nachrichten')} ohne gültige Zeit ${ohneZeit === 1 ? 'fehlt' : 'fehlen'} hier.` : ''}`, filters(view, draw.nameOf) + verlauf.map(draw.entry).join(''))
  ].filter(Boolean)
  const links = sections.map((html) => /^<section id="(\w+)"><h2>([^<]+)/.exec(html)).map(([, id, title]) => `<a href="#${id}">${title}</a>`)
  return `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>Team-Dashboard</title>
<meta name="claude:search" content="Dashboard eines Teams aus Agenten-Sessions: was auf den Nutzer wartet, wer woran arbeitet, Aufträge mit ihrem ganzen Faden, Fragen, Entscheidungen und ein durchsuchbarer Verlauf der Nachrichten. Statusseite, Projektübersicht.">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style></head><body>
<header>${pauseBanner(view, draw.nameOf)}<h1>${headline(view)}</h1><p>${esc(view.vorhaben)}</p>
<p class="meta">Stand ${time(view.zeit)} UTC <span id="alter" data-zeit="${esc(view.zeit)}"></span> · Commit ${draw.base ? `<a href="${esc(`${draw.base}/commit/${view.commit}`)}">${commit}</a>` : commit}${view.version ? ` · Delivery System ${esc(view.version)}` : ''}<br>Alle Zeiten in UTC. Aus dem Kanal gerechnet, ohne KI. Es sind Angaben der Sessions, keine geprüften Ergebnisse, und „geliefert“ heißt nicht „gemergt“.</p>
<ul class="figures">${figures.map(([value, label, id]) => `<li><a href="#${id}"><b>${value}</b> ${label}</a></li>`).join('')}</ul></header>
<nav aria-label="Abschnitte">${links.join('')}</nav>
<main>${sections.join('\n')}</main>
<script>${SCRIPT}</script></body></html>
`
}

const CSS = `
:root{color-scheme:light dark;--bg:light-dark(#fff,#111419);--panel:light-dark(#f3f5f8,#1a1f27);--line:light-dark(#d5dbe3,#2b333e);--ink:light-dark(#171b21,#ebeff5);--soft:light-dark(#525d6c,#a4afbf);--link:light-dark(#2456b3,#b7ceff);--amber:light-dark(#794000,#f0bf78);--green:light-dark(#17633f,#83d6af);--blue:light-dark(#2456b3,#a2bfff)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}html{scroll-padding-top:60px}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;overflow-x:clip;overflow-wrap:break-word}
header,main{max-width:1120px;margin:auto;padding:28px max(16px,4vw)}
h1{font-size:clamp(32px,6vw,48px);line-height:1.08;letter-spacing:-.02em;margin:0 0 10px;font-weight:650}
h2{font-size:26px;line-height:1.2;margin:0 0 6px;font-weight:650}h3{font-size:17px;margin:22px 0 8px}h4{font-size:16px;margin:14px 0 4px}
p{margin:0 0 10px}a{color:var(--link)}code{font:14px ui-monospace,Consolas,monospace;overflow-wrap:anywhere}pre{white-space:pre-wrap;margin:0 0 10px}
.meta,.note,small,time{color:var(--soft);font-size:14px}.note{max-width:70ch}.empty{color:var(--soft)}
.figures{list-style:none;margin:22px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:4px 32px}
.figures a{color:inherit;text-decoration:none;display:block;padding:6px 0}.figures b{font-size:28px;font-weight:650;margin-right:4px}.figures a:hover{color:var(--link)}
nav{position:sticky;top:0;z-index:1;background:var(--bg);border-block:1px solid var(--line);display:flex;gap:22px;overflow-x:auto;padding:0 max(16px,4vw,calc((100vw - 1120px)/2 + 4vw))}
nav a{flex:none;padding:11px 0;text-decoration:none;color:var(--ink)}
section{margin-bottom:52px}
.pause{background:var(--panel);border:1px solid var(--amber);border-radius:8px;padding:16px;margin-bottom:24px}.pause h2{color:var(--amber)}
article{background:var(--panel);border-radius:8px;padding:18px;margin:12px 0}article h3{font-size:20px;margin:0 0 4px}article p,article li,.body p,.body li,.stand p{max-width:75ch}
.team{list-style:none;margin:16px 0 0;padding:0}.team li{border-top:1px solid var(--line);padding:14px 0}.team h3{margin:0 0 2px}.stand ul{padding-left:20px}.team .stand li{border:0;padding:0}
.team .meta{margin:4px 0}
.state{font-weight:600;font-size:14px;color:var(--soft)}.arbeitet,.geliefert,.beantwortet{color:var(--green)}.kein-zeichen,.offen{color:var(--amber)}.angenommen{color:var(--blue)}
details{border-top:1px solid var(--line)}summary{cursor:pointer;padding:11px 0;min-height:44px}summary:hover .what{color:var(--link)}
summary small{display:block}.task>summary .state{display:inline-block;min-width:104px}.what{font-weight:550}
.task[open],.entry[open],.doc[open]{padding-bottom:14px}.ref{margin-left:14px}.ref summary{font-size:15px}.body{padding:4px 0}
.more{margin-top:18px}.numbered{list-style:none;padding-left:0}
table{border-collapse:collapse;width:100%;font-size:15px;margin:12px 0}th,td{text-align:left;vertical-align:top;padding:9px 14px 9px 0;border-bottom:1px solid var(--line)}th{color:var(--soft);font-weight:600}
.filters{display:flex;flex-wrap:wrap;gap:12px;align-items:end;margin:14px 0}.filters label{font-size:14px;color:var(--soft);display:grid;gap:4px}.filters .wide{flex:1 1 220px}#f-zahl{flex-basis:100%;margin:0;font-size:14px;color:var(--soft)}
input,select{font:inherit;color:var(--ink);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:9px 10px;min-height:44px;width:100%}
:focus-visible{outline:2px solid var(--link);outline-offset:2px}[hidden]{display:none!important}
@media(min-width:760px){.team>li{display:grid;grid-template-columns:240px minmax(0,1fr);gap:24px}}
@media(max-width:700px){thead{display:none}tr{display:block;border-bottom:1px solid var(--line);padding:10px 0}td{display:block;border:0;padding:3px 0}td::before{content:attr(data-l);display:block;color:var(--soft);font-size:13px}td:empty{display:none}}
`

/** Nur Bedienung: Alter der Seite, Nachricht aus dem Verlauf in den Faden holen, filtern. Ohne Skript bleibt alles lesbar. */
const SCRIPT = `{
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)]
const age=$('alter'),tell=()=>{const m=Math.floor((Date.now()-Date.parse(age.dataset.zeit))/60000);age.textContent=m<1?'(gerade eben)':m<120?'(vor '+m+' Min.)':'(vor '+Math.floor(m/60)+' Std.)'}
tell();setInterval(tell,60000)
document.addEventListener('toggle',e=>{const d=e.target;if(!d.open||!d.dataset.m||d.children.length>1)return;const b=$('m-'+d.dataset.m)?.querySelector('.body');if(b)d.append(b.cloneNode(true))},true)
const entries=all('.entry'),f=['f-rolle','f-art','f-text'].map($),texts=entries.map(e=>e.textContent.toLowerCase())
const apply=()=>{const [r,a,t]=f.map(e=>e.value.trim().toLowerCase());let n=0
entries.forEach((e,i)=>{const o=e.dataset.r.split(' '),ok=(!r||o.includes(r)||o.includes('alle'))&&(!a||e.dataset.a===a)&&texts[i].includes(t);e.hidden=!ok;n+=ok})
$('f-zahl').textContent=r||a||t?n+' von '+entries.length+' Nachrichten':''
try{localStorage.setItem('team-dashboard',JSON.stringify(f.map(e=>e.value)))}catch{}}
try{JSON.parse(localStorage.getItem('team-dashboard')??'[]').forEach((v,i)=>{if(f[i])f[i].value=v})}catch{}
f.forEach(e=>e.addEventListener('input',apply));apply()
}`
