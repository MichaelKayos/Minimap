import { definePlugin } from '../define'
import type { ProbeData } from '../probe/data'

export const nutzerPlugin = definePlugin({ id: 'nutzer', uses: ['probe'] as const })

export const countOf = (data: ProbeData): number => data.count
