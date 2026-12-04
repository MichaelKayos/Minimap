/** Zeitmessungen aus dem Hauptprozess; sie stehen in shared, damit auch Adapter messen. */
export { collectTimings, timeOperation, timingSink, type TimedOperation } from '../shared/timing'
