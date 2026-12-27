/**
 * Formen, Farben und Seitengerüst der Architekturkarten. Eine Karte ist ein SVG mit 1000 Einheiten Breite.
 *
 * Beispiel (Generator im Scratchpad):
 *
 *   import { writeFileSync } from 'node:fs'
 *   import { page, sheet } from 'file:///C:/…/.claude/skills/architecture-maps/page.mjs'
 *   const s = sheet()
 *   s.zone(8, 8, 984, 150, 'Fenster')
 *   s.box(24, 44, 220, 100, 'Stores', [['Soll', 'je Aufgabe ein Store'], ['Ist', '„view“ trägt 73 Glieder']], [[10, 'druck']])
 *   s.box(300, 44, 220, 100, 'API-Zugang', ['app/api.ts'])
 *   s.arrow('M245 94H298')
 *   writeFileSync('karte.html', page({ title: '…', search: '…', body: `<h1>…</h1>${s.figure(170, 'Beschreibung', 'Bildunterschrift')}` }))
 *
 * Zonen vor ihren Pfeilen zeichnen, sonst verdecken sie sie. Pfeile enden 2 Einheiten vor der Kante. `{ planned: true }` als letzte Angabe
 * strichelt einen Kasten, der noch nicht steht; das Wort dafür gehört in den Text. Eine Zeile im
 * Kasten ist ein Text oder `[Wort, Text]` mit hervorgehobenem Wort. HTML in Texten ist erlaubt, Fremdes vorher maskieren.
 */
const KINDS = { abweichung: 'Abweichung', fehlt: 'Fehlt noch', druck: 'Druckstelle' }

function shape(x, y, number, kind) {
  if (!(kind in KINDS)) throw new Error(`Unbekannte Art der Hotzone: ${kind}`)
  const mark =
    kind === 'abweichung'
      ? `<circle cx="${x}" cy="${y}" r="12" class="${kind}"/>`
      : kind === 'fehlt'
        ? `<path d="M${x} ${y - 15}L${x + 15} ${y}L${x} ${y + 15}L${x - 15} ${y}z" class="${kind}"/>`
        : `<rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="3" class="${kind}"/>`
  return number === undefined ? mark : `${mark}<text x="${x}" y="${y + 4.5}" class="num" text-anchor="middle">${number}</text>`
}

/** Die Marke einer Hotzone für Text und Tabelle, mit ihrem Wort. */
export const badge = (kind, number) =>
  `<svg class="ic" viewBox="0 0 32 32" aria-hidden="true">${shape(16, 16, number, kind)}</svg>${KINDS[kind]}`

/** Ein leeres Bild; die Aufrufe zeichnen in ihrer Folge übereinander. */
export function sheet() {
  let out = ''
  const text = (x, y, content, style = '', anchor = 'start') => {
    out += `<text x="${x}" y="${y}" class="${style}" text-anchor="${anchor}">${content}</text>\n`
  }
  const fits = (content, width, perChar) => {
    const plain = String(content).replace(/<[^>]*>/g, '')
    if (plain.length * perChar > width) console.warn(`Zu breit für ${width} Einheiten: ${plain}`)
  }
  return {
    text,
    zone(x, y, width, height, title) {
      out += `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="12" class="zone"/>\n`
      text(x + 16, y + 24, title, 'z')
    },
    box(x, y, width, height, title, rows = [], marks = [], { planned = false } = {}) {
      out += `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="8" class="n${planned ? ' planned' : ''}"/>\n`
      fits(title, width - 24 - marks.length * 30, 7.6)
      text(x + 12, y + 23, title, 'b')
      rows.forEach((row, i) => {
        const [word, content] = Array.isArray(row) ? row : ['', row]
        fits(`${word} ${content}`, width - 24, 6.4)
        text(x + 12, y + 45 + i * 18, word ? `<tspan class="k">${word}</tspan> ${content}` : content, word ? '' : 'm')
      })
      if (45 + (rows.length - 1) * 18 + 8 > height) console.warn(`Zu niedrig: ${title}`)
      marks.forEach(([number, kind], i) => (out += shape(x + width - 20 - (marks.length - 1 - i) * 32, y + 20, number, kind)))
    },
    /** `style`: `line` (neutral), `there` (hin) oder `back` (zurück); `both` setzt eine Spitze an beide Enden. */
    arrow(path, { style = 'line', both = false } = {}) {
      out += `<path d="${path}" class="${style}" marker-end="url(#${style})"${both ? ` marker-start="url(#${style})"` : ''}/>\n`
    },
    /** Waagrechte Balken: `[Name, Zusatz, Wert, Marke?]`, Marke als `[Nummer, Art]`. Höhe: 30 je Zeile. */
    bars(rows, y = 8) {
      const max = Math.max(1, ...rows.map((row) => row[2]))
      rows.forEach(([name, note, value, mark], i) => {
        const top = y + i * 30
        const end = 330 + Math.max(4, (value / max) * 550)
        text(318, top + 16, `${name} <tspan class="mm">${note}</tspan>`, '', 'end')
        out += `<path d="M330 ${top}H${end - 4}Q${end} ${top} ${end} ${top + 4}V${top + 16}Q${end} ${top + 20} ${end - 4} ${top + 20}H330z" class="bar"><title>${name}: ${value}</title></path>`
        text(end + 9, top + 15, value, 'v')
        if (mark) out += shape(end + 66, top + 10, ...mark)
      })
    },
    figure(height, alt, caption = '') {
      return `<figure><p class="hint">Breites Bild, seitlich scrollen.</p><div class="scroll" tabindex="0"><svg viewBox="0 0 1000 ${height}" role="img" aria-label="${alt}">${out}</svg></div>${caption && `<figcaption>${caption}</figcaption>`}</figure>`
    }
  }
}

const CSS = `:root{color-scheme:light dark;--bg:light-dark(#fff,#111419);--ink:light-dark(#17233a,#ebeff5);--mut:light-dark(#4c586a,#a4afbf);--zone:light-dark(#eef2f8,#171c23);--node:light-dark(#fff,#242c36);--edge:light-dark(#8593a8,#53647d);--there:light-dark(#23468c,#9dbcff);--back:light-dark(#a85b00,#f0bf78);--abweichung:light-dark(#c0392b,#e66767);--fehlt:light-dark(#2a78d6,#3987e5);--druck:light-dark(#a85b00,#c98500);--on:light-dark(#fff,#111419)}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.55 "Segoe UI Variable Text","Segoe UI",system-ui,sans-serif}
main{max-width:1080px;margin:auto;padding:32px 16px 48px}h1{font-size:32px;line-height:1.15;margin:0 0 8px;letter-spacing:-.02em}h2{font-size:19px;margin:32px 0 6px}
p,ul,ol{max-width:68ch;margin:0 0 12px}ul,ol{padding-left:22px}li{margin-bottom:6px}figure{margin:24px 0 12px}figcaption,.src{color:var(--mut);font-size:14px}
.hint{display:none;color:var(--mut);font-size:14px}@media(max-width:930px){.hint{display:block}}.scroll{overflow-x:auto}
svg{display:block;width:100%;min-width:900px;height:auto}text{font-size:13px;fill:var(--ink)}.b{font-size:15px;font-weight:650}.m,.mm{fill:var(--mut)}.z{font-size:15px;font-weight:650;fill:var(--mut)}.k{font-weight:650}.v{font-variant-numeric:tabular-nums}
.zone{fill:var(--zone)}.n{fill:var(--node);stroke:var(--edge)}.planned{stroke:var(--there);stroke-width:2;stroke-dasharray:6 4}.line,.there,.back{fill:none;stroke:var(--mut);stroke-width:1.5}.there{stroke:var(--there);stroke-width:2}.back{stroke:var(--back);stroke-width:2}
.kline{fill:var(--mut)}.kthere{fill:var(--there)}.kback{fill:var(--back)}.abweichung{fill:var(--abweichung)}.fehlt{fill:var(--fehlt)}.druck{fill:var(--druck)}.bar{fill:var(--mut)}.num{font-weight:700;fill:var(--on)}
svg.ic{display:inline-block;width:28px;min-width:28px;height:28px;vertical-align:middle;margin-right:6px}svg.defs{position:absolute;width:0;min-width:0;height:0}.leg{display:flex;flex-wrap:wrap;gap:4px 24px;max-width:none}
table{border-collapse:collapse;width:100%;min-width:900px;font-size:14px;line-height:1.45}th,td{text-align:left;vertical-align:top;padding:10px 12px 10px 0;border-bottom:1px solid var(--zone)}th{color:var(--mut)}td:first-child{white-space:nowrap}`

const marker = (id) =>
  `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" class="k${id}"/></marker>`

/** Die ganze Seite. `search`: ein Satz für die Suche, was die Karte zeigt. Tabellen in `<div class="scroll" tabindex="0">` setzen. */
export const page = ({ title, search, body }) => `<!DOCTYPE html>
<html lang="de"><head><meta charset="utf-8"><title>${title}</title>
<meta name="claude:search" content="${search}">
<meta name="viewport" content="width=device-width,initial-scale=1"><style>${CSS}</style></head><body><main>
<svg class="defs" aria-hidden="true"><defs>${['line', 'there', 'back'].map(marker).join('')}</defs></svg>
${body}
</main></body></html>
`
