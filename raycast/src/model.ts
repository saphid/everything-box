import { readFile } from "node:fs/promises";
import { homedir } from "node:os";

export type Turn = { question: string; answer: string };
export type Source = { title: string; url: string };
export type Settings = { endpoint?: string; keyFile: string; model: string };
export type Progress = { text: string; searching: boolean; sources: Source[]; model: string };

const BACKUP = "claude-haiku-5-5";
const SILENCE = 30_000;
const ENDPOINT_FILE = "~/.config/everything-box/endpoint";

const readSetting = async (file: string) => (await readFile(file.replace(/^~/, homedir()), "utf8").catch(() => "")).trim();

function system(): string {
  const now = new Date();
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return `You answer quick questions in a small launcher window. Put the answer first, in one to three short sentences, and add detail only if asked. Use Markdown sparingly. The user's time is ${now.toLocaleString("en-AU", { dateStyle: "full", timeStyle: "short" })} (${zone}; ${now.toISOString()} UTC). Use metric units. Search the web only when the answer depends on current facts, and search once if you can.`;
}

class HttpError extends Error {
  constructor(readonly status: number) {
    super(status === 401 || status === 403 ? "The model server rejected the saved key." : `The model server returned an error (${status}).`);
  }
}

/** Streams one answer, calling `onProgress` as it grows. Falls back to a second model if the first fails before answering. */
export async function ask(question: string, history: Turn[], settings: Settings, signal: AbortSignal, onProgress: (p: Progress) => void): Promise<void> {
  const endpoint = settings.endpoint?.trim() || (await readSetting(ENDPOINT_FILE));
  if (!endpoint) throw new Error(`No model server set. Add its address in the extension's settings or in ${ENDPOINT_FILE}.`);
  const key = await readSetting(settings.keyFile);
  if (!key) throw new Error(`No key found at ${settings.keyFile}.`);
  const models = [...new Set([settings.model, BACKUP])];
  for (const [i, model] of models.entries()) {
    let answered = false;
    try {
      await stream(model, key, question, history, endpoint, signal, (p) => {
        answered ||= p.text !== "";
        onProgress(p);
      });
      if (answered) return;
      throw new Error("The model sent back an empty answer.");
    } catch (error) {
      const rejected = error instanceof HttpError && (error.status === 401 || error.status === 403);
      if (signal.aborted || answered || rejected || i === models.length - 1) throw error;
    }
  }
}

async function stream(model: string, key: string, question: string, history: Turn[], endpoint: string, signal: AbortSignal, onProgress: (p: Progress) => void) {
  const quiet = new AbortController();
  let timer = setTimeout(() => quiet.abort(), SILENCE);
  const progress: Progress = { text: "", searching: false, sources: [], model };
  try {
    const response = await fetch(`${endpoint.replace(/\/+$/, "")}/v1/messages`, {
      method: "POST",
      signal: AbortSignal.any([signal, quiet.signal]),
      headers: { "content-type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": key },
      body: JSON.stringify({
        model,
        max_tokens: 1500,
        stream: true,
        system: system(),
        ...(model.includes("haiku") ? {} : { output_config: { effort: "low" } }),
        tools: [{ type: "web_search_20250305", name: "web_search", max_uses: 2 }],
        messages: [
          ...history.slice(-6).flatMap((t) => [{ role: "user", content: t.question }, { role: "assistant", content: t.answer }]),
          { role: "user", content: question },
        ],
      }),
    });
    if (!response.ok || !response.body) throw new HttpError(response.status);
    let buffer = "";
    let finished = false;
    const decoder = new TextDecoder();
    for await (const chunk of response.body) {
      clearTimeout(timer);
      timer = setTimeout(() => quiet.abort(), SILENCE);
      buffer += decoder.decode(chunk as Uint8Array, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (!line.startsWith("data: {")) continue;
        const event = JSON.parse(line.slice(6));
        if (event.type === "error") throw new Error(event.error?.message ?? "The model stopped with an error.");
        if (event.type === "message_stop") finished = true;
        if (event.content_block?.type === "server_tool_use") progress.searching = true;
        const cited = event.delta?.citation;
        if (cited?.url && !progress.sources.some((s) => s.url === cited.url)) progress.sources.push({ url: cited.url, title: cited.title || cited.url });
        if (event.delta?.type === "text_delta") progress.text += event.delta.text;
        onProgress({ ...progress, sources: [...progress.sources] });
      }
    }
    if (!finished) throw new Error("The connection dropped before the answer finished.");
  } catch (error) {
    if (quiet.signal.aborted && !signal.aborted) throw new Error("The model server went quiet for 30 seconds.");
    if (error instanceof TypeError) throw new Error("Can't reach the model server. Check the internet connection, and the VPN if the server needs one.");
    throw error;
  } finally {
    clearTimeout(timer);
  }
}
