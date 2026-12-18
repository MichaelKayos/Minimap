# 03: Profil-Composer und Standardaufgaben gegen die native Session prüfen

**What to build:** Welche Zustände muss der Profilchat vom nativen Composer übernehmen, und wie bleiben projektgebundene Aufgaben bei einem Profilwechsel sicher verfügbar?

**Früher:** `agents-actors-and-personas/57`

**Type:** prototype

**Status:** needs-info

[G8–G10](../../agents-actors-and-personas/spec.md) · [Software-Design](../../agents-actors-and-personas/specs/agent-runtime.md#gemeinsamer-composer) · [NativeComposer](../../../src/renderer/src/components/sessions/NativeComposer.vue)

## Abnahmekriterien

- [ ] Die Position und Größe der Texteingabe bleiben je Fensterbreite bei langen Profilnamen, verschiedenen Verläufen, Entwürfen und Anhängen gleich. Fokus, Hover und Klicken verändern die Eingabe optisch nicht.
- [ ] Vorlagen lassen sich pro Projekt anlegen, bearbeiten, sortieren, löschen und einzelnen oder allen Agents zuordnen. Das zweite Projekt erhält keinen dieser Texte. Eine Wahl allein sendet nichts.
- [ ] Die Übernahme in eine nicht leere Eingabe bietet Anhängen, Ersetzen und Abbrechen. Keine Auswahl verleiht Rechte oder sendet einen Anhang.
- [ ] Die Probe vergleicht Kontext, Bezüge, Zitate, Review-Übergabe, Planmodus, Modellwahl und laufende Aufträge samt Warteschlange mit dem nativen Composer. Fehlende Anbieterfähigkeiten und nicht verfügbare Dateien werden erkennbar.
- [ ] Vor einer Umsetzung sind die Zuordnung zur nativen Session, der Speicherort für Vorlagen, das Verhalten nach Neustart und der Umgang mit parallelen Bearbeitungen entschieden.

## Comments

16.12.2026 · [Profilchat ausprobieren](../../design-studio/prototype/produktstudio-gesamt/clickdummy.html#profile=0). In Chromium blieb die Position bei 390, 700, 1030 und 1280 Pixeln stabil. Vorlagen, getrennte Projekte und das bewusste Einsetzen von Text wurden im Browser geprüft. Die echte Ausführung und dauerhafte Zuordnung zu nativen Sessions sind offen.

17.12.2026 · [Originalkomponenten im Clickdummy](../../design-studio/prototype/produktstudio-gesamt/README.md#originalkomponenten-für-chat-und-verlauf). Die Browserprobe prüft übernommene Bezüge und Zitate, Entwurfschutz, Profilwechsel, Warteschlange, Auftragsdetails und Whiteboard. Echte Anbieter- und Sitzungsvorgänge bleiben offen.
