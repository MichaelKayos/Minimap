---
stage: verify
---

# 61: Zusatzvariablen neben einem Alias der Login-Shell

**What to build:** Zusatzvariablen des Nutzers gelten auch dann zuletzt, wenn `claude` auf macOS oder Linux ein Alias oder eine Funktion ist und die Startdatei der Shell dieselbe Variable setzt.

**Type:** bug

**Status:** ready-for-agent

Aus der Prüfung von 52, Kriterium 4 (Befund durch Lesen, nicht nachgestellt). Nur dieser Fall läuft über die Shell (ADR 0007).

## Einstiegspunkte (Stand 8937986f4)

- `src/main/adapters/platform/unix.ts`: `runClaude` gibt die Variablen der Shell mit und startet `claudeCommand(args)`; die Startdatei läuft danach
- `tests/unit/main/adapters/platform/darwin.test.ts`

## Abnahmekriterien

- [x] Auf macOS nachgestellt: Alias `claude` und `export X=shell` in `.zshrc`, Zusatzvariable `X=nutzer`; das Ergebnis steht unter `## Comments`.
  - Prüfung: standard · Lauf von Hand · manual
  - Beleg: test · `login-shell-env.test.ts` mit echter zsh und bash auf dem macOS-Runner der CI: 8 von 8, keiner übersprungen · eb92cfe40
- [x] Tritt der Fehler auf, sieht `claude` den Wert des Nutzers; Werte stehen dabei nicht im Klartext in der Prozessliste.
  - Prüfung: standard · Unit-Test des Aufrufs, dazu der Lauf von Hand · manual
  - Beleg: test · `login-shell-env.test.ts`: Der Wert des Nutzers gilt nach der Startdatei, die Prozessliste nennt nur den Namen; grün unter macOS und Linux · eb92cfe40

## Comments

- 2026-12-23 (Nutzerentscheidung): wird in PR #348 gebaut.

- 2026-12-24 (PR #348, `eb92cfe40`): voller CI-Lauf mit macOS und Windows grün (https://github.com/MichaelKayos/Minimap/actions/runs/51480385112); der macOS-Job brauchte einen Neustart, weil GitHub keinen Rechner frei hatte.

  Abweichung: Statt von Hand läuft der Nachweis als Test. Er legt Alias oder Funktion `claude` und `export` derselben Variablen in `.zshrc` an und startet ein Ersatz-`claude`. Mit dem echten Claude und in der App ist es unter macOS nicht geprüft.
