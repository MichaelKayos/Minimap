/** Die Dateioperationen bewahren Bilder samt SVG und prüfen das Ziel auch für Fragen an den Index (dateien/93). */
import { expect, it } from 'vitest'
import * as v from 'valibot'
import { fileReadHandlers } from '@src/main/agent-api/files/read-handlers'
import { createFileReading } from '@src/main/explorer/file-reading'
import { filesDocumentImage, filesExternalImage } from '@src/shared/agent-api/operations/read-files'
import { absolutePath, entryPath } from '@src/shared/brands'
import { memoryFiles } from '@tests/fakes/memory-files'
import { noServices } from '@tests/fakes/agent-board'

const environment = absolutePath('/projekt')
const caller = { kind: 'plugin', id: 'probe', environment } as const
const request = { caller, scope: { environment, pageIncluded: true }, signal: new AbortController().signal }

const svg = '<svg xmlns="http://www.w3.org/2000/svg"><title>Tür</title></svg>'
const handlers = fileReadHandlers({
  services: noServices,
  fileReading: createFileReading({
    files: memoryFiles({ 'bild.svg': svg }),
    host: 'linux',
    editor: { readDraft: () => ({ draft: null }), confirmations: () => undefined },
    imageNetwork: async () => ({ redirect: 'https://anderes.example/build.svg' }),
    rules: (root) => (root === environment ? { 'bilder.example': 'allow' } : {})
  })
})

it('liefert ein SVG als Base64 mit der Länge in Bytes', async () => {
  const result = await handlers['files.document-image'].run({ ...request, input: { path: entryPath('bild.svg') } })
  expect('ok' in result && v.parse(filesDocumentImage.output, result.value)).toEqual({
    mimeType: 'image/svg+xml',
    bytes: Buffer.byteLength(svg),
    data: Buffer.from(svg).toString('base64')
  })
})

it('folgt ohne Freigabe keiner Umleitung zu einem anderen Host', async () => {
  const input = v.parse(filesExternalImage.input, { address: 'https://bilder.example/a.jpg' })
  expect(await handlers['files.external-image'].run({ ...request, input })).toEqual({
    ok: true,
    value: { redirect: 'https://anderes.example/build.svg' }
  })
})

it('weist einen Pfad nach außen schon vor dem Zugriff auf den Index ab', async () => {
  const input = { path: entryPath('../außen.md') }
  expect(await handlers['files.markdown-links'].run({ ...request, input })).toEqual({ reason: 'outside-scope' })
})
