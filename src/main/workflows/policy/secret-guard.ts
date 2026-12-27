import { createHmac, randomBytes } from 'node:crypto'
import type { AbsolutePath } from '../../../shared/brands'
import type { WorkflowProfile } from '../../ports/workflow-profile'
import type { WorkflowCipher } from '../../ports/workflow-cipher'
import { createLedger } from './ledger'

/** Der schnelle Vergleich gleitender Textfenster ist nur ein Vorfilter.
 * Ein Treffer muss mit dem pro Monitor neu geschlüsselten Prüfwert übereinstimmen.
 * Beide Werte bleiben im Speicher. In den App-Daten steht nur der verschlüsselte Wert. */
function pattern(value: string, key: Buffer) {
  const size = value.length
  const digest = (text: string) => createHmac('sha256', key).update(text, 'utf16le').digest('hex')
  const signature = digest(value)
  const factor = 257
  let power = 1
  let wanted = 0
  for (let i = 0; i < size; i++) {
    power = Math.imul(power, factor)
    wanted = (Math.imul(wanted, factor) + value.charCodeAt(i)) | 0
  }
  return { size, signature, power, wanted, factor, digest }
}

function matches(text: string, entry: ReturnType<typeof pattern>) {
  const { size, signature, power, wanted, factor, digest } = entry
  if (text.length < size) return false
  let window = 0
  for (let i = 0; i < text.length; i++) {
    window = (Math.imul(window, factor) + text.charCodeAt(i)) | 0
    if (i >= size) window = (window - Math.imul(power, text.charCodeAt(i - size))) | 0
    if (i + 1 < size || window !== wanted) continue
    if (digest(text.slice(i + 1 - size, i + 1)) === signature) return true
  }
  return false
}

export function createSecretGuard(data: WorkflowProfile, environment: AbsolutePath, cipher?: WorkflowCipher) {
  const key = randomBytes(32)
  const patterns = new Map<string, ReturnType<typeof pattern>>()
  const entries = createLedger(data, environment).read()?.secrets
  let available = entries?.length === 0
  function remember(name: string, value: string) {
    patterns.set(name, pattern(value, key))
  }
  async function load() {
    if (!entries || !cipher) return
    try {
      for (const entry of entries) {
        const read = await cipher.open(entry.ciphertext)
        if ('reason' in read || !read.value) return
        remember(entry.name, read.value)
      }
      available = true
    } catch {
      available = false
    }
  }
  const ready = available ? undefined : load()
  function contains(text: string) {
    if (!available) return true
    for (const entry of patterns.values()) if (matches(text, entry)) return true
    return false
  }
  return { ready, available: () => available, remember, contains }
}
