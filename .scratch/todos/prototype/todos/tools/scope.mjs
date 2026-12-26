// Vue-scoped CSS nachbilden: an jeden Selektor `:where(.v-x, .v-x *)` hängen (wie [data-v-x] am letzten Teil).
export function scopeCss(css, cls) {
  css = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const mark = `:is(.${cls}, .${cls} *)`
  let out = '', i = 0
  while (i < css.length) {
    const open = css.indexOf('{', i)
    if (open < 0) { out += css.slice(i); break }
    const prelude = css.slice(i, open)
    let depth = 1, j = open + 1
    while (j < css.length && depth) { if (css[j] === '{') depth++; else if (css[j] === '}') depth--; j++ }
    const body = css.slice(open + 1, j - 1)
    const p = prelude.trim()
    if (/^@(media|container|supports|layer)/.test(p)) out += `${p} {${scopeCss(body, cls)}}\n`
    else if (p.startsWith('@')) out += `${p} {${body}}\n`
    else {
      const sels = splitTop(p).map((s) => {
        s = s.trim()
        const pe = s.search(/::[a-z-]+(\([^)]*\))?$/)
        return pe >= 0 ? s.slice(0, pe) + mark + s.slice(pe) : s + mark
      })
      out += `${sels.join(',\n')} {${body}}\n`
    }
    i = j
  }
  return out
}
function splitTop(s) {
  const parts = []; let depth = 0, cur = ''
  for (const c of s) { if (c === '(') depth++; if (c === ')') depth--; if (c === ',' && !depth) { parts.push(cur); cur = '' } else cur += c }
  parts.push(cur); return parts
}
