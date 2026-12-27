# 24: Clickdummy: Prompttexte bearbeiten und zurücksetzen

**What to build:** Ein Clickdummy unter `prototype/prompttexte/` aus den echten Komponenten, im Reiter „Prompt-Texte“ von Einstellungen › Workflow › Vorlagen (Q13): Liste der Prompttexte, Bearbeiten je Sprache, gesperrte Platzhalter und Teile, Zustand als Wort, Zurücksetzen.

**Type:** prototype

**Blocked by:** 01

**Status:** ready-for-agent

## Abnahmekriterien

- [ ] Clickdummy mit `npm run clickdummy -- cli-aufrufe/prompttexte`; Einstellungen › Workflow › Vorlagen mit den Reitern „Vorlagen“, „Prompt-Texte“, „Variablen“, der Reiter „Prompt-Texte“ ausgebaut.
  - Prüfung: standard · Reiter erreichbar und wechselbar · studio
- [ ] Zustände: Vorgabe, geändert, „Vorgabe geändert“, `placeholder-missing`, `placeholder-unknown`, `locked-part`, `too-large`; gesperrte Teile als Marken unter dem Feld sichtbar (geändert nach Q34, 2026-12-22: nicht „nicht bearbeitbar“; gesperrt wird beim Speichern), `block.untrusted` schreibgeschützt.
  - Prüfung: standard · alle Zustände erreichbar · studio
- [ ] Kein erklärender Hinweistext; Status immer als Wort.
  - Prüfung: review · Impeccable-Kritik ohne Befund dazu · studio
- [ ] Der Nutzer hat den Clickdummy abgenommen; Abweichungen stehen in der Spec.
  - Prüfung: critical · Abnahme des Nutzers im Ticket vermerkt · manual

## Comments

- 2026-12-22 (Clickdummy, Writer): Clickdummy unter [prototype/prompttexte/](../prototype/prompttexte/README.md), Start `npm run clickdummy -- cli-aufrufe/prompttexte`; Bilder bei 1280 und 1030 px unter `prototype/prompttexte/bilder/` (Vorgabe, geändert, „Vorgabe geändert“, je Sprache, `placeholder-missing`, `placeholder-unknown`, `locked-part`, `too-large`, `block.untrusted` gesperrt, Filter). Katalog, Vertrag `prompts` und die Prüfung beim Speichern (`checkOverride`, `prompt-file.ts`) sind echt; der Reiter „Vorlagen“ ist die echte Komponente, „Variablen“ leer (37). Zehn offene Fragen mit Empfehlung im README unter „Offen für die Abnahme“; Abnahme durch den Nutzer steht aus.
- 2026-12-22 (Abnahme Clickdummy, Orchestrator): Clickdummy abgenommen wie gebaut (Q33); Entscheidungen Q34 (Marken unter dem Feld, Abweisung beim Speichern, `block.untrusted` schreibgeschützt) und Q39 (übrige Fragen nach Empfehlung); das Kriterium „sichtbar, aber nicht bearbeitbar“ gilt nach Q34 als Marken unter dem Feld mit Abweisung beim Speichern.
