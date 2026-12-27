/**
 * Laufzeit von `@minimap/extension-api` (erweiterungen/09): nur `defineExtension`. Im Fenster und im
 * Erweiterungs-Host stellt Minimap dieses Modul selbst bereit (Q14); ein Bündel importiert es, statt es
 * einzubauen. Die API kommt beim ersten Gebrauch als Kontextobjekt, nie als Import (Q17).
 */
export const defineExtension = (extension) => extension
