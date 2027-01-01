// Asks the real model server. Uses ENDPOINT and KEY_FILE, or the same files as the extension.
import model from "../src/model.ts";
const { ask } = model as unknown as typeof import("../src/model.ts");
const s = { endpoint: process.env.ENDPOINT, keyFile: process.env.KEY_FILE ?? "~/.config/everything-box/key", model: process.env.MODEL ?? "claude-sonnet-5-6" };
const run = async (q: string, h: { question: string; answer: string }[] = [], o = {}) => {
  const t = Date.now(); let first = 0; let p: any = {};
  let err = ""; await ask(q, h, { ...s, ...o }, new AbortController().signal, (x) => { p = x; if (x.text && !first) first = Date.now() - t; }).catch((e) => (err = e.message));
  console.log(`${q} | first ${first}ms done ${Date.now() - t}ms | ${p.model} search=${p.searching} sources=${p.sources?.length} | ${err ? "ERROR " + err : ""} ${(p.text ?? "").slice(0, 200).replace(/\n/g, " ")}`);
};
await Promise.all([
  run("capital of Burkina Faso"), run("who won the most recent Formula 1 drivers' championship"),
  run("and its population?", [{ question: "capital of Burkina Faso", answer: "Ouagadougou." }]),
  run("9am Tuesday in Melbourne is what time in New York"),
  run("backup works?", [], { model: "no-such-model" }),
  run("unreachable", [], { endpoint: "https://127.0.0.1:9" }), run("no key", [], { keyFile: "/nope" }),
]);
