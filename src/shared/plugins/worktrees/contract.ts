/**
 * Die Daten der Kern-Erweiterung `worktrees` samt ihrem Vertrag, für Haupt, Preload und `src/shared/contract/index.ts`.
 * Getrennt von `./index.ts`, damit die Schemas nicht im Einstieg der Oberfläche landen (`npm run budget`).
 */
import { worktrees } from '../../contract/worktrees'
import { withContract } from '../define'
import { worktreesPlugin } from './index'

export const worktreesWithContract = withContract(worktreesPlugin, { worktrees })
