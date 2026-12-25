# Ollama als eigener Anbieter

Entschieden vom Nutzer am 19. Dezember 2026 für den Bereich [Ollama Integration](../../.scratch/ollama-integration/spec.md). Ergänzt [ADR 0020](0020-agent-provider.md) und Q1 der [Agent Providers](../../.scratch/agent-providers/spec.md).

**Ausgangslage.** Q1 sagt: „Die Agentenlaufzeit bestimmt den Anbieter. Claude Code bleibt Claude Code, auch wenn ein anderes System das Modell bereitstellt.“ Ollama ist keine Agentenlaufzeit, sondern ein lokaler Modellserver. Nach Q1 wäre Ollama nur eine Modellquelle für Claude Code oder Codex, also eine *Instanz*. Damit könnte Minimap aber keine eigenen Werkzeuge für lokale KI anbieten, denn Werkzeuge und Schleife gehörten der fremden Laufzeit.

**Entscheidung.**

- **Eigener Anbieter `ollama`.** Ollama steht in der Anbieterauswahl gleichrangig neben Claude, Gemini und Codex.
- **Minimap ist die Laufzeit.** Für diesen Anbieter führt Minimap die Agentenschleife selbst im Hauptprozess: Modellaufruf über die HTTP-API von Ollama, Werkzeugaufrufe, Freigaben, Verlauf. Kein eigener Daemon (ADR 0024).
- **Q1 gilt weiter für fremde Laufzeiten.** Claude Code gegen ein Ollama-Modell bleibt Claude Code. Diese Ausnahme betrifft nur die Laufzeit, die Minimap selbst stellt.

**Bezug zum Agent Harness (Draft-PR #115).** Dessen Leitidee 1 („Rund um die Schleife, nie in ihr“) schließt eine eigene Schleife für Code-Arbeit aus. Ollama ist die bewusste Ausnahme auf Ebene **M** (eigener Modellaufruf: Prompt, Werkzeuge, Kontext und Grenzen vollständig in Minimaps Hand). Für Claude Code, Codex und Gemini gilt die Leitidee unverändert. Das Grilling agent-harness/01 nimmt diese Ausnahme auf.

**Warum.** Lokale Modelle brauchen andere Werkzeuge als Cloud-Agenten: kleinere Kontexte, Modelle mit schwacher oder fehlender Werkzeugunterstützung, Abläufe ohne Netz. Das kann Minimap nur gestalten, wenn ihm die Schleife gehört.

**Verworfen.**

- **Ollama nur als Modellquelle für Claude Code oder Codex** (Instanz nach Q1): kleiner, verwendet vorhandene Wege, lässt aber keine eigenen Werkzeuge zu.
- **Eine fremde Open-Source-Laufzeit einbetten:** wieder eine fremde Schleife mit fremden Werkzeugen, dazu eine weitere Abhängigkeit.

**Folgen.**

- Minimap trägt erstmals selbst Verantwortung für Werkzeugausführung. Das Grilling vom 19. Dezember 2026 (ollama-integration/02, G1 bis G26 in der Spec) legt fest: nur nativer Chat, Werkzeuge nur im Arbeitsordner, Schreiben und Bearbeiten nur nach Freigabe mit Diff, keine Shell in der ersten Fassung, nur der lokale Server. „Nie zwei Schreiber“ sichert der vorhandene Besitzschutz.
- Den vollen Modellkontext speichert der Adapter selbst je Gespräch in den App-Daten, weil Ollama keine Gespräche hält (G10).
- Die Begriffsdefinition **Agentenanbieter** im `GLOSSARY.md` nennt diesen Fall.
- Fremde MCP-Server, die der Nutzer einträgt, laufen mit seinen Rechten und sind nicht auf den Arbeitsordner begrenzt; sie schützen nur die Freigabe je Aufruf und der Ausschluss im Nur-Lesen-Profil (G38). Eine Sandbox braucht eine eigene Entscheidung.
- Aufträge der Inbox (agent-inbox/61, Nutzer am 24. Dezember 2026: Jeder Agent soll dort arbeiten können) laufen in derselben Schleife. Abweichend vom Grilling schreibt ein solcher Turn im Profil `workspace` ohne Freigabe, weil niemand antwortet; er bleibt im Ordner, ändert keine Dateien, die Werkzeuge steuern oder Rechte und Aufträge der Inbox tragen, und hat keine Shell. `full` gibt es nicht. Ein Modell der Ollama-Cloud reicht der lokale Server weiter; Profil und Chat nennen es „Cloud“, und keines ist vorgewählt.
