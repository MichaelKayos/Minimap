// Selektoren mit der Bedeutung aus WebdriverIO für `find` und `findAll`; aus harness.mjs herausgezogen.

const quote = (text) => {
  if (!text.includes('"')) return `"${text}"`
  if (!text.includes("'")) return `'${text}'`
  return `concat(${text
    .split('"')
    .map((part) => `"${part}"`)
    .join(`, '"', `)})`
}

/**
 * Übersetzt einen Selektor in einen für Playwright:
 * - `tag=Text` und `tag*=Text`: Element mit genau diesem bzw. diesen Text enthaltend
 *   (normalize-space, auch versteckter Text), `tag` darf `.klasse`, `#id` oder
 *   `[attr="wert"]` tragen oder fehlen;
 * - `//…` und `(//…)`: XPath; innerhalb eines Elements relativ zu ihm;
 * - alles andere: CSS.
 */
export function selector(text) {
  if (text.startsWith('//') || text.startsWith('(//') || text.startsWith('./'))
    return `xpath=${text.startsWith('//') ? `.${text}` : text}`
  const match = /^([a-zA-Z0-9-]*)((?:[.#][\w-]+)*)((?:\[[^\]]+\])*)(\*?)=([\s\S]+)$/.exec(text)
  if (!match || /[\s>~+]/.test((match[1] ?? '') + (match[2] ?? ''))) return text
  const [, tag, classes = '', attributes = '', partial, content] = match
  const conditions = []
  for (const [, sign, name] of classes.matchAll(/([.#])([\w-]+)/g)) {
    conditions.push(
      sign === '#' ? `@id=${quote(name)}` : `contains(concat(" ", normalize-space(@class), " "), ${quote(` ${name} `)})`
    )
  }
  for (const [, name, value] of attributes.matchAll(/\[([\w-]+)(?:=["']?([^"'\]]*)["']?)?\]/g)) {
    conditions.push(value === undefined ? `@${name}` : `@${name}=${quote(value)}`)
  }
  conditions.push(partial ? `contains(., ${quote(content)})` : `normalize-space(.)=${quote(content)}`)
  return `xpath=.//${tag || '*'}[${conditions.join(' and ')}]`
}
