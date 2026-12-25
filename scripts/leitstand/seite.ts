/**
 * Der Leitstand als eine HTML-Datei, für ein Artefakt oder den Browser. Oben steht immer die Antwort auf drei Fragen: Wo
 * stehen wir, wo hakt es, wo muss der Nutzer eingreifen. Darunter der Fortschritt des ganzen Vorhabens, dann die Fragen
 * mit Knöpfen, zuletzt die Einzelheiten. Alle Werte kommen aus fremden Dateien und werden darum maskiert. Von außen
 * lädt sie nichts nach, auch keine Schrift.
 */
import { type PageText, STAGES, TEXT } from './beschriftung.ts'
import type { MilestoneView, Overview, StrandView, Tally } from './rechnen.ts'
import { script } from './seite-skript.mjs'
import { css } from './seite-stil.ts'

/** Unter diesem Namen liegt das PDF neben der Seite. */
export const PDF = 'leitstand.pdf'

const MARKS: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
type Value = string | number | null | undefined
const esc = (value: Value): string => String(value ?? '').replace(/[&<>"']/gu, (mark) => MARKS[mark] ?? '')
const time = (iso: string): string => {
  const format = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' })
  return `${format.format(new Date(iso))} UTC`
}
const each = <T>(items: readonly T[], write: (item: T, index: number) => string): string => items.map(write).join('')
const share = (part: number, of: number): number => (of > 0 ? (part / of) * 100 : 0)
const bullets = (items: readonly string[]): string => `<ul>${each(items, (one) => `<li>${esc(one)}</li>`)}</ul>`
const section = (title: string, body: string): string => (body ? `<h2>${esc(title)}</h2>${body}` : '')
const paragraph = (text: Value, className = ''): string =>
  text ? `<p${className && ` class="${className}"`}>${esc(text)}</p>` : ''

function brief({ summary, questions }: Overview, t: PageText): string {
  const block = (title: string, items: string, empty: string, className = ''): string =>
    `<div${className && ` class="${className}"`}><h3>${esc(title)}</h3>${items || `<p>${esc(empty)}</p>`}</div>`
  const you = each(
    questions,
    (q) =>
      `<li><a href="#frage-${esc(q.id)}">${esc(q.short ?? q.text)}</a>${q.blocks ? `<br>${esc(t.blocks(q.blocks))}` : ''}</li>`
  )
  return `<section class="brief" aria-label="${esc(t.brief)}">${block(t.where, summary.where.length ? bullets(summary.where) : '', t.whereNone)}
${block(t.stuck, summary.stuck.length ? bullets(summary.stuck) : '', t.nowhere)}
${block(t.you, you && `<ul>${you}</ul>`, t.nowhere, you ? 'you' : 'none')}</section>`
}

function milestoneState(m: MilestoneView, { milestoneStates: words }: PageText): string {
  if (!m.total) return words.later
  if (m.delivered >= m.total) return words.delivered
  if (m.proven >= m.total) return words.proven
  if (m.built >= m.total) return words.built
  return m.built ? words.started : words.later
}

const figure = (value: Value, label: string, note: Value = ''): string =>
  `<div><b>${esc(value)}</b><span>${esc(label)}</span>${note ? `<small>${esc(note)}</small>` : ''}</div>`
const builtShare = ({ built, total }: Tally, t: PageText): string => t.percent(Math.round(share(built, total)))

/** Die Zahlen eines Strangs: wie viele Tickets, wie viele davon gebaut, belegt und offen, und was gerade geht. */
function figures(one: StrandView, t: PageText): string {
  const { figures: words, count, outOf } = t
  const { ready, next, yours, criteria } = one.metrics ?? {}
  const counted = one.total
    ? figure(count(one.total), words.total(one.total)) +
      figure(count(one.built), words.built, builtShare(one, t)) +
      figure(count(one.proven), words.proven, words.inReview(one.built - one.proven)) +
      figure(count(one.total - one.built), words.open)
    : ''
  const more = [
    typeof ready === 'number' ? figure(count(ready), words.ready, next) : '',
    yours ? figure(count(yours), words.yours(yours), words.yoursNote) : '',
    criteria?.total ? figure(outOf(criteria.done, criteria.total), words.criteria, words.criteriaNote) : ''
  ].join('')
  return counted + more && `<div class="nums">${counted}${more}</div>`
}

const cells = (m: Tally, t: PageText): string =>
  each(
    [t.count(m.total), t.count(m.built), t.count(m.proven), t.count(m.total - m.built), builtShare(m, t)],
    (one) => `<td>${esc(one)}</td>`
  )

function milestones(one: StrandView, t: PageText): string {
  if (!one.milestones.length) return ''
  const head = each(Object.values(t.columns), (word) => `<th scope="col">${esc(word)}</th>`)
  const row = (m: MilestoneView): string =>
    `<tr${m.built && m.delivered < m.total ? ' class="now"' : ''}><th scope="row">${esc(m.title)}</th>${cells(m, t)}<td>${esc(milestoneState(m, t))}</td></tr>`
  return `<div class="wide" tabindex="0" role="region" aria-label="${esc(t.milestones(one.title))}"><table><thead><tr>${head}</tr></thead><tbody>${each(one.milestones, row)}</tbody><tbody class="all"><tr><th scope="row">${esc(t.sum)}</th>${cells(one, t)}<td></td></tr></tbody></table></div>`
}

const areas = ({ metrics }: StrandView, t: PageText): string =>
  metrics?.areas.length
    ? `<h4>${esc(t.areas)}</h4><ul class="where">${each(metrics.areas, (one) => `<li><span>${esc(one.title)}</span><span>${esc(t.outOf(one.built, one.total))}</span></li>`)}</ul>`
    : ''

/** Ab so vielen Meilensteinen passten die Lücken zwischen den Teilen des Balkens nicht mehr in ein schmales Fenster. */
const MANY = 40

function strand(one: StrandView, t: PageText): string {
  const bar = (m: MilestoneView): string =>
    `<div style="flex:${m.total} 1 0"><i class="b" style="width:${share(m.built, m.total)}%"></i><i class="p" style="width:${share(m.proven, m.total)}%"></i></div>`
  const label = esc(t.track(one.built, one.total, one.proven))
  const parts = one.milestones.length ? one.milestones : [one]
  const many = one.milestones.length > MANY ? ' many' : ''
  return `<div class="strand"><h3>${esc(one.title)}</h3>${paragraph(one.benefit)}
${figures(one, t)}${one.total ? `<div class="track${many}" role="img" aria-label="${label}">${each(parts, bar)}</div>` : ''}
${milestones(one, t)}${areas(one, t)}</div>`
}

function progress({ progress: p, cost }: Overview, t: PageText): string {
  const counted = p.total
    ? figure(t.count(p.total), t.total(p.total)) +
      figure(t.count(p.built), t.built(builtShare(p, t))) +
      // Was schon im Hauptprojekt ist, wartet auf keine Abnahme mehr.
      figure(t.count(p.proven - p.delivered), t.proven) +
      figure(t.count(p.total - p.built), t.open) +
      figure(t.count(p.delivered), t.delivered)
    : ''
  const sum = counted + (cost ? figure(t.usd(cost.usd), cost.note ?? t.costNote) : '')
  const key = `<div class="key"><span><i class="p"></i>${esc(t.key.proven)}</span><span><i class="b"></i>${esc(t.key.built)}</span><span><i class="r"></i>${esc(t.key.rest)}</span></div>${paragraph(t.keyMore, 'paper')}`
  const body = `${sum && `<div class="sum">${sum}</div>`}
${each(p.strands, (one) => strand(one, t))}${p.total ? key : ''}`
  return section(t.whole, body.trim())
}

const button = (label: string, attributes: string): string =>
  `<button type="button" ${attributes}>${esc(label)}</button>`

const question = (q: Overview['questions'][number], t: PageText): string =>
  `<article class="ask" id="frage-${esc(q.id)}" data-question="${esc(q.id)}" data-text="${esc(q.text)}" data-recommendation="${esc(q.recommendation)}">
<div><h3>${esc(q.text)}</h3>${q.recommendation ? `<p><strong>${esc(t.recommendation)}</strong> ${esc(q.recommendation)}</p>` : ''}${paragraph(q.why)}${q.blocks ? paragraph(t.blocks(q.blocks), 'hold') : ''}</div>
<div class="act">${q.recommendation ? button(t.accept, 'class="main" data-choice="empfehlung"') : ''}${button(t.other, 'data-choice="anders"')}
<textarea id="text-${esc(q.id)}" aria-label="${esc(t.answer)}" hidden></textarea>${button(t.sendAnswer, 'data-choice="senden" hidden')}<p class="said" role="status"></p></div></article>`

const steering = (pace: Overview['pace'], t: PageText): string =>
  `<h2 class="screen">${esc(t.steer)}</h2><section id="steuern" class="screen"><p>${esc(t.steerNote)}</p>
<div class="act" style="margin-top:14px">${each(Object.entries(t.pace), ([id, label]) => button(label, `data-steer="${id}" aria-pressed="${id === pace}"`))}
<textarea id="text-wunsch" aria-label="${esc(t.message)}" placeholder="${esc(t.messageHint)}"></textarea>${button(t.sendMessage, 'data-steer="wunsch"')}<p class="said" role="status"></p></div></section>`

function pack(one: Overview['packages'][number], hold: string, t: PageText): string {
  const at = STAGES.indexOf(one.stage)
  const steps = each(STAGES, (_, i) => `<i${i <= at ? ' class="on"' : ''}></i>`)
  const notes = paragraph(one.benefit) + (hold ? paragraph(t.hold(hold)) : '')
  return `<div class="pack"><div><strong>${esc(one.title ?? one.id)}</strong>${notes}</div><span>${esc(one.stage)}<span class="steps" aria-hidden="true">${steps}</span></span></div>`
}

function packages({ packages: all }: Overview, print: boolean, t: PageText): string {
  if (!all.length) return ''
  const heldFirst = all.toSorted((a, b) => Number(!a.hold) - Number(!b.hold))
  return section(
    t.packages,
    paragraph(t.packagesMore, 'paper note') + each(heldFirst, (one) => pack(one, print ? one.holdPrinted : one.hold, t))
  )
}

function department(one: Overview['departments'][number], print: boolean, t: PageText): string {
  const url = !print && /^https:\/\/[\w.-]+\//u.test(one.session ?? '') ? one.session : undefined
  const title = url ? `<a href="${esc(url)}">${esc(one.title)}</a>` : esc(one.title)
  const problem = print && one.problem ? TEXT.print.unread : one.problem
  const doing = problem ?? [one.state, one.doing].filter(Boolean).join(': ')
  const updated = one.updated ? `<small>${esc(t.updated(time(one.updated)))}</small>` : ''
  return `<div><h3>${title}</h3>${paragraph(doing)}${updated}</div>`
}

/** Der Name, unter dem der Browser das PDF ablegt, aus Titel und Tag. */
const fileName = ({ title, updated }: Overview): string => {
  const slug = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/gu, '-')
    .slice(0, 60)
  return `${['leitstand', slug, updated.slice(0, 10)].filter(Boolean).join('-').replace(/-{2,}/gu, '-')}.pdf`
}

function status({ summary, pace }: Overview, t: PageText): string {
  const slowed = pace && summary.status !== 'Angehalten' ? t.slowed[pace] : ''
  return `<span class="state">${esc(t.status(summary.status))}</span>${slowed && ` · ${esc(slowed)}`}`
}

/** Titel, Zustand, Stand und Schlagzeile, im Bericht dazu das Ziel. */
function header(state: Overview, updated: string, pdf: boolean, t: PageText): string {
  const { title, goal, summary } = state
  const save = pdf ? ` <a class="pdf" href="${PDF}" download="${esc(fileName(state))}">${esc(t.savePdf)}</a>` : ''
  const aim = goal && goal !== summary.headline ? paragraph(`${t.goal} ${goal}`, 'paper') : ''
  return `<header><div class="top"><span>${esc(title)}</span><span>${status(state, t)} · ${esc(updated)}${save}</span></div>
<h1>${esc(summary.headline)}</h1>${aim}</header>`
}

const decisions = ({ questions }: Overview, t: PageText): string =>
  `<h2>${esc(t.decisions)}</h2>${questions.length ? each(questions, (q) => question(q, t)) : paragraph(t.noDecisions)}`

/** Die Einzelheiten unten; ein Abschnitt ohne Inhalt fehlt. */
function details(state: Overview, print: boolean, t: PageText): string {
  const { recent, departments } = state
  const warnings = print ? state.warningsPrinted : state.warnings
  const cards = each(departments, (one) => department(one, print, t))
  return `${section(t.recent, recent.length ? bullets(recent) : '')}
${packages(state, print, t)}
${section(t.departments, cards && `<div class="areas">${cards}</div>`)}
${section(t.warnings, warnings.length ? bullets(warnings) : '')}`
}

/**
 * Die Seite. `print` ist die Fassung für das PDF: ohne Skript und Steuerung und mit Worten für jemanden,
 * der nur den Bericht liest. `pdf` sagt, ob neben der Seite ein PDF liegt; nur dann gibt es den Knopf dafür.
 */
export function toHtml(state: Overview, { print = false, pdf = false } = {}): string {
  const t = print ? TEXT.print : TEXT.page
  const { outdated } = state.summary
  const updated = t.updated(time(state.updated)) + (outdated && ` · ${t.written(time(outdated))}`)
  return `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(t.documentTitle(state.title))}</title>
<meta name="claude:search" content="${esc(t.search)}">
<style>${css(state.title, updated)}</style></head><body><main>
${header(state, updated, pdf && !print, t)}
${brief(state, t)}
${progress(state, t)}
${decisions(state, t)}
${print ? '' : steering(state.pace, t)}
${details(state, print, t)}
</main>${print ? '' : script(TEXT.script)}</body></html>
`
}
