/** Text auf eine Länge bringen, ohne ein Zeichenpaar (etwa ein Emoji) in der Mitte zu trennen. */

/** Der Anfang, höchstens `limit` Zeichen. */
export const startOf = (text: string, limit: number): string =>
  text.length <= limit ? text : text.slice(0, limit).replace(/[\ud800-\udbff]$/, '')

/** Das Ende, höchstens `limit` Zeichen. */
export const endOf = (text: string, limit: number): string =>
  text.length <= limit ? text : text.slice(-limit).replace(/^[\udc00-\udfff]/, '')

/** Der Anfang mit Auslassung, sie mitgezählt höchstens `limit` Zeichen. */
export const shortened = (text: string, limit: number): string =>
  text.length <= limit ? text : startOf(text, limit - 1) + '…'
