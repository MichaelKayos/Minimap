type Sequence = 'text' | 'escape' | 'escape-intermediate' | 'csi' | 'osc' | 'string'

/** Folgen, die mit einem C1-Zeichen oder mit ESC beginnen. */
function introducer(code: number): Sequence | undefined {
  switch (code) {
    case 0x1b:
      return 'escape'
    case 0x9b: // CSI
      return 'csi'
    case 0x9d: // OSC
      return 'osc'
    case 0x90: // DCS
    case 0x98: // SOS
    case 0x9e: // PM
    case 0x9f: // APC
      return 'string'
  }
}

function afterEscape(code: number): Sequence {
  switch (code) {
    case 0x5b: // [
      return 'csi'
    case 0x5d: // ]
      return 'osc'
    case 0x50: // P
    case 0x58: // X
    case 0x5e: // ^
    case 0x5f: // _
      return 'string'
    default:
      return code < 0x30 ? 'escape-intermediate' : 'text'
  }
}

function afterCode(sequence: Sequence, code: number): Sequence {
  if (code === 0x18 || code === 0x1a || code === 0x9c) return 'text' // CAN, SUB, ST
  const start = introducer(code)
  if (start) return start
  if (sequence === 'osc') return code === 0x07 ? 'text' : sequence
  return continueSequence(sequence, code)
}

function continueSequence(sequence: Sequence, code: number): Sequence {
  if (code < 0x20 || code === 0x7f) return sequence
  switch (sequence) {
    case 'escape':
      return afterEscape(code)
    case 'escape-intermediate':
      return code >= 0x30 ? 'text' : sequence
    case 'csi':
      return code >= 0x40 && code < 0x7f ? 'text' : sequence
    case 'text':
    case 'osc':
    case 'string':
      return sequence
  }
}

/** Verfolgt Folge- und Zeichengrenzen ohne Rückhalt von Ausgabedaten. */
export function terminalStreamBoundary() {
  let sequence: Sequence = 'text'
  let highSurrogate = false
  return {
    atBoundary: (): boolean => sequence === 'text' && !highSurrogate,
    read(code: number): void {
      sequence = afterCode(sequence, code)
      highSurrogate = code >= 0xd800 && code <= 0xdbff
    }
  }
}
