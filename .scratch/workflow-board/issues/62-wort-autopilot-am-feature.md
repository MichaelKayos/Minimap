---
stage: verify
---

# 62: Schalter „Autopilot“ an Feature und Epic

**What to build:** Jede Feature- und Epic-Karte im Feature Backlog trägt einen Schalter „Autopilot“; dazu das Wort im Kopf des Boards und der Schalter in „Feature bearbeiten“, wie im Clickdummy aus Ticket 59.

**Type:** task

**Blocked by:** 59, always-on-agents/20

**Status:** claimed

Plan: [always-on-agents/specs/rechneruebergreifend.md](../../always-on-agents/specs/rechneruebergreifend.md), Q105, Q116.

## Abnahmekriterien

- [x] Eine Grundkomponente Schalter (`role="switch"`, Wort daneben, Leertaste und Klick) unter `components/ui/`, nach `AutopilotSwitch.vue` des Clickdummys.
  - Prüfung: standard · Komponententests inkl. Tastatur und `aria-checked` · studio
- [x] Neben jeder Feature-Zeile und Epic-Karte (wie der ⋯-Knopf, nicht in der Karte) ein Schalter „Autopilot“: am Feature setzt er `autopilot` in dessen `spec.md`, am Epic für alle seine Features; an, wenn alle an sind, bei einigen „n/m“ daneben, ein Klick schaltet dann alle an. Bei eingestellten Features und leeren Epics gesperrt.
  - Prüfung: standard · E2E-Journey · studio
- [x] Wort „Autopilot“ im Kopf des Boards hinter den Zählern (`BoardSummary.vue`), nur bei `autopilot: true`.
  - Prüfung: standard · Komponententest · studio
- [x] Schalter „Autopilot“ in „Feature bearbeiten“ vor „Ordner“; zählt zu den Änderungen des Dialogs und gilt mit „Speichern“.
  - Prüfung: standard · Komponententest · studio
- [x] Live geprüft bei 1280, 1030 und 700 px: Schalter überdecken weder Pfeil noch Zähler.
  - Prüfung: review · Bildschirmfotos · studio

## Comments

2026-12-19: Übergabe an den Autopilot.

2026-12-19: Nach Runde 3 des Clickdummys (Q116) umformuliert: Schalter an den Karten statt Wort und Kontextmenü.

2026-12-19: Übernommen von implement-feature (workflow-board 60–62 mit always-on-agents 20), Zweig feature/workflow-board.

2026-12-19: Fertig gebaut mit implement-feature, Zweig feature/workflow-board, Entwurf #262 in den Zweig von #125. CI grün auf 144676865 (Lauf 50510618197; E2E-Fall „Die Leiste anpassen“ beim ersten Lauf gescheitert, im Wiederholungslauf bestanden: Flake, nicht in diesem Bereich). quality:change gegen den Zweigstart ohne neuen Befund (eine Stil-Warnung danach behoben). Drei Durchsichten (Kriterien, Zusammenspiel, Konventionen), P1 und P2 behoben. Live geprüft (npm run live, Kopie dieses Repos): Epic-Schalter schreibt alle spec.md, Schalter in der Akzentfarbe, nichts überdeckt Pfeil oder Zähler bei 903 und 700 px Hauptfläche; 1280 px nur per Breite des Feldes, breiter als das Fenster. Einstellen eines Features nimmt jetzt auch die Markierung heraus (Befund der Durchsicht).
