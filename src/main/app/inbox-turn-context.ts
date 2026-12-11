import { mergeTemplates } from '../../shared/workflow/templates'
import type { AbsolutePath } from '../../shared/brands'
import { writeInboxAnswer, type InboxThreadWriter } from '../agent-inbox'
import type { AppFiles } from '../host'
import type { EnvironmentFiles } from '../ports/environment-files'
import { localTemplates, readTemplateLists } from '../workflow'

export function inboxTurnContext(files: EnvironmentFiles, appFiles: AppFiles, writer: InboxThreadWriter) {
  return {
    writeAnswer: (root: AbsolutePath, answer: Parameters<typeof writeInboxAnswer>[2]) =>
      writeInboxAnswer(writer, root, answer),
    async templateOf(root: AbsolutePath, id: string): Promise<string | undefined> {
      const { repo, local } = await readTemplateLists(files, root, localTemplates({ appFiles }))
      return mergeTemplates(repo, local).find((template) => template.id === id)?.prompt
    }
  }
}
