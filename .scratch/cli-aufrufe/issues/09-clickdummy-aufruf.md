# 09: Clickdummy: Teil „Aufruf“ in Einstellungen › Anbieter

**What to build:** Ein Clickdummy unter `prototype/aufruf/` aus den echten Komponenten: je Anbieter Programm, Weg, Vorschau des Aufrufs (bei Codex mit den lesenden RPC-Werten je Profil), Werte mit Zustand als Wort, Zusatzargumente, Zusatzvariablen und Zurücksetzen.

**Type:** prototype

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Clickdummy mit `npm run clickdummy -- cli-aufrufe/aufruf`, auf `ProviderExecutable.vue`, `ProviderCliStatus.vue` und `ProviderPolicyRows.vue` aufgebaut; Zustände: Vorgabe, geändert, entfernt, fest, Programm gewählt, Programm fehlt, `flag-locked`, `flag-unknown`, „nicht prüfbar“, Zusatzvariable normal und geheim, feste Variablen gekürzt; der Weg `claude.turn` als ein Weg „Agenten-Turn“.
  - Prüfung: standard · Alle Zustände erreichbar · studio
- [ ] Vorschau mit Platzhaltern und gekürzten Tokens; lange Aufrufe bleiben lesbar und kopierbar, auch bei schmaler Seite.
  - Prüfung: standard · Breiten 1280 und 1030 px · studio
- [ ] Kein erklärender Hinweistext; nur die eine Zeile mit der Folge bei Werten, die die Isolation lockern. Status immer als Wort.
  - Prüfung: review · Impeccable-Kritik ohne Befund dazu · studio
- [ ] Der Nutzer hat den Clickdummy abgenommen; Abweichungen stehen in der Spec.
  - Prüfung: critical · Abnahme des Nutzers im Ticket vermerkt · manual

## Comments

- 2026-12-22 (Clickdummy, Writer): Clickdummy unter [prototype/aufruf/](../prototype/aufruf/README.md), Start `npm run clickdummy -- cli-aufrufe/aufruf`; Bilder bei 1280 und 1030 px unter `prototype/aufruf/bilder/` (Vorgabe, geändert, `flag-locked`, geheime Variable, Programm fehlt). Vorschau, Werte, Zusatzargumente und Zusatzvariablen gehen durch die echte Zusammensetzung; Programm je Anbieter und die Prüfung über `--help` (unbekannt, nicht prüfbar) sind erfunden, weil der Vertrag sie noch nicht hat. Offene Fragen im README unter „Offen für die Abnahme“ und im Bericht; Abnahme durch den Nutzer steht aus.
- 2026-12-22 (Interview, Orchestrator): Entscheidung Q18 in der Spec: Clickdummy wie gebaut angenommen; Abweichungen nur nach Q19–Q24 (Umsetzung in 10).
