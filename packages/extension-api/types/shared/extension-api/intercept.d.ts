// Erzeugt aus src/shared/ (scripts/lib/extension-api-types.mjs); nicht von Hand ändern.
/**
 * Eingriffe vor Lauf und Aufgabe (architecture/136, Plan E5, ADR 0033 Nachtrag): Bevor ein Workflow-Lauf beginnt und
 * bevor eine Aufgabe läuft, fragt der Kern die angemeldeten Eingreifer der Reihe nach. Ein Eingreifer bekommt eine
 * Beschreibung des Schritts und antwortet mit `{ allow: true }`, `{ allow: true, change }` oder `{ reject: reason }`.
 *
 * Anders als ein Ereignis hält ein Eingriff den Schritt an, bis die Antwort da ist, höchstens `INTERCEPT_MS`. Bleibt sie
 * aus, wirft der Handler, ist sie ungültig oder ändert sie ein Feld, das nicht in `fields` steht, läuft der Schritt
 * nicht (fail-closed): Der Lauf wartet auf eine Person, die wiederholt oder den Eingreifer überspringt.
 *
 * Nur Typen und Konstanten: Das Typenpaket `@minimap/extension-api` liest diese Datei.
 */
/** Wo ein Eingreifer fragt: vor dem Lauf oder vor jeder Aufgabe. */
export declare const INTERCEPT_LEVELS: readonly ["run", "task"];
export type InterceptLevel = (typeof INTERCEPT_LEVELS)[number];
/** So lange wartet der Kern auf eine Antwort; danach gilt der Eingreifer als ausgefallen. */
export declare const INTERCEPT_MS = 5000;
/** Die Kennung eines Eingreifers: die `id` einer Kern-Erweiterung oder die Instanz einer Nutzer-Erweiterung. */
export declare const INTERCEPTOR_ID: RegExp;
/** Ein Grund einer Ablehnung: ein Wort aus der Menge, die der Eingreifer erklärt (wie ein Befehl). */
export declare const REJECT_REASON: RegExp;
/** Ein Wert einer Eingabe eines Laufs. */
export type InterceptValue = string | number | boolean;
/** Der Lauf, der gleich beginnt: neu gestartet, neu gestartet aus einem anderen oder abgezweigt. */
export interface RunStep {
    readonly level: 'run';
    readonly environment: string;
    readonly workflow: string;
    readonly version: string;
    readonly run: string;
    readonly origin: 'start' | 'restart' | 'fork';
    readonly trigger: 'manual' | 'event' | 'schedule' | 'completion';
    /** Der auslösende Lauf: Aufrufer, Ursprung eines Neustarts oder einer Abzweigung. */
    readonly source?: string;
    /**
     * Was ein Eingreifer ändern darf: die Eingaben (`inputs`, nur bei `origin: 'start'`, nach Namen der Startfelder)
     * und die Schrittgrenze (`maxSteps`, nur kleiner, nicht bei `fork`). Was hier fehlt, ist nicht änderbar.
     */
    readonly fields: {
        readonly inputs?: Readonly<Record<string, InterceptValue>>;
        readonly maxSteps?: number;
    };
}
/** Die Arten der Aufgaben, wie `workflow.task-started` sie nennt. */
export type InterceptTaskKind = 'human' | 'prompt' | 'service' | 'agent' | 'call';
/** Die Aufgabe, die gleich läuft, beim ersten Auftrag (nicht bei der Fortsetzung nach einer Antwort). */
export interface TaskStep {
    readonly level: 'task';
    readonly environment: string;
    readonly workflow: string;
    readonly version: string;
    readonly run: string;
    readonly task: string;
    readonly kind: InterceptTaskKind;
    /** Der Eintrag einer Aufgabe mit Liste. */
    readonly item?: string;
    /**
     * Was ein Eingreifer ändern darf, mit dem jetzigen Wert: der Auftragstext einer Prompt- oder Agentenaufgabe
     * (`prompt`), die Commit-Nachricht einer Git-Aufgabe (`message`). Nie Rechte, Actor, Rechtemodus oder Pfade.
     */
    readonly fields: {
        readonly prompt?: string;
        readonly message?: string;
    };
}
/** Die Beschreibung des Schritts je Ebene. */
export type StepOf<L extends InterceptLevel> = L extends 'run' ? RunStep : TaskStep;
/** Die Antwort eines Eingreifers: erlauben, erlauben mit Änderung, oder ablehnen mit einem erklärten Grund. */
export type InterceptAnswer<F, R extends string = string> = {
    readonly allow: true;
    readonly change?: Partial<F>;
} | {
    readonly reject: R;
};
export type InterceptHandler<L extends InterceptLevel, R extends string = string> = (step: StepOf<L>) => InterceptAnswer<StepOf<L>['fields'], R> | Promise<InterceptAnswer<StepOf<L>['fields'], R>>;
/** Warum `intercept` nicht anmeldete: Die Ebene steht nicht unter `intercepts`, oder kein Haupt-Teil ruft. */
export type InterceptReason = 'not-declared' | 'not-main';
