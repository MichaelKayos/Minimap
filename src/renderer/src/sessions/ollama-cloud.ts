/**
 * Welche Modelle von Ollama in der Cloud laufen (agent-inbox/61). Der Server weiß es, auch bei einer Kopie unter eigenem
 * Namen; was er einmal gesagt hat, gilt für das ganze Fenster. Vorher zählt, was der Name sagt.
 */
import { isCloudName, type OllamaModel } from '../../../shared/sessions/ollama'

const told = new Map<string, boolean>()

/** Merkt sich, was der Server zu seinen Modellen gesagt hat. */
export function learnCloudModels(models: readonly Pick<OllamaModel, 'name' | 'cloud'>[]): void {
  for (const { name, cloud } of models) told.set(name, cloud === true)
}

/** Ob ein Modell in der Cloud läuft. */
export const isCloudModel = (name: string): boolean => told.get(name) ?? isCloudName(name)
