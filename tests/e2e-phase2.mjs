// Phase 2 end-to-end: teacher answers a flagged doubt, the student sees it,
// the answer is reused for a similar doubt, and insights/search work.
//   node tests/e2e-phase2.mjs   (same setup as Phase 1)
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = process.env.SHOTS ?? "/tmp/doubtdesk-shots";
fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) failures++; };

const browser = await chromium.launch();
const roll = `P2-${Date.now()}`;
const name = "Kabir Joshi";

// Student asks something the notes don't cover -> flagged
const s = await (await browser.newContext({ ...devices["Pixel 7"] })).newPage();
await s.goto(`${BASE}/student`);
await s.fill("#code", "VCC-JEE27A");
await s.fill("#name", name);
await s.fill("#roll", roll);
await s.click("text=Start asking doubts");
await s.waitForURL("**/student/chat");
const question = "Explain the photoelectric effect and work function with one example";
await s.fill("textarea", question);
await s.click("button[aria-label=Send]");
await s.getByText("I'm not sure - please ask your teacher.").waitFor({ timeout: 30000 });
check(true, "student's uncovered doubt is flagged");

// Teacher signs in, finds it via student search, answers it
const t = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
await t.goto(`${BASE}/admin/login`);
await t.fill("#email", "physics@vidyankur.demo");
await t.fill("#password", "Vidyankur@2027");
await t.click("button:has-text('Sign in')");
await t.getByText("Welcome, Priya").waitFor();
check(await t.locator("nav a[href='/admin/doubts'] span").isVisible(), "nav shows a flagged-doubt count badge");

await t.goto(`${BASE}/admin/doubts?status=flagged&student=${roll}`);
check((await t.locator(`text=${question}`).count()) === 1, "search by roll number finds the student's flagged doubt");
await t.goto(`${BASE}/admin/doubts?status=all&student=Kabir`);
check((await t.locator(`text=${question}`).count()) >= 1, "search by student name works");
await t.goto(`${BASE}/admin/doubts?status=flagged&student=${roll}`);
await t.click(`text=${question}`);
await t.waitForURL("**/admin/doubts/*");
const teacherAnswer = "Photoelectric effect: when light of frequency above the threshold falls on a metal, electrons are emitted. Work function is the minimum energy needed to remove an electron. **Kmax = hf - work function.** Example: UV light on zinc plate emits electrons.";
await t.fill("textarea[name=answer]", teacherAnswer);
await t.click("button:has-text('Send reply')");
await t.getByText("Sent to the student and saved for similar doubts.").waitFor();
check(true, "teacher reply saved");
await t.screenshot({ path: path.join(OUT, "teacher-doubt.png"), fullPage: true });

// Student sees the teacher reply
await s.reload();
await s.getByText("Teacher's reply").waitFor({ timeout: 15000 });
check(await s.getByText("UV light on zinc plate").first().isVisible(), "student sees the teacher's reply in chat");

// A similar doubt from another student reuses the saved answer
const s2 = await (await browser.newContext({ ...devices["Pixel 7"] })).newPage();
await s2.goto(`${BASE}/student`);
await s2.fill("#code", "VCC-JEE27A");
await s2.fill("#name", "Meera Rao");
await s2.fill("#roll", `${roll}-b`);
await s2.click("text=Start asking doubts");
await s2.waitForURL("**/student/chat");
await s2.fill("textarea", "What is work function in photoelectric effect? Why are electrons emitted?");
await s2.click("button[aria-label=Send]");
await s2.getByText("Your teacher explained this before").waitFor({ timeout: 30000 });
check(await s2.getByText(/Teacher's answer · Priya Kulkarni/).isVisible(), "similar doubt answered from the saved teacher answer, with attribution");

// Saved answers page and insights
await t.goto(`${BASE}/admin/knowledge`);
check((await t.getByText("UV light on zinc plate").count()) >= 1, "saved answer listed in Saved answers");
await t.goto(`${BASE}/admin/insights`);
check(await t.getByText("Most asked topics this week").isVisible(), "insights page renders");
check((await t.locator("ul[aria-label='Doubts per chapter, last 7 days'] li").count()) >= 1, "chart has at least one chapter bar");
await t.locator("ul[aria-label='Doubts per chapter, last 7 days'] li a").first().hover();
check(await t.locator("[role=tooltip]").isVisible(), "hovering a bar shows a tooltip");
await t.screenshot({ path: path.join(OUT, "insights.png"), fullPage: true });
await t.click("text=Show as table");
check(await t.getByRole("columnheader", { name: "Needed teacher" }).isVisible(), "table view available");

// Search by chapter
await t.goto(`${BASE}/admin/insights`);
await t.locator("ul[aria-label='Doubts per chapter, last 7 days'] li a", { hasText: "Laws of Motion" }).click();
await t.waitForURL("**/admin/doubts?**chapter=**");
check((await t.locator("a[href^='/admin/doubts/']").count()) >= 1, "clicking a chapter lists its doubts");

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll Phase 2 checks passed");
process.exit(failures ? 1 : 0);
