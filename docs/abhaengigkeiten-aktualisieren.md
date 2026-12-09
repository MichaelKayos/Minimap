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
