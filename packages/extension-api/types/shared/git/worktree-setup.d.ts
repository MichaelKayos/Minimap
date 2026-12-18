// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/** Wo die Datei im Worktree liegt. */
export declare const WORKTREE_CONFIG = ".minimap/worktree.json";
/** Welche Befehle gelten: `windows` unter Windows, `posix` unter macOS und Linux. */
export type SetupSystem = 'windows' | 'posix';
/**
 * Die Befehle aus `.minimap/worktree.json` für `system`; `undefined`, wenn die
 * Datei fehlt, kein JSON ist oder für dieses System nichts nennt.
 */
export declare function configuredSetup(text: string | undefined, system: SetupSystem): string[] | undefined;
/** Die Namen aller Lockdateien, nach denen Minimap im Worktree sieht. */
export declare const lockfileNames: () => string[];
/** Woher die Befehle kommen: aus der Datei oder aus der Lockdatei. */
export interface SetupPlan {
    source: 'config' | 'lockfile';
    commands: string[];
}
/**
 * Hat der Nutzer genau diese Befehle zugelassen (Q34)? Nur dieselbe Liste in
 * derselben Reihenfolge; ändert sich ein Befehl, fragt Minimap neu.
 */
export declare const sameCommands: (approved: readonly string[] | undefined, commands: readonly string[]) => boolean;
/** Die Vorbereitung; `undefined`: kein Schritt „Worktree wird vorbereitet“. */
export declare function setupPlan(config: string | undefined, lockfiles: readonly string[], system: SetupSystem): SetupPlan | undefined;
/**
 * Woher ein Befehl der Vorbereitung kommt, für die Rückfrage (Q34,
 * worktree-management/19): die Datei, bei einer Lockdatei mit ihrer Installation.
 */
export interface SetupOrigin {
    file: string;
    command?: string | undefined;
}
/** Woher die Befehle von `plan` kommen: `.minimap/worktree.json` oder je Befehl seine Lockdatei (`present`). */
export declare function setupOrigins(plan: SetupPlan, present: readonly string[]): SetupOrigin[];
