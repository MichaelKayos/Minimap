# Interview

One decision at a time, in this order, because each answer narrows the next. Skip what a source has already decided; say in passing which source.

For each question give: what depends on it, two to four options, your recommendation with its reason, and what the choice rules out. Use the question dialog when there is one. Ask for the situation, never for a pattern's name: "Was soll passieren, wenn die Erweiterung abstürzt?" rather than "Wollt ihr Isolation?".

1. **Drivers.** Which three changes will come most often, or hurt most today? What must never happen (lost work, two writers, a leaked secret)? Who builds here, and how many at once? Rank the answers: they are the measure for everything after.
2. **Surroundings.** Who uses the system, people and programs? Which external systems, and which of them could be replaced? Where does the data live that must survive?
3. **Processes.** What runs on its own, and what should survive the crash of what? Who may start or stop it? What is deliberately no process of its own?
4. **Layers.** Where do decisions live? What may import what? Where does the foreign or slow begin? Which tool checks each rule?
5. **Cross-cutting topics.** Take only those the drivers point to: data and migration, extensions, events, permissions, errors, languages, diagnostics.
6. **Way there.** What stays as it is on purpose? What comes first, and what does the first step make easier?

Write each answer down at once with its date, before the next question. Read back the drivers and the levels after question 4 and let the user correct them.

A "weiß nicht" is an answer: the point goes to "Offen" with what would decide it, such as a measurement or a spike.

Complete when each of the six topics is decided, sourced or listed under "Offen".
