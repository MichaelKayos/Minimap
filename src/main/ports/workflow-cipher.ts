/** Ausschließlich verschlüsselte Werte verlassen den lokalen Speicher zur Ablage. */
type CipherValue = { value: string } | { reason: 'unavailable' }
export interface WorkflowCipher {
  seal(value: string): Promise<CipherValue>
  open(ciphertext: string): Promise<CipherValue>
}
