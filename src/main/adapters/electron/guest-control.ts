import type { GuestControl, DocumentRef } from '../../ports/browser-host'
import type { ViewportSize } from '../../../shared/browser'
import type { GuestCommand } from './guest-inspect'
import type { DeviceMetrics } from './guest-geometry'
import { isRefused } from './guest-cdp'

// Fester CDP-Aufruf mit getrenntem Textargument. Keine Selektoren, Eingabewerte,
// Tastenkürzel, Spezialfelder oder Felder in eingebetteten Dokumenten. Exportiert
// nur für den Test der Seitenfunktion.
export const FILL = `function (text) {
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
// Genau eine sichtbare, nicht gesperrte Option mit diesem Namen in einer einfachen Auswahlliste; sonst nichts.
export const SELECT = `function (label) {
  if (!this.isConnected || window!==window.top || this.ownerDocument!==document) return false;
  if (!(this instanceof HTMLSelectElement) || this.multiple) return false;
  if (this.disabled || this.matches(':disabled') || !this.checkVisibility({opacityProperty:true,visibilityProperty:true})) return false;
  const wanted=label.trim();
  const found=Array.from(this.options).filter((option)=>!option.disabled && !option.hidden && String(option.label || option.text).trim()===wanted);
  if (found.length!==1) return false;
  if (found[0].selected) return true;
  found[0].selected=true;
  this.dispatchEvent(new Event('input',{bubbles:true}));
  this.dispatchEvent(new Event('change',{bubbles:true}));
  return true;
}`
const refused = { reason: 'blocked-origin' } as const
const failed = { reason: 'failed' } as const
/** Ruft die feste Seitenfunktion `declaration` auf dem Knoten `id` mit `value` als getrenntem Argument auf. */
async function callOn(
  command: GuestCommand,
  document: DocumentRef,
  id: number,
  declaration: string,
  value: string,
  allowed: () => boolean
) {
  const resolved = await command<{ object?: { objectId?: string } }>(document, 'DOM.resolveNode', { backendNodeId: id })
  if (isRefused(resolved)) return resolved
  const objectId = resolved.object?.objectId
  if (!objectId || !allowed()) return refused
  const result = await command<{ exceptionDetails?: unknown; result?: { value?: unknown } }>(
    document,
    'Runtime.callFunctionOn',
    {
      objectId,
      functionDeclaration: declaration,
      arguments: [{ value }],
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
/** Ein Mausrad an einem Punkt des Viewports, ohne Tasteneingabe. */
async function wheel(command: GuestCommand, document: DocumentRef, deltaY: number, at: { x: number; y: number }) {
  const result = await command(document, 'Input.dispatchMouseEvent', {
    type: 'mouseWheel',
    x: Math.floor(at.x),
    y: Math.floor(at.y),
    deltaX: 0,
    deltaY
  })
  return isRefused(result) ? result : (true as const)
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
    if (action.kind === 'type') return callOn(command, document, action.node, FILL, action.text, canAct)
    if (action.kind === 'select') return callOn(command, document, action.node, SELECT, action.label, canAct)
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
    return wheel(command, document, action.deltaY, action.at ?? { x: width / 2, y: height / 2 })
  }
}
