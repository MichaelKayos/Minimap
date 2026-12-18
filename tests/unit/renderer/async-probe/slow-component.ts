/**
 * Eine verzögert geladene Komponente, wie sie `defineAsyncComponent` lädt: Ihr Modul wartet erst und lädt dann ein
 * weiteres. Endet der Test vorher, endete das zweite Laden ohne `setup-dom.ts` nach dem Abbau der Umgebung
 * (infrastructure/27: „Cannot load … after the environment was torn down“).
 */
await new Promise((resolve) => setTimeout(resolve, 50))
const { Inner } = await import('./inner-component')

export default Inner
