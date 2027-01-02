/** Dateien und Verweise der eigenen Umgebung lesen (dateien/93), mit den Schemas der Vorschau und der Suche. */
import * as v from 'valibot'
import { entry, filledPath, filledEntry } from '../../util/value-schemas'
import { targetOutput, checkedPaths, checkedFiles } from '../../file-list-schemas'
import { reviewVersion, markdownVersion } from '../../file-preview-schemas'
import { reviewPath, reviewList } from '../../review-notes'
import { excerptInput, excerptOutput, linksOutput, suggestionsOutput } from '../../file-search-schemas'
import { PREVIEW_IMAGE_BYTES } from '../../explorer'
import { defineOperation } from '../define-operation'

const read = { useCase: 'read-files', access: 'see', effect: 'read', needsApp: true, reasons: {} } as const

export const filesLinkTarget = defineOperation({
  ...read,
  id: 'files.link-target',
  input: v.strictObject({ path: entry }),
  output: targetOutput,
  description: 'Resolve a relative path to a file or folder in your environment. Returns null if missing.'
})

export const filesExistingFiles = defineOperation({
  ...read,
  id: 'files.existing-files',
  input: v.strictObject({ paths: checkedPaths }),
  output: checkedFiles,
  description:
    'Check relative paths in order. Each result is the path as spelled on disk or null for a missing, inaccessible or non-file entry.'
})

export const filesReviewSource = defineOperation({
  ...read,
  id: 'files.review-source',
  input: reviewVersion,
  output: v.nullable(v.string()),
  description:
    'Read Markdown text if its SHA-256 after LF normalization matches version, otherwise null. Only the owner sees drafts.'
})

export const filesReviewCurrent = defineOperation({
  ...read,
  id: 'files.review-current',
  input: reviewVersion,
  output: v.boolean(),
  description: 'Whether files.review-source would return text for this Markdown path and version.'
})

export const filesMarkdownCurrent = defineOperation({
  ...read,
  id: 'files.markdown-current',
  input: v.strictObject(markdownVersion.entries),
  output: v.boolean(),
  description:
    'Whether the bytes of a Markdown file on disk still have the SHA-1 in expectedHash, including any byte order mark.'
})

// SVG und Umleitungen lassen sich nicht als MCP-Bild darstellen. Wie bei board.point-asset stehen die Bytes im Wert.
const image = v.strictObject({
  mimeType: v.string(),
  bytes: v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(PREVIEW_IMAGE_BYTES)),
  data: v.pipe(v.string(), v.base64())
})
const imageReasons = { 'too-large': 'other', type: 'other', failed: 'other' } as const

export const filesExternalImage = defineOperation({
  ...read,
  id: 'files.external-image',
  input: v.strictObject({ address: filledPath, once: v.optional(v.boolean(), false) }),
  output: v.union([image, v.strictObject({ redirect: v.string() })]),
  reasons: { ...imageReasons, approval: 'other', blocked: 'other' },
  description:
    'Load an image as base64 from a host allowed in this environment. Only the owner can grant access once. A redirect to a new host may require separate approval.'
})

export const filesDocumentImage = defineOperation({
  ...read,
  id: 'files.document-image',
  input: v.strictObject({ path: filledEntry }),
  output: image,
  reasons: { ...imageReasons, missing: 'absent', 'not-a-file': 'other' },
  description:
    'Read a local document image, including SVG, as base64 with its media type and byte count. reply-too-large: the image does not fit in one reply.'
})

export const filesReviewNotes = defineOperation({
  ...read,
  id: 'files.review-notes',
  input: v.strictObject({ path: v.pipe(reviewPath, v.brand('EntryPath')) }),
  output: reviewList,
  description:
    'List the review notes for a document by relative path, with their versions and the number of unreadable notes.'
})

export const filesLinkExcerpt = defineOperation({
  ...read,
  id: 'files.link-excerpt',
  input: v.strictObject(excerptInput.entries),
  output: excerptOutput,
  description:
    'Preview a relative path. For a file, choose a heading or a range of lines starting at one. For a folder, list up to eight names.'
})

export const filesMarkdownLinks = defineOperation({
  ...read,
  id: 'files.markdown-links',
  input: v.strictObject({ path: filledEntry }),
  output: linksOutput,
  description: 'List incoming and outgoing Markdown links for one document by relative path in the environment index.'
})

export const filesMarkdownSuggestions = defineOperation({
  ...read,
  id: 'files.markdown-suggestions',
  input: v.strictObject({}),
  output: suggestionsOutput,
  description:
    'Find Markdown link targets in the environment index, including documents, their headings and other files.'
})

export const fileReads = [
  filesLinkTarget,
  filesExistingFiles,
  filesReviewSource,
  filesReviewCurrent,
  filesMarkdownCurrent,
  filesExternalImage,
  filesDocumentImage,
  filesReviewNotes,
  filesLinkExcerpt,
  filesMarkdownLinks,
  filesMarkdownSuggestions
] as const
