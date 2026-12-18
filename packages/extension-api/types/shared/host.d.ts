// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/** Was die Oberfläche über das System weiß, auf dem die App läuft. */
export interface HostInfo {
    id: 'darwin' | 'win32' | 'linux';
    /** Build-Nummer von Windows. xterm.js rechnet damit Umbruch und Größe für ConPTY. */
    windowsBuild?: number;
}
/** `version` wie `os.release()` oder `process.getSystemVersion()`, etwa „10.0.26300“. */
export declare function hostInfo(platform: string, version: string): HostInfo;
