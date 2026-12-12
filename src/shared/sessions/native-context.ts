import * as v from 'valibot'

export const maxContextBytes = 65536
// JSON Schema kennt kein i-Flag. Die festen Endungen gelten auch in gemischter Schreibweise.
const extensions = 'txt|md|log|csv|json|xml|html|css|js|ts|vue|py|rs|go|java|yaml|yml|toml'.replace(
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
const text = v.pipe(v.string(), v.maxLength(maxContextBytes))
export const attachments = v.optional(v.pipe(v.array(v.strictObject({ name: attachmentName, text })), v.maxLength(8)))
export const contents = v.optional(
  v.pipe(v.array(v.strictObject({ index: v.pipe(v.number(), v.safeInteger(), v.minValue(0)), text })), v.maxLength(50))
)
export const skillId = v.pipe(v.string(), v.maxLength(128), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/))
