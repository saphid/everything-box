# Model tests

Small tests from 1 January 2027, used to choose the models. They are a few runs of a few questions, so treat the numbers as rough.

What they led to:

- Work out times, dates, units and maths in code. The smaller models often got them wrong.
- Use Claude Sonnet 5.6 for the rest. It got every test question right and usually finished in under two seconds. Haiku 5.5 is faster but missed some time questions.

## Cloud models

Eight quick questions, three rounds, at the lowest thinking setting each model accepted. All requests went through a proxy, which adds some delay. Script: `cloud_bench.py`. Output: `cloud_results.txt`.

| Model | Right | First word, median | Finished, median | Finished, 90th percentile |
|---|---|---|---|---|
| Claude Haiku 5.5 | 20/24 | 0.52 s | 0.77 s | 1.13 s |
| Claude Sonnet 5.6 | 24/24 | 1.01 s | 1.23 s | 1.97 s |
| GPT-6.1 Terra | 24/24 | 1.01 s | 1.27 s | 2.29 s |
| Claude Opus 5.6 | 24/24 | 0.97 s | 1.28 s | 1.88 s |
| Gemini 4 Neon | 16/16 | 3.44 s | 3.58 s | 4.88 s |
| GPT-6 Luna | 15/24 | 0.72 s | 1.04 s | 1.26 s |
| Gemini 3.5 Flash-Lite | 15/24 | 0.85 s | 0.92 s | 1.14 s |

Gemini 4 Neon hit the script's time limit after 16 questions. Only its xhigh variant was available, requested at low effort.

Live search, one question, three runs each, all correct: Haiku 1.6 to 2.0 s, Sonnet 2.7 to 5.5 s, Luna 3.6 to 5.2 s, Terra 3.8 to 4.3 s. Script: `search_bench.py`. Output: `search_results.txt`.

## On-device models

One run each on an M5 Pro MacBook that was busy with other work. Scripts: `apple_answer.swift`, `apple_route.swift` and `ollama_bench.py`.

| Test | Result |
|---|---|
| Apple on-device model answers "how long until 5pm PST" | Wrong twice. 3.4 s cold, 1.1 s warm |
| Same model, "how many days until 14 March 2027" | Said 79. Correct is 72 |
| qwen3.5:2b through Ollama, same two questions | Both wrong. About 5 s |
| Apple model picks the type of question, 10 queries | 10 of 10 right, 1.0 to 1.5 s |
| Apple model extracts time and zone, code calculates | 2 of 3 right. Read "11:30pm in London" as 22:00 |
