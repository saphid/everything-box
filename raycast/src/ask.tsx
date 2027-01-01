import { Action, ActionPanel, Icon, LaunchType, type LaunchProps, List, Toast, getPreferenceValues, launchCommand, showToast } from "@raycast/api";
import { useEffect, useRef, useState } from "react";

import { answerLocally } from "./local";
import { type Progress, type Settings, ask } from "./model";

type Entry = Progress & { id: number; question: string; state: "working" | "done" | "failed"; seconds?: number; error?: string };

const NAMES: Record<string, string> = { "claude-sonnet-5-6": "Sonnet 5.6", "claude-haiku-5-5": "Haiku 5.5", local: "This Mac" };
/** Opens T3 Code's Start Thread form with the question filled in. Nothing starts until the form is submitted. */
async function sendToT3Code(prompt: string) {
  for (const extensionName of ["t3-code", "raycast-t3"]) {
    try {
      return await launchCommand({ ownerOrAuthorName: "saphid", extensionName, name: "start-thread", type: LaunchType.UserInitiated, arguments: { prompt } });
    } catch {
      // That version of the extension isn't loaded in Raycast, or its launch was declined.
    }
  }
  await showToast({ style: Toast.Style.Failure, title: "Couldn't open T3 Code", message: "Check that the T3 Code extension is loaded in Raycast." });
}

const plain = (markdown: string) => markdown.replace(/\*\*/g, "");

export default function Command(props: LaunchProps<{ arguments: { question?: string } }>) {
  const first = (props.fallbackText ?? props.arguments?.question ?? "").trim();
  const [input, setInput] = useState("");
  const carried = useRef(props.fallbackText ?? "");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [selected, setSelected] = useState<string>();
  const nextId = useRef(1);
  const running = useRef<AbortController>(undefined);
  const local = input.trim() ? answerLocally(input) : null;

  function start(question: string, forceModel = false) {
    if (!question.trim()) return;
    running.current?.abort();
    const id = nextId.current++;
    const began = Date.now();
    const update = (patch: Partial<Entry>) => setEntries((all) => all.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    const history = entries.filter((e) => e.state === "done").reverse().map((e) => ({ question: e.question, answer: e.text }));
    const known = forceModel ? null : answerLocally(question);
    const entry: Entry = { id, question, text: known ?? "", state: known ? "done" : "working", searching: false, sources: [], model: known ? "local" : "" };
    setEntries((all) => [entry, ...all.filter((e) => e.state !== "working")]);
    setInput("");
    setSelected(String(id));
    if (known) return;

    const controller = (running.current = new AbortController());
    let latest: Progress | undefined;
    const paint = setInterval(() => latest && update(latest), 60);
    ask(question, history, getPreferenceValues<Settings>(), controller.signal, (p) => (latest = p))
      .then(() => ({ state: "done" as const }))
      .catch((error: Error) => ({ state: "failed" as const, error: error.message }))
      .then((end) => {
        clearInterval(paint);
        if (!controller.signal.aborted) update({ ...latest, ...end, seconds: (Date.now() - began) / 1000 });
      });
  }

  useEffect(() => {
    // Raycast mounts twice for local extensions; the timer means only the mount that stays asks.
    const timer = setTimeout(() => start(first), 0);
    return () => {
      clearTimeout(timer);
      running.current?.abort();
    };
  }, []);

  const handOff = (question: string) => (
    <ActionPanel.Section title="Take It Further">
      <Action.OpenInBrowser title="Continue in T3 Chat" icon={Icon.SpeechBubble} url={`https://t3.chat/new?q=${encodeURIComponent(question)}`} shortcut={{ modifiers: ["cmd"], key: "t" }} />
      <Action title="Send to T3 Code" icon={Icon.Code} onAction={() => sendToT3Code(question)} shortcut={{ modifiers: ["cmd", "shift"], key: "t" }} />
      <Action.OpenInBrowser title="Search Google" icon={Icon.MagnifyingGlass} url={`https://www.google.com/search?q=${encodeURIComponent(question)}`} shortcut={{ modifiers: ["cmd"], key: "g" }} />
    </ActionPanel.Section>
  );

  return (
    <List
      filtering={false}
      searchText={input}
      onSearchTextChange={(text) => {
        // Raycast carries the main search's text into this field. It is already being answered, so clear it.
        if (carried.current && text === carried.current) {
          carried.current = "";
          setInput(text);
          setTimeout(() => setInput(""), 0);
          return;
        }
        setInput(text);
        if (text.trim()) setSelected("input");
      }}
      searchBarPlaceholder={entries.length ? "Ask a follow-up…" : "Ask anything…"}
      isLoading={entries.some((e) => e.state === "working")}
      isShowingDetail={entries.length > 0 || local !== null}
      selectedItemId={selected}
    >
      <List.EmptyView icon={Icon.Stars} title="Ask anything" description="Times, dates, maths and units are instant. Everything else goes to a fast model." />
      {input.trim() ? (
        <List.Item
          id="input"
          icon={local ? Icon.Calculator : Icon.Stars}
          title={local ? plain(local.split("\n")[0]!) : input}
          subtitle={local || entries.length ? undefined : "Press Return to ask"}
          detail={<List.Item.Detail markdown={local ?? `Press **Return** to ask:\n\n${input}`} />}
          actions={
            <ActionPanel>
              {local ? <Action.CopyToClipboard title="Copy Answer" content={plain(local.split("\n")[0]!)} /> : null}
              <Action title={local ? "Ask the Model Instead" : "Ask"} icon={Icon.Stars} onAction={() => start(input, local !== null)} />
              {handOff(input)}
            </ActionPanel>
          }
        />
      ) : null}
      {entries.map((e) => (
        <List.Item
          key={e.id}
          id={String(e.id)}
          icon={e.state === "failed" ? Icon.Warning : e.model === "local" ? Icon.Calculator : Icon.SpeechBubble}
          title={e.question}
          detail={<List.Item.Detail markdown={render(e)} />}
          actions={
            <ActionPanel>
              {e.state === "failed" ? <Action title="Try Again" icon={Icon.ArrowClockwise} onAction={() => start(e.question, true)} /> : <Action.CopyToClipboard title="Copy Answer" content={plain(e.text)} />}
              {e.sources[0] ? <Action.OpenInBrowser title="Open First Source" url={e.sources[0].url} /> : null}
              {e.model === "local" ? <Action title="Ask the Model Instead" icon={Icon.Stars} onAction={() => start(e.question, true)} /> : null}
              {handOff(e.question)}
            </ActionPanel>
          }
        />
      ))}
    </List>
  );
}

function render(e: Entry): string {
  const body = e.text || (e.state === "working" ? (e.searching ? "_Searching the web…_" : "_Thinking…_") : "");
  const sources = e.state === "done" && e.sources.length ? `\n\n**Sources**\n${e.sources.slice(0, 3).map((s) => `- [${s.title.replace(/[[\]]/g, "")}](${s.url})`).join("\n")}` : "";
  const problem = e.error ? `\n\n⚠️ ${e.error}` : "";
  const foot = e.state === "done" ? `\n\n---\n_${NAMES[e.model] ?? e.model}${e.seconds ? ` · ${e.seconds.toFixed(1)} s` : ""}${e.searching ? " · searched the web" : ""}_` : "";
  return `${body}${sources}${problem}${foot}`;
}
