# Abhängigkeiten aktualisieren

Grundsatz („Less is safer“, Review 5.2, O8): Jeder Eintrag in `dependencies` und `devDependencies` steht ohne `^` und `~` in `package.json`; `tests/lint/abhaengigkeiten-exakt.test.ts` prüft das. Die Lockdatei ist die Quelle dessen, was installiert wird. Install-Skripte laufen nur für Pakete in `allowScripts`. Upgrades sind selten und werden geprüft wie eine neue Abhängigkeit. `overrides` bleiben Bereiche, wo sie eine Lücke in einer Unterabhängigkeit schließen.

Vorabversionen (node-pty, electron-builder) sind ein geführtes Risiko mit Ausstiegsbedingung: [ADR 0006](adr/0006-node-pty-1-2-beta-wegen-gemeinsamem-pty-helfer.md), [ADR 0013](adr/0013-electron-builder-27-alpha-im-paketweg.md).

## Ablauf

1. **Eine Abhängigkeit je Upgrade**, mit Grund (Lücke, Fehler, gebrauchte Funktion). Kein Sammel-Upgrade. Zwischen Upgrade und Veröffentlichung einer Fassung liegt Abstand: keine Fassung nehmen, die erst Tage alt ist, außer sie schließt eine bekannte Lücke.
2. **Changelog lesen**, vom installierten bis zur neuen Fassung, auf Brüche und neue Vorgaben.
3. **Unterabhängigkeiten ansehen**: `npm install <name>@<fassung> --save-exact`, dann `git diff package-lock.json`. Neue oder geänderte Pakete, neue Install-Skripte und neue native Teile sind ein Befund.
4. **`allowScripts` nicht erweitern** ohne schriftliche Begründung im Ticket oder in einer ADR.
5. **Prüfen**: `npm ci`, `npm ls --depth=0`, `npm audit` (keine neuen Funde gegenüber vorher; ein Upgrade, das eine Lücke einführt, ist keines), `npm run check`, dann `npm run check:full` (Windows, Linux) und auf einem Mac `npm run check` und `npm run test:e2e`.
6. **Lizenzliste neu erzeugen**: `node scripts/package/licenses.mjs` (sie entsteht auch bei `build:win` und `build:linux`); prüfen, ob eine neue Lizenz hinzukam.
7. Ein Commit je Upgrade mit Ticketnummer und Begründung.

## Offene Funde

Stand 23. Dezember 2026: `npm audit --omit=dev` ist leer. `npm audit` meldet neun Funde in Werkzeugen, alle aus zwei Paketen. Keines davon kommt in die App. Bei jedem Upgrade der genannten Pakete neu prüfen.

| Paket | Über | Warum es bleibt | Fällt weg |
|---|---|---|---|
| `plist` 3.1.0 (hoch, mit sechs Folgefunden) | electron-builder | Die Lücke steckt im Leser für binäre Dateien (`parseBinary`); 3.1.0 hat ihn nicht. Ab 5 fehlt der Default-Export, den `app-builder-lib` importiert: Ein Override bricht jeden Paketbau. | wenn electron-builder `plist` ab 5.0.1 nutzt (27.0.0-alpha.18 noch nicht) |
| `minimatch` 10.2.6 (mittel, mit einem Folgefund) | typedoc | Die Muster stehen in `scripts/code-doku/build.mjs`, niemand von außen gibt sie vor. TypeDoc ruft `matchOne` auf, das es in 11 nicht mehr gibt. | wenn TypeDoc `minimatch` 11 nutzt |

Ein Override auf eine neue Hauptversion prüft der Aufruf des Werkzeugs, nicht `npm ls`: Beide Fälle oben installierten sauber und scheiterten erst beim Start.

## Electron

Electron ist die Abhängigkeit mit dem größten Angriffsfeld (Chromium, Node). Darum gilt für sie mehr als der Ablauf oben:

- **Sicherheitsmeldungen lesen**: die Release Notes von Electron und die GitHub Security Advisories (github.com/electron/electron/security/advisories), mindestens bei jedem Upgrade, sonst vierteljährlich.
- **Patches zeitnah übernehmen**: eine neue Patch-Fassung der eingesetzten Hauptversion (45.x) wird nach dem Ablauf oben geprüft und übernommen, ohne auf eine Sammelrunde zu warten. Die Wartezeit von Schritt 1 gilt nicht, wenn die Fassung eine Lücke schließt.
- **Nie aus den drei unterstützten Hauptversionen fallen**: Electron pflegt die drei jüngsten Hauptversionen. Die eingesetzte muss immer dazugehören; fällt sie bald heraus, steht der Sprung auf die nächste Hauptversion als Ticket an, bevor die alte endet.
- **Fuses im Paket prüfen**: `check:full` liest die Fuses aus dem gebauten Programm (`scripts/lib/fuses.mjs`). Unter Windows und Linux läuft das mit; das macOS-Skript (`check-mac-package.mjs`) ist geschrieben, sein Lauf braucht einen Mac.
