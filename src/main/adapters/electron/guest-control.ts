import type { GuestControl, DocumentRef } from '../../ports/browser-host'
import type { ViewportSize } from '../../../shared/browser'
import type { GuestCommand } from './guest-inspect'
import type { DeviceMetrics } from './guest-geometry'
import { isRefused } from './guest-cdp'

// Fester CDP-Aufruf mit getrenntem Textargument. Keine Selektoren, Eingabewerte,
// Tastenkürzel, Spezialfelder oder Felder in eingebetteten Dokumenten.
const FILL = `function (text) {
  if (!this.isConnected || window!==window.top || this.ownerDocument!==document) return false;
  const input=this instanceof HTMLInputElement && ['text','search'].includes(this.type);
  if (!input && !(this instanceof HTMLTextAreaElement)) return false;
  if (this.disabled || this.readOnly || this.matches(':disabled') || !this.checkVisibility({opacityProperty:true,visibilityProperty:true})) return false;
  if (this.autocomplete && !['off','on'].includes(this.autocomplete)) return false;
  const names=[this.name,this.id,this.placeholder,this.getAttribute('aria-label')].join(' ');
  if (/passw|passcode|secret|token|credit|card|pin\\b|otp|cvc|cvv|auth|payment|api.?key/i.test(names)) return false;
  if (this.maxLength>=0 && text.length>this.maxLength) return false;
  const proto=input?HTMLInputElement.prototype:HTMLTextAreaElement.prototype;
  Object.getOwnPropertyDescriptor(proto,'value').set.call(this,text);
  this.dispatchEvent(new Event('input',{bubbles:true}));
  return true;
}`
const refused = { reason: 'blocked-origin' } as const
const failed = { reason: 'failed' } as const
async function type(command: GuestCommand, document: DocumentRef, id: number, text: string, allowed: () => boolean) {
  const resolved = await command<{ object?: { objectId?: string } }>(document, 'DOM.resolveNode', { backendNodeId: id })
  if (isRefused(resolved)) return resolved
  const objectId = resolved.object?.objectId
  if (!objectId || !allowed()) return refused
  const result = await command<{ exceptionDetails?: unknown; result?: { value?: unknown } }>(
    document,
    'Runtime.callFunctionOn',
    {
      objectId,
      functionDeclaration: FILL,
      arguments: [{ value: text }],
      returnByValue: true
    }
  )
  if (isRefused(result)) return result
  if (result.exceptionDetails || result.result?.value !== true) return failed
  return true as const
}
async function resize(
  command: GuestCommand,
  document: DocumentRef,
  metrics: DeviceMetrics,
  apply: (metrics: DeviceMetrics) => void
) {
  const updated = await command(document, 'Emulation.setDeviceMetricsOverride', metrics)
  if (isRefused(updated)) return updated
  apply(metrics)
  // Page.getLayoutMetrics zieht bei sichtbarer Scrollleiste deren Breite ab.
  // Nur die festen Layoutmaße lesen, ohne Ausdrücke oder Selektoren aus der Seite.
  const read = await command<{ result?: { value?: unknown } }>(document, 'Runtime.evaluate', {
    expression: '[window.innerWidth,window.innerHeight]',
    returnByValue: true,
    throwOnSideEffect: true
  })
  if (isRefused(read)) return read
  const actual = read.result?.value
  return Array.isArray(actual) && actual[0] === metrics.width && actual[1] === metrics.height ? (true as const) : failed
}
export function createGuestControl(
  command: GuestCommand,
  viewport: () => ViewportSize,
  visible: () => boolean,
  apply: (metrics: DeviceMetrics) => void
): GuestControl {
  return async (document, action, allowed) => {
    const canAct = () => visible() && allowed()
    if (!canAct()) return refused
    if (action.kind === 'type') return type(command, document, action.node, action.text, canAct)
    const { width, height } = viewport()
    if (!width || !height) return failed
    if (action.kind === 'viewport')
      return resize(
        command,
        document,
        {
          width: action.width,
          height: action.height,
          deviceScaleFactor: 0,
          mobile: false,
          scale: Math.min(width / action.width, height / action.height)
        },
        apply
      )
    const result = await command(document, 'Input.dispatchMouseEvent', {
      type: 'mouseWheel',
      x: Math.floor(width / 2),
      y: Math.floor(height / 2),
      deltaX: 0,
      deltaY: action.deltaY
    })
    return isRefused(result) ? result : true
  }
}
