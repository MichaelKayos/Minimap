import type { AbsolutePath } from '../../shared/brands'
import type { PersonalTarget, PrResult } from '../../shared/pull-requests'

export interface PersonalGit {
  /** Parallele Fenster teilen die laufende Einrichtung derselben persönlichen Arbeitskopie. */
  once(project: string, operation: () => Promise<PrResult<PersonalTarget>>): Promise<PrResult<PersonalTarget>>
  username(): Promise<string>
  checkout(root: AbsolutePath, username: string): Promise<PrResult<AbsolutePath>>
  advance(
    folder: AbsolutePath,
    branch: string,
    draft: string | undefined,
    permitted: () => boolean
  ): Promise<PrResult<PersonalTarget['sync']>>
}
