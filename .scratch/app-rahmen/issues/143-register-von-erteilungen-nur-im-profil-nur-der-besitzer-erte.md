# 143: Register von Erteilungen: nur im Profil, nur der Besitzer erteilt, unlesbar heißt nichts erteilt

**What to build:** Freigaben von Workflows, Auslöser, Automationen, Werkzeuge von Erweiterungen, Client-Tokens und das Maschinen-Token sind keine Einstellungen und bleiben außerhalb der Schicht. Für jedes Register gelten dieselben drei Regeln (E136).

**Type:** task

**Blocked by:** agenten-zugriff/43, workflow-board/68

**Status:** ready-for-agent

Plan: [Zielarchitektur](../../architecture/specs/zielarchitektur.md) · Schritt 7 · Entscheidungen 97, 116, 123, 136

**Anforderungen:** A14, A23, A28

Keine der 67 Zeilen: E136 führt die Register außerhalb der Schicht. Fundstellen: [Einordnung der Profildateien](../../architecture/research/einordnung/d-profildateien.md), Frage 7. Der Gerätebestand von Remote Control wird nach E149 ein Wert, der Rechte trägt, und gehört nicht hierher. Sieben Register in einem Ticket: Die Regel und ihre Tests sind je Register gleich; ändert ein Register dafür sein Verhalten, steht das unter `## Comments`.

## Abnahmekriterien

- [ ] Eine Liste neben dem Test nennt jedes Register mit Datei und Eigentümer: `workflow-policy.json`, `workflow-triggers.json`, `native-automations.json`, `extension-tools.json`, `entries` in `inbox-access-<id>.json`, `agent-api/clients.json`, `mcp-endpoint/token`.
  - Prüfung: standard · Regeltest: Jede Datei der Liste hat einen Test für die drei Regeln · manual
- [ ] Kein Register wird aus dem Projektordner gelesen.
  - Prüfung: critical · Test je Register: Eine gleichnamige Datei im Projekt bleibt ohne Wirkung · manual
- [ ] Erteilen und Erweitern nimmt ein Register nur von einem Aufruf des Besitzers an; pausieren und entfernen bleiben, wie die Einordnung des Bereichs sie führt (E116, E123).
  - Prüfung: critical · Test je Register und je Art von Aufrufer · manual
- [ ] Ist ein Register unlesbar oder ungültig, gilt nichts als erteilt: kein Lauf, kein Auslöser, kein Werkzeug, kein Client und kein Token wird angenommen. Das Fenster zeigt das als Wort.
  - Prüfung: critical · Test je Register mit beschädigter Datei; Komponententest für das Wort · manual
- [ ] `settings.list` nennt keines der Register.
  - Prüfung: standard · Test gegen die Liste · manual

## Comments
