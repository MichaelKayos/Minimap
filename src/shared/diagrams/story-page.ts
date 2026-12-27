/**
 * Die Story als eine HTML-Datei: ein Schritt nach dem anderen, mit Text, Bild, Verbindungen und Belegen. Sie öffnet
 * ohne App und ohne Netz. Die Bilder stecken als Daten in `<img>`; darin läuft kein Skript, und gleiche IDs zweier
 * Bilder stören sich nicht. Ohne Skript und im Druck stehen alle Schritte untereinander.
 */
import type { Picture } from './picture'
import { DIAGRAM_FONT, DIAGRAM_MONO, escapeXml, THEME_COLORS, type DiagramTheme } from './theme'
import type { StoryWords } from './words'

interface StoryPageStep {
  title: string
  text: string
  /** Das Bild je Farbschema; bei zweien entscheidet das System des Lesers. */
  pictures: Partial<Record<DiagramTheme, Picture>>
  /** Die Belege der gezeigten Teile. */
  sources: readonly { label: string; source: string }[]
}

/** Zeigt den Schritt aus der Adresse (`#2`); blättert mit Knöpfen, Pfeiltasten, Pos1 und Ende. */
const SCRIPT = `const $=(q)=>[...document.querySelectorAll(q)],steps=$('section'),links=$('nav a'),[back,next]=$('footer button'),place=$('footer output')[0],toc=$('nav details')[0],wide=matchMedia('(min-width:1100px)'),title=document.title;
document.documentElement.classList.add('paged');steps.forEach((s)=>s.removeAttribute('id'));
const clamp=(n)=>Math.min(Math.max(Math.trunc(n)||1,1),steps.length),at=()=>clamp(Number(location.hash.slice(1)));
const show=(moved)=>{const now=at();steps.forEach((s,i)=>{s.hidden=i+1!==now});links.forEach((a,i)=>{i+1===now?a.setAttribute('aria-current','step'):a.removeAttribute('aria-current')});
back.setAttribute('aria-disabled',now===1);next.setAttribute('aria-disabled',now===steps.length);
const step=steps[now-1],head=step.querySelector('h2');place.textContent=step.dataset.place;document.title=head.textContent+' · '+title;
if(moved){if(!wide.matches)toc.open=false;scrollTo(0,0);head.focus({preventScroll:true})}};
const go=(to)=>{if(clamp(to)!==at())location.hash=String(clamp(to))};
back.onclick=()=>go(at()-1);next.onclick=()=>go(at()+1);
const keys={ArrowLeft:()=>go(at()-1),ArrowRight:()=>go(at()+1),Home:()=>go(1),End:()=>go(steps.length)};
addEventListener('keydown',(e)=>{if(e.defaultPrevented||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||!keys[e.key])return;
const frame=e.target.closest&&e.target.closest('.picture');if(frame&&frame.scrollWidth>frame.clientWidth)return;e.preventDefault();keys[e.key]()});
const fold=()=>{toc.open=wide.matches};wide.addEventListener('change',fold);fold();
addEventListener('hashchange',()=>show(true));show(false);`

const variables = (theme: DiagramTheme): string => {
  const { page, box, boundary, text, muted, tone, onFocus } = THEME_COLORS[theme]
  return `color-scheme:${theme};--page:${page};--box:${box};--line:${boundary};--text:${text};--muted:${muted};--accent:${tone.focus};--on-accent:${onFocus}`
}

const STYLE = `*{box-sizing:border-box}
body{display:flex;flex-direction:column;min-height:100vh;min-height:100dvh;margin:0;background:var(--page);color:var(--text);font:16px/1.55 ${DIAGRAM_FONT}}
.layout{flex:1;width:100%;max-width:1440px;margin:0 auto;padding:clamp(16px,3.2vw,40px) clamp(14px,3.2vw,48px)}
h1{margin:0 0 12px;font-size:16px;font-weight:600}
h2{margin:0;font-size:28px;line-height:1.25;letter-spacing:-.01em;text-wrap:balance}
h2:focus{outline:none}
.text{max-width:68ch;margin:8px 0 0;font-size:18px;text-wrap:pretty}
.about{margin:20px 0 12px;color:var(--muted);font-size:14px}
.picture{overflow-x:auto}
.picture img{display:block;height:auto;max-width:100%}
nav ol{margin:0;padding:0;list-style:none;counter-reset:step}
nav a{display:flex;gap:10px;padding:7px 10px;border-radius:7px;color:var(--muted);font-size:14px;line-height:1.4;text-decoration:none;counter-increment:step}
nav a::before{content:counter(step);min-width:1.2em;font-variant-numeric:tabular-nums}
nav a:hover{color:var(--text)}
nav a[aria-current]{background:var(--box);color:var(--text);font-weight:600}
summary{width:fit-content;padding:6px 0;color:var(--muted);font-size:14px;cursor:pointer}
section details{margin-top:16px}
section ul{margin:4px 0 0;padding-left:20px;font-size:14px;overflow-wrap:anywhere}
code{color:var(--muted);font:13px ${DIAGRAM_MONO}}
footer{position:sticky;bottom:0;display:none;gap:12px;align-items:center;justify-content:flex-end;padding:10px clamp(14px,3.2vw,48px);border-top:1px solid var(--line);background:var(--page)}
output{margin-right:auto;color:var(--muted);font-size:14px}
button{min-height:44px;padding:0 20px;border:1px solid var(--line);border-radius:7px;background:transparent;color:var(--text);font:inherit;cursor:pointer}
button.primary{border-color:var(--accent);background:var(--accent);color:var(--on-accent);font-weight:600}
button[aria-disabled=true]{border-color:var(--line);background:transparent;color:var(--muted);font-weight:400;cursor:default}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
section+section{margin-top:64px}
.paged section{margin-top:0}
.paged footer{display:flex}
@media(max-width:1099px){nav{margin-bottom:20px}}
@media(min-width:1100px){.layout{display:grid;grid-template-columns:200px minmax(0,1fr);gap:40px}nav{position:sticky;top:32px;align-self:start}nav summary{display:none}nav ol{margin-left:-10px}}
@media print{nav,footer{display:none!important}section{display:block!important;break-after:page}.layout{display:block}.picture img{min-width:0!important}}`

/** Das Bild in einem Rahmen, der auf schmalen Seiten rollt, statt die Schrift unlesbar klein zu machen. */
function pictureHtml({ pictures }: StoryPageStep): string {
  const uri = ({ svg }: Picture) => `data:image/svg+xml,${encodeURIComponent(svg)}`
  const { light, dark } = pictures
  const main = light ?? dark
  if (!main) return ''
  const { width, height, about } = main
  const other =
    light && dark
      ? `<source media="(prefers-color-scheme: dark)" srcset="${uri(dark)}" width="${width}" height="${height}">`
      : ''
  return (
    `<p class="about">${escapeXml(about)}</p>` +
    `<div class="picture" tabindex="0" role="group" aria-label="${escapeXml(about)}"><picture>${other}` +
    `<img alt="${escapeXml(about)}" width="${width}" height="${height}" style="min-width:${Math.round(width * 0.8)}px" src="${uri(main)}"></picture></div>`
  )
}

const listHtml = (title: string, items: readonly string[]): string =>
  items.length
    ? `<details><summary>${escapeXml(title)}</summary><ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul></details>`
    : ''

/** Die Seite; ohne `theme` in beiden Farbschemata, das System des Lesers wählt. */
export function storyPage(
  story: { title: string; language: string; steps: readonly StoryPageStep[] },
  words: StoryWords,
  theme?: DiagramTheme
): string {
  const { steps } = story
  const sections = steps.map((step, index) => {
    const { light, dark } = step.pictures
    return (
      `<section id="${index + 1}" data-place="${escapeXml(words.step(index + 1, steps.length))}">` +
      `<h2 tabindex="-1">${escapeXml(step.title)}</h2><p class="text">${escapeXml(step.text)}</p>${pictureHtml(step)}` +
      listHtml(words.connections, (light ?? dark)?.links.map(escapeXml) ?? []) +
      listHtml(
        words.sources,
        step.sources.map(({ label, source }) => `${escapeXml(label)} <code>${escapeXml(source)}</code>`)
      ) +
      '</section>'
    )
  })
  const colors = theme
    ? `:root{${variables(theme)}}`
    : `:root{${variables('light')}}@media(prefers-color-scheme:dark){:root{${variables('dark')}}}`
  const contents = steps.map(({ title }, index) => `<li><a href="#${index + 1}">${escapeXml(title)}</a></li>`)
  return `<!doctype html>
<html lang="${escapeXml(story.language)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'">
<title>${escapeXml(story.title)}</title>
<style>${colors}
${STYLE}</style>
</head>
<body>
<div class="layout">
<nav aria-label="${escapeXml(words.steps)}"><h1>${escapeXml(story.title)}</h1><details open><summary>${escapeXml(words.steps)}</summary><ol>${contents.join('')}</ol></details></nav>
<main>${sections.join('\n')}</main>
</div>
<footer><output></output><button type="button">${escapeXml(words.previous)}</button><button type="button" class="primary">${escapeXml(words.next)}</button></footer>
<script>${SCRIPT}</script>
</body>
</html>
`
}
