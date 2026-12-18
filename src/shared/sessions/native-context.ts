import * as v from 'valibot'

// Gemeinsames Speicherbudget für den gesamten Auftrag vor der Base64-Kodierung.
export const maxContextBytes = 16 * 1024 * 1024
export const imageFile = /\.(?:png|jpe?g|webp)$/i
export const officeFile = /\.(?:docx|xlsx)$/i
// JSON Schema kennt kein i-Flag. Die festen Endungen gelten auch in gemischter Schreibweise.
const extensions =
  'txt|md|log|csv|tsv|json|xml|html|css|js|ts|vue|py|rs|go|java|yaml|yml|toml|docx|xlsx|png|jpg|jpeg|webp'.replace(
    /[a-z]/g,
    (letter) => '[' + letter + letter.toUpperCase() + ']'
  )
const fileName = new RegExp(String.raw`^[^\\/:*?"<>|]+\.(?:${extensions})$`)
export const attachmentName = v.pipe(
  v.string(),
  v.maxLength(200),
  v.check((name) => Array.from(name).every((char) => char.charCodeAt(0) >= 32)),
  v.regex(fileName)
)
// Bilddaten sind nur Teil der Übertragung, im Verlauf bleibt der Name.
const text = v.pipe(v.string(), v.maxLength(4 * Math.ceil(maxContextBytes / 3) + 32))
export const attachments = v.optional(
  v.pipe(
    v.array(v.strictObject({ name: attachmentName, text })),
    v.maxLength(8),
    v.check(
      (items) => items.reduce((size, item) => size + item.text.length, 0) <= 4 * Math.ceil(maxContextBytes / 3) + 256
    )
  )
)
export const contents = v.optional(
  v.pipe(v.array(v.strictObject({ index: v.pipe(v.number(), v.safeInteger(), v.minValue(0)), text })), v.maxLength(50))
)
export const skillId = v.pipe(v.string(), v.maxLength(128), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/))
