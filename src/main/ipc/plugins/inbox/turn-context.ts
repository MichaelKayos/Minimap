import { mergeTemplates } from '../../../../shared/workflow/templates'
import type { AbsolutePath } from '../../../../shared/brands'
import { writeInboxAnswer, type InboxThreadWriter } from '../../../agent-inbox'
import type { AppFiles } from '../../../host'
import type { EnvironmentFiles } from '../../../ports/environment-files'
import { localTemplates, readTemplateLists } from '../../../workflow'

export function inboxTurnContext(
  files: EnvironmentFiles,
  appFiles: AppFiles,
  writer: InboxThreadWriter,
  readCheckout: (root: AbsolutePath) => Promise<string | null | undefined>
) {
  return {
    writeAnswer: (root: AbsolutePath, answer: Parameters<typeof writeInboxAnswer>[2], live: () => Promise<boolean>) =>
      writeInboxAnswer(writer, root, answer, live),
    async sourceMatches(
      root: AbsolutePath,
      {
        threadId,
        messageId,
        fingerprint,
        checkout
      }: {
        threadId: string
        messageId: string
        fingerprint: string
        checkout: string | null
      }
    ): Promise<boolean> {
      return (
        (await readCheckout(root)) === checkout &&
        (await writer.sourceMatches(root, threadId, messageId, fingerprint)) &&
        (await readCheckout(root)) === checkout
      )
    },
    async templateOf(root: AbsolutePath, id: string): Promise<string | undefined> {
      const { repo, local } = await readTemplateLists(files, root, localTemplates({ appFiles }))
      const selected = mergeTemplates(repo, local).find((template) => template.id === id)
      // Das Turn-Profil kann die Anforderungen einer interaktiven Vorlage nicht belegen.
      return selected?.agent ? undefined : selected?.prompt
    }
  }
}
