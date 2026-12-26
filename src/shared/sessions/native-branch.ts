/**
 * Woraus ein nativer Chat entstand (remote-control/67): beim Abzweigen aus einem, beim Zusammenführen aus mehreren. Die
 * Angabe steht am gespeicherten Chat; aus allen zusammen ergibt sich der Gesprächsbaum.
 */
import * as v from 'valibot'
import { identifier, nativeSessionId } from './native-values'

/** So viele Zweige lassen sich höchstens zusammenführen. */
export const MAX_ORIGINS = 20

/** `turn`: der letzte Auftrag dieses Chats, den der neue kennt; ohne kennt er von ihm noch keinen. */
const origin = v.strictObject({ sessionId: nativeSessionId, turn: v.optional(identifier) })
export type NativeOrigin = v.InferOutput<typeof origin>

/** Leer: ein eigener Baum. */
export const nativeBranch = v.strictObject({ from: v.pipe(v.array(origin), v.maxLength(MAX_ORIGINS)) })
