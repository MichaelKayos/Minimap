/** Fragen zu Dateien und Verweisen (dateien/93). Auch für Fragen an den Index gilt die Pfadprüfung der Umgebung. */
import type { CallerInEnvironment } from '../../../shared/agent-api/caller'
import type { fileReads } from '../../../shared/agent-api/operations/read-files'
import type { AbsolutePath, EntryPath } from '../../../shared/brands'
import type { EnvironmentServices, KernelServices } from '../../ports/environment-services'
import type { FileReading, FileReaderView } from '../../ports/file-reading'
import { callerScope, type OperationHandlers } from '../gate'

export interface FileReadHandlerParts {
  services: EnvironmentServices<Pick<KernelServices, 'markdownIndex'>>
  fileReading?: FileReading | undefined
}

interface Target {
  caller: CallerInEnvironment
  environment: AbsolutePath
}

function imageAnswer({ mimeType, data }: { mimeType: string; data: Uint8Array }) {
  const bytes = data.byteLength
  // Die lokale Tür zählt auch den Text zur Antwort. Die Bytes darin nicht noch einmal senden.
  return {
    ok: true,
    value: { mimeType, bytes, data: Buffer.from(data.buffer, data.byteOffset, bytes).toString('base64') },
    text: JSON.stringify({ mimeType, bytes })
  } as const
}

export function fileReadHandlers({ services, fileReading }: FileReadHandlerParts): OperationHandlers<typeof fileReads> {
  function read<Input, Answer>(run: (view: FileReaderView, input: Input, target: Target) => Promise<Answer>) {
    return {
      scope: callerScope,
      async run({
        caller,
        input,
        scope: { environment }
      }: {
        caller: CallerInEnvironment
        input: Input
        scope: { environment: AbsolutePath }
      }) {
        return fileReading
          ? run(fileReading(environment, caller), input, { caller, environment })
          : ({ reason: 'operation-failed' } as const)
      }
    }
  }

  function content<Input extends { path: EntryPath }, Answer>(
    run: (view: FileReaderView, input: Input, target: Target) => Promise<Answer>
  ) {
    return read<Input, Answer | { reason: 'outside-scope' | 'credential-file' }>(async (view, input, target) => {
      const reason = await view.refusal(input.path, true)
      return reason ? { reason } : run(view, input, target)
    })
  }

  return {
    'files.link-target': read(async (view, { path }) => {
      const reason = await view.refusal(path, false)
      return reason ? { reason } : ({ ok: true, value: await view.linkTarget(path) } as const)
    }),
    'files.existing-files': read(
      async (view, { paths }) => ({ ok: true, value: await view.existingFiles(paths) }) as const
    ),
    'files.review-source': content(
      async (view, input) => ({ ok: true, value: await view.reviewSource(input) }) as const
    ),
    'files.review-current': content(
      async (view, input) => ({ ok: true, value: (await view.reviewSource(input)) !== null }) as const
    ),
    'files.markdown-current': content(
      async (view, input) => ({ ok: true, value: await view.markdownCurrent(input) }) as const
    ),
    'files.external-image': read(async (view, input) => {
      const image = await view.externalImage(input)
      if ('reason' in image) return image
      return 'redirect' in image ? ({ ok: true, value: image } as const) : imageAnswer(image)
    }),
    'files.document-image': content(async (view, { path }) => {
      const image = await view.documentImage(path)
      if ('reason' in image) return { reason: image.reason === 'outside' ? 'outside-scope' : image.reason } as const
      return imageAnswer(image)
    }),
    'files.review-notes': content(
      async (view, { path }) => ({ ok: true, value: await view.reviewNotes(path) }) as const
    ),
    'files.link-excerpt': content(async (view, input) => ({ ok: true, value: await view.linkExcerpt(input) }) as const),
    'files.markdown-links': content(async (_view, { path }, target) =>
      services.use('markdownIndex', target, async (index) => ({ ok: true, value: await index.links(path) }) as const)
    ),
    'files.markdown-suggestions': {
      scope: callerScope,
      run: ({ caller, scope: { environment } }) =>
        services.use('markdownIndex', { caller, environment }, async (index) => ({
          ok: true,
          value: await index.suggestions()
        }))
    }
  }
}
