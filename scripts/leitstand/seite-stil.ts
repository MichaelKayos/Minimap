/** Das Aussehen des Leitstands: am Bildschirm hell und dunkel, gedruckt und im PDF immer hell auf A4. */
import { TEXT } from './beschriftung.ts'

const SCREEN = `
:root{color-scheme:light dark;--bg:light-dark(#fff,#1a1a19);--ink:light-dark(#111,#f3f3ef);--dim:light-dark(#55554f,#b4b4ab);--plane:light-dark(#ececec,#292927);--rest:light-dark(#d8d8d4,#3d3d3a);--built:light-dark(#8b8b84,#8b8b84);--proven:light-dark(#111,#f3f3ef);--you:#ffe600;--on:#111}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 "Hanken Grotesk",system-ui,sans-serif;overflow-wrap:anywhere}
main{max-width:1160px;margin:auto;padding:28px 20px 64px}
h1{font-weight:500;font-size:clamp(30px,4.6vw,48px);line-height:1.08;letter-spacing:-.01em;margin:6px 0 0;max-width:26ch;text-wrap:balance}
h2{font-weight:600;font-size:24px;line-height:1.2;margin:52px 0 14px}h3{font-weight:600;font-size:17px;margin:0 0 6px}
p{margin:0;max-width:70ch}ul{margin:0;padding-left:18px}li+li{margin-top:6px}
.top{display:flex;flex-wrap:wrap;gap:6px 18px;justify-content:space-between;color:var(--dim);font-size:15px}
.state{font-weight:600;color:var(--ink)}
.pdf{margin-left:10px;padding:12px 0;white-space:nowrap;font-weight:600;color:var(--ink)}.pdf[hidden],.paper{display:none}
.brief{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));margin-top:30px}
.brief>div{background:var(--plane);padding:18px 20px 22px}.brief>div+div{border-left:1px solid var(--bg)}
.brief .you{background:var(--you);color:var(--on)}.brief .none{background:var(--plane);color:var(--ink)}.brief a{color:inherit;font-weight:600}
.sum{display:flex;flex-wrap:wrap;gap:12px 36px;margin-bottom:22px}.sum>div{max-width:190px}.sum b{display:block;font-weight:500;font-size:40px;line-height:1.05}.sum span{color:var(--dim);font-size:15px}
.strand+.strand{margin-top:26px}.strand p{color:var(--dim);font-size:15px}
.track{display:flex;gap:3px;margin:10px 0 8px}
.track div{position:relative;height:30px;background:var(--rest);min-width:6px}.many{gap:0}.many div{min-width:0;box-shadow:inset -1px 0 var(--bg)}
.track i{position:absolute;inset:0 auto 0 0}.b{background:var(--built)}.p{background:var(--proven)}
.key{display:flex;flex-wrap:wrap;gap:4px 18px;font-size:14px;color:var(--dim);margin-top:14px}.key i{display:inline-block;width:12px;height:12px;margin-right:6px}.r{background:var(--rest)}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(148px,1fr));gap:3px;margin:14px 0}.nums div{background:var(--plane);padding:12px 14px}.nums b{display:block;font-weight:500;font-size:24px;line-height:1.2;margin-right:-14px}.nums span,.nums small{display:block}.nums span{font-size:15px}
.wide{overflow-x:auto}table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums}th,td{padding:8px 0 8px 16px;border-top:1px solid var(--rest);text-align:right;font-weight:400;vertical-align:top}th:first-child{text-align:left;padding-left:0;min-width:200px}td,thead th{white-space:nowrap}thead th{border:0;color:var(--dim);font-size:14px}.now>*,.all>tr>*{font-weight:600}.all>tr>*{border-top:2px solid var(--ink)}
h4{font-weight:600;font-size:15px;margin:20px 0 6px}.where{list-style:none;padding:0;columns:3 230px;column-gap:28px;font-size:15px}.where li{display:flex;justify-content:space-between;gap:12px;margin:0;padding:4px 0;border-top:1px solid var(--rest);break-inside:avoid}.where span+span{white-space:nowrap;font-variant-numeric:tabular-nums}
.ask{border-top:2px solid var(--ink);padding:16px 0 20px;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:10px 28px}
.ask p+p{margin-top:8px}.hold{color:var(--dim)}
.act{display:flex;flex-wrap:wrap;gap:8px;align-content:start}
button{font:600 15px/1.2 inherit;font-family:inherit;min-height:44px;padding:0 16px;border:1.5px solid var(--ink);background:none;color:var(--ink);cursor:pointer}
button.main,button[aria-pressed=true]{background:var(--ink);color:var(--bg)}button:disabled{opacity:.5;cursor:default}
:focus-visible{outline:3px solid #2f6bff;outline-offset:2px}
textarea{width:100%;min-height:76px;font:16px/1.4 inherit;font-family:inherit;padding:10px;border:1.5px solid var(--dim);background:var(--bg);color:var(--ink)}
.said{flex-basis:100%;font-size:15px}
.pack{display:grid;grid-template-columns:minmax(0,1fr) 170px;gap:4px 24px;padding:12px 0;border-top:1px solid var(--rest)}
.pack p{color:var(--dim);font-size:15px}.pack strong{font-weight:600}.pack>span{text-align:right}.steps{display:flex;gap:3px;margin-top:6px}.steps i{flex:1;height:6px;background:var(--rest)}.steps .on{background:var(--proven)}
.areas{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:3px}.areas div{background:var(--plane);padding:14px 16px}.areas p{font-size:15px}
small{color:var(--dim);font-size:13px}a{color:inherit}
@media screen and (max-width:760px){.pdf{margin-left:0}th,td{padding-left:7px;font-size:14px}thead th{font-size:12px}th:first-child{min-width:104px}tr>:nth-child(6){display:none}td:last-child{white-space:normal;overflow-wrap:normal}.brief,.ask{grid-template-columns:minmax(0,1fr)}.brief>div+div{border-left:0;border-top:1px solid var(--bg)}.pack{grid-template-columns:minmax(0,1fr) 110px}}`

/** Verkleinert, damit A4 dieselbe Anordnung zeigt wie ein breites Fenster. Was nur am Bildschirm hilft, fällt weg. */
const PRINT = `
@media print{
:root,:root[data-theme]{color-scheme:light}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font-family:"Hanken Grotesk",system-ui,"Segoe UI","Helvetica Neue",Arial,"Liberation Sans",sans-serif}
main{zoom:.8;max-width:none;padding:0}.paper{display:block}.screen,.act,.pdf{display:none!important}
.paper{color:var(--dim)}h1+.paper{margin-top:14px;font-size:18px;color:var(--ink)}.paper.note{font-size:15px;margin:0 0 10px}.key+.paper{margin:8px 0 0}
h2{margin-top:40px}h2,h3,h4,.note,.strand>p,.strand .nums,.track,thead{break-after:avoid}.all{break-before:avoid}
.sum,.nums,.track,tr,.key,.ask,.pack,.areas>div,li{break-inside:avoid}p{orphans:3;widows:3}.nums{grid-template-columns:repeat(4,1fr)}
.ask{grid-template-columns:minmax(0,1fr)}a{text-decoration:none}
}`

/** Ein Text aus den Laufdateien in CSS: Jedes Zeichen, das kein Buchstabe und keine Ziffer ist, steht als Nummer. */
const cssText = (value: string): string =>
  `"${value.replace(/[^\p{L}\p{N}]/gu, (char) => `\\${(char.codePointAt(0) ?? 0).toString(16)} `)}"`

/** So viel vom Titel passt neben den Stand; mehr liefe in ihn hinein. */
const HEAD = 80
const shortened = (title: string): string => {
  const chars = [...title]
  return chars.length > HEAD ? `${chars.slice(0, HEAD).join('').trimEnd()}…` : title
}

/** Seitenrand mit Titel und Stand ab der zweiten Seite und der Seitenzahl auf jeder. */
const margins = (title: string, updated: string): string => {
  const { before, between } = TEXT.pageNumber
  const look = 'font:9pt system-ui,sans-serif;color:#55554f'
  return `
@page{size:A4 portrait;margin:17mm 14mm 16mm;@top-left{content:${cssText(shortened(title))};${look}}@top-right{content:${cssText(updated)};${look}}@bottom-right{content:${cssText(before)} counter(page) ${cssText(between)} counter(pages);${look}}}
@page:first{margin-top:14mm;@top-left{content:none}@top-right{content:none}}`
}

export const css = (title: string, updated: string): string => SCREEN + margins(title, updated) + PRINT
