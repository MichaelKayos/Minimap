import type { EcsModel } from '@src/main/ports/ecs-model'

/** Kein Produktmodell: So antwortet der Behälter, solange das Design-Studio aus ist (studio-ecs/33). */
export const noEcsModel = (): EcsModel | undefined => undefined
