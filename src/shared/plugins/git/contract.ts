/**
 * Die Daten der Kern-Erweiterung `git` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { git } from '../../contract/git'
import { gitActions } from '../../contract/git-actions'
import { gitBar } from '../../contract/git-bar'
import { withContract } from '../define'
import { gitPlugin } from './index'

export const gitWithContract = withContract(gitPlugin, { git, gitActions, gitBar })
