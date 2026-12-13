// A stand-in for the Claude Messages API, used only by the end-to-end tests.
// It speaks the real streaming (SSE) wire format so the official SDK, the
// structured-output parsing and the whole app run unchanged. Replies are canned
// heuristics, NOT real model output.
//   node tests/mock-claude-server.mjs [port]   then run the app with
//   ANTHROPIC_BASE_URL=http://127.0.0.1:4010 ANTHROPIC_API_KEY=test
import http from "node:http";
import fs from "node:fs";

const PORT = Number(process.argv[2] ?? 4010);
const LOG = process.env.MOCK_LOG ?? "/tmp/mock-claude-requests.jsonl";

const between = (text, tag) => {
  const m = text.match(new RegExp(`<${tag}>\\n?([\\s\\S]*?)\\n?</${tag}>`));
  return m ? m[1].trim() : "";
};

function language(msg) {
  if (/[ऀ-ॿ]/.test(msg)) return "hindi";
  if (/\b(kyun|kyu|hai|mein|kya|nahi|samajh|batao|kaise|lagta|kar|ko)\b/i.test(msg)) return "hinglish";
  return "english";
}

const STOP = new Set("what which when where why how does that this with from into have will your about there their the and for are was were been being explain please find".split(" "));
const words = (t) => [...new Set(t.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w)))];

function analysis(text, hasImage) {
  const msg = between(text, "student_message");
  const chapters = between(text, "chapters").split("\n").map((l) => l.split(" | "));
  const lang = msg.startsWith("(no text") ? "english" : language(msg);
  if (/^(hi|hello|hey|thanks|thank you|namaste)\b/i.test(msg)) {
    return { language: lang, kind: "small_talk", question_in_english: msg, search_queries: [msg], chapter_id: null };
  }
  let q = msg;
  if (hasImage && (msg.startsWith("(no text") || msg.length < 25)) {
    q = "A man of mass 60 kg stands on a weighing machine in a lift accelerating upwards at 2 m/s^2. What does the machine read? (apparent weight, normal reaction)";
  }
  if (/lift|weight zyada/i.test(msg)) q = `Why does a person feel heavier in a lift accelerating upwards? apparent weight normal reaction lift. Original: ${msg}`;
  const lom = /lift|force|friction|newton|momentum|impulse|atwood|recoil|inertia|weight|catch/i.test(q);
  const chapter = lom ? chapters.find((c) => /Laws of Motion/.test(c[1] ?? "")) : null;
  return {
    language: lang,
    kind: "study_doubt",
    question_in_english: q,
    search_queries: [words(q).slice(0, 8).join(" ")],
    chapter_id: chapter ? chapter[0] : null,
  };
}

function answer(text, system) {
  const sources = [...text.matchAll(/<source label="([^"]+)"[^>]*>([\s\S]*?)<\/source>/g)].map((m) => ({ label: m[1], body: m[2].toLowerCase() }));
  const q = between(text, "doubt_understood_as");
  const qWords = words(q);
  const scored = sources
    .map((s) => ({ ...s, hits: qWords.filter((w) => s.body.includes(w)).length }))
    .sort((a, b) => b.hits - a.hits);
  const best = scored[0];
  const chapterId = (between(text, "chapters").split("\n").find((l) => /Laws of Motion/.test(l)) ?? "").split(" | ")[0] || null;
  const teacher = scored.find((x) => x.label.startsWith("T") && x.hits >= 3);
  if (teacher) {
    return { covered: true, answer: `Your teacher explained this before:\n\n${teacher.body.split("teacher's answer:")[1]?.trim() ?? ""}`, sources_used: [teacher.label], chapter_id: null };
  }
  if (!best || best.hits < 3 || /photoelectric|semiconductor|organic|enzyme/i.test(q)) {
    return { covered: false, answer: "", sources_used: [], chapter_id: null };
  }
  const hinglish = system.includes("Write in Hinglish");
  const hindi = system.includes("Write in Hindi");
  const body = hindi
    ? `**अवधारणा:** न्यूटन का दूसरा नियम लगेगा।\n\n1. व्यक्ति पर बल: mg नीचे, N ऊपर।\n2. N − mg = ma\n3. **N = m(g + a)**\n\nटिप: त्वरण की दिशा देखो, वेग की नहीं। (Notes, p. 4)`
    : hinglish
      ? `Bahut accha question hai! Yahan **Newton ka second law** lagega.\n\n1. Person pe do forces: weight mg neeche, normal reaction N upar.\n2. Lift upar accelerate kar rahi hai, to N − mg = ma.\n3. Isliye **N = m(g + a)**, machine zyada padhti hai.\n\nTip: velocity nahi, acceleration ki direction dekho. (Notes, p. 4)`
      : `**Concept:** Newton's second law.\n\n1. Forces on the person: mg down, N up.\n2. N − mg = ma\n3. **N = m(g + a)**\n\nTip: look at the direction of acceleration, not velocity. (Notes, p. 4)`;
  return { covered: true, answer: body, sources_used: [best.label], chapter_id: chapterId };
}

function practiceTest(text) {
  const n = Number((text.match(/Number of questions: (\d+)/) ?? [])[1] ?? 5);
  const sources = [...text.matchAll(/<source label="([^"]+)"[^>]*page="(\d+)"[^>]*>([\s\S]*?)<\/source>/g)];
  const qs = [];
  for (let i = 0; i < n; i++) {
    const src = sources[i % Math.max(1, sources.length)];
    qs.push({
      question: `Mock question ${i + 1}: A block of mass ${i + 2} kg is pushed with ${10 * (i + 1)} N on a smooth floor. Find its acceleration.`,
      options: [`${(10 * (i + 1)) / (i + 2)} m/s^2`, "1 m/s^2", "20 m/s^2", "0 m/s^2"],
      correct_option: "A",
      solution: `a = F/m = ${10 * (i + 1)}/${i + 2}.`,
      difficulty: "medium",
      origin: i % 3 === 2 ? "variant" : "bank",
      source_label: src ? src[1] : "S1",
    });
  }
  return { title: "Laws of Motion - Practice Test", questions: qs };
}

function reply(body) {
  const system = typeof body.system === "string" ? body.system : (body.system ?? []).map((b) => b.text).join("\n");
  const content = body.messages?.[0]?.content ?? [];
  const text = (Array.isArray(content) ? content : [{ type: "text", text: content }]).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  const hasImage = Array.isArray(content) && content.some((b) => b.type === "image");
  if (system.includes("You triage doubts")) return analysis(text, hasImage);
  if (system.includes("doubt-solving assistant")) return answer(text, system);
  if (system.includes("practice test")) return practiceTest(text);
  if (system.includes("transcribe")) return { pages: [{ page: 1, text: "Mock transcription of a scanned page about friction. Static friction f_s <= mu_s N." }] };
  return { error: "unknown prompt" };
}

const server = http.createServer((req, res) => {
  let raw = "";
  req.on("data", (c) => (raw += c));
  req.on("end", () => {
    if (req.method !== "POST" || !req.url.startsWith("/v1/messages")) {
      res.writeHead(404).end();
      return;
    }
    const body = JSON.parse(raw);
    const out = JSON.stringify(reply(body));
    fs.appendFileSync(
      LOG,
      JSON.stringify({ url: req.url, beta: req.headers["anthropic-beta"], model: body.model, fallbacks: body.fallbacks, output_config: { effort: body.output_config?.effort, format: body.output_config?.format?.type }, stream: body.stream, system: body.system, content: body.messages?.[0]?.content?.map((b) => (b.type === "image" ? { type: "image", media_type: b.source?.media_type } : b.type === "document" ? { type: "document" } : b)), reply: out }) + "\n",
    );
    const send = (event, data) => res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    const usage = { input_tokens: Math.ceil(raw.length / 4), output_tokens: 1 };
    if (!body.stream) {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ id: "msg_mock", type: "message", role: "assistant", model: body.model, content: [{ type: "text", text: out }], stop_reason: "end_turn", stop_sequence: null, usage: { ...usage, output_tokens: Math.ceil(out.length / 4) } }));
      return;
    }
    res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache" });
    send("message_start", { type: "message_start", message: { id: "msg_mock", type: "message", role: "assistant", model: body.model, content: [], stop_reason: null, stop_sequence: null, usage } });
    send("content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
    for (let i = 0; i < out.length; i += 40) send("content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: out.slice(i, i + 40) } });
    send("content_block_stop", { type: "content_block_stop", index: 0 });
    send("message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: Math.ceil(out.length / 4) } });
    send("message_stop", { type: "message_stop" });
    res.end();
  });
});

server.listen(PORT, "127.0.0.1", () => console.log(`mock Claude API on http://127.0.0.1:${PORT}`));
