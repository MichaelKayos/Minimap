---
stage: verify
---
# 06: Reiter „Vorlagen“ im Workflow-Dialog

**What to build:** Im Dialog „Workflow konfigurieren“ lassen sich Vorlagen auf einem neuen Reiter „Vorlagen“ anlegen, bearbeiten und löschen, im Repo oder lokal.

**Type:** task

**Blocked by:** 03

**Status:** claimed

## Abnahmekriterien

- [x] Der Reiter listet alle Vorlagen mit Herkunft „Repo“/„Lokal“.
- [x] Vorlagen lassen sich anlegen, bearbeiten und löschen: Name, Beschreibung, Einstiege, Zielspalte, Prompt.
- [x] Die Standard-Vorlage je Einstieg wird in der Vorlage selbst festgelegt: Unter „Einstiege“ zeigt jede Zeile, ob die Vorlage dort angeboten wird und Standard ist, oder welche Vorlage sonst Standard ist („Zum Standard machen“). Keine eigene Liste „Standard je Einstieg“.
- [x] Beim Anlegen wird gewählt, ob die Vorlage ins Repo oder lokal gespeichert wird.
- [x] Gespeichert wird in die Dateien aus Ticket 03.

## Comments

Umgesetzt und geprüft: `npm run typecheck`, `npm run lint`, `npm test` laufen durch (151 Dateien, 1539 bestanden, 14 übersprungen). `npm run test:e2e -- --stage=fake` mit dem Stand des ersten Commits: 134 bestanden, 0 gescheitert (auch der sonst wacklige Zwischenablage-Fall). Nach dem zweiten Commit lief der neue Fall (`MINIMAP_E2E_GREP=session-templates/06`) einzeln erneut durch; „je Umgebung“, workflow-board/39 und /41 liefen vorher einzeln durch. Die Stufen „sprache“ (1) und „englisch“ (1) liefen nach dem zweiten Commit durch; „real“ wurde nicht gestartet.

Neue Tests: `src/renderer/src/components/workflow/template-form.test.ts` (ID aus dem Namen mit Umlauten, eindeutig über beide Orte und kaputte Dateien, Länge, reservierte Namen; Entwurf geändert/unverändert nach Normalisieren; Zustand je Einstieg; Speicherplan für Bearbeiten, Anlegen, Vorgabe als Datei, Verschieben Repo↔Lokal, „Zum Standard machen“; `runSteps` mit Konflikt, Abbruch beim ersten Schritt und späteren Fehlern; `rebase` bei gleichem/neuem Kennzeichen und verschwundener Datei). Im e2e: Reiter „Vorlagen“ zeigt ohne Dateien die Vorgaben und „Vorlagen anlegen …“; neue Vorlage „Mein Bug-Check“ ins Repo, an „Neuer Bug“ Standard; Dateitext genau geprüft; „Neuer Bug“ heißt danach „Anlegen + Mein Bug-Check“ und die Auswahl bietet sie an; Änderung von außen während der Bearbeitung wird gemeldet, nichts überschrieben, „Neu laden“ holt den Stand; Löschen fragt und entfernt die Datei. Einmal per Bildschirmfoto angesehen (Liste links, Editor rechts, Dialog 800px breit).

Entscheidungen:
- Die alten Prompt-Felder (`prompt`, `featurePrompt`, `boardPrompt`) zeigt der Dialog nicht mehr, `ConfigTemplate.vue` und die nur dort genutzten Texte sind entfernt. Ohne Datei-Vorlagen gelten die Werte weiter für die eingebauten Vorgaben, bearbeitet werden sie nur noch als Vorlage. Der Abschnitt „Session-Start“ behält Zielspalte (jetzt mit Hinweis: gilt für Vorlagen ohne eigene Zielspalte) und die beiden Haken. Das bestehende e2e „speichert Basisordner und Spalten je Umgebung“ prüfte die Prompt-Felder und prüft jetzt, dass es keine mehr gibt.
- Zwei Reiter „Workflow | Vorlagen“ im Stil des Schalters „Board | Liste“ (`tablist`, Pfeiltasten, DESIGN.md ergänzt). Beide bleiben geladen. Fuß und Strg/Cmd+Enter gehören dem offenen Reiter: auf „Vorlagen“ „Schließen“ und „Vorlage speichern“ („Als Datei speichern“ bei einer Vorgabe). Schließen fragt, wenn Konfiguration oder Vorlage geändert ist. Der Dialog ist 800px breit statt 620px.
- Gespeichert wird je Vorlage erst auf „Vorlage speichern“, nicht sofort wie im Klick-Dummy: Nur so lassen sich Konflikte zeigen. Bearbeiten schreibt nur über den gelesenen Stand; trifft es einen anderen oder ändert sich die Datei während der Bearbeitung, zeigt der Reiter „Neu laden“ und „Überschreiben“. Eine andere Vorlage zu öffnen fragt bei Änderungen erst.
- Die ID einer neuen Vorlage folgt dem Namen (Umlaute ausgeschrieben, `-2`, `-3` … wenn sie an einem der beiden Orte oder als kaputte Datei schon existiert). Danach bleibt sie beim Umbenennen gleich (Dateiname stabil). Neue Vorlagen werden vorgeschlagen als „Lokal“ mit Einstieg „Ticket“; ein leerer Name oder Prompt sperrt das Speichern.
- Verschieben Repo↔Lokal: neue Datei anlegen (nie überschreiben), dann die alte im gelesenen Stand löschen, danach die Standards der anderen. Spätere Fehler werden gemeldet, die Vorlage gilt als gespeichert.
- „Zum Standard machen“ ändert erst den Entwurf; beim Speichern verlieren die anderen Vorlagen desselben Orts die Markierung, aber nur für die neu markierten Einstiege (was die Vorlage schon trug, bleibt bei den anderen, wie es ist). Die Zeile zeigt das Ergebnis schon vorher. Gewinnt eine lokale Vorlage gegen eine markierte Repo-Vorlage, sagt die Zeile das statt eines wirkungslosen Links.
- Vorgaben stehen in der Liste (Herkunft „Vorgabe“), solange sie für einen Einstieg gelten. Bearbeitet und gespeichert werden sie als Datei am gewählten Ort; „Vorlagen anlegen …“ (nur ohne Datei-Vorlagen) zeigt erst `planTemplates` und legt dann mit `seedTemplates` an.
- Kaputte Dateien stehen mit Pfad unter der Liste, mit einem Satz zu den möglichen Gründen; der Hauptprozess liefert keinen Grund je Datei.

Zu beachten (gewollt nach Spezifikation): Die erste Datei-Vorlage ersetzt die Vorgaben an ihren Einstiegen. Wer also eine einzelne neue Vorlage mit „Ticket“ anlegt, hat an Ticket-Karten danach nur noch sie; „Vorlagen anlegen …“ verschwindet, und eigene Texte aus `prompt`/`featurePrompt`/`boardPrompt` werden nicht mehr übernommen. Ein Hinweis dazu im Editor fehlt; „Vorlagen anlegen …“ vorher ist der Weg, den ganzen Satz zu behalten.

Nicht geprüft:
- Die laufende App außerhalb des e2e; Tastaturbedienung nur über den Code (Knöpfe, `tablist` mit Pfeiltasten), nicht im e2e.
- „Vorlagen anlegen …“ (Plan und Anlegen) und „Überschreiben“ nach einem Konflikt laufen in keinem e2e; Plan und Anlegen selbst sind aus Ticket 04 getestet.
- Das Verschieben zwischen Repo und Lokal nur in Unit-Tests, nicht im e2e.
