// Phase 1 end-to-end check in a real browser (mobile viewport for students).
// Needs: local Supabase seeded, mock Claude server, and the app on BASE_URL.
//   node tests/e2e-phase1.mjs
import { createRequire } from "node:module";
// CommonJS resolution so a globally installed Playwright also works.
const { chromium, devices } = createRequire(import.meta.url)("playwright");
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const OUT = process.env.SHOTS ?? "/tmp/doubtdesk-shots";
fs.mkdirSync(OUT, { recursive: true });

let failures = 0;
function check(cond, msg) {
  console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`);
  if (!cond) failures++;
}

const browser = await chromium.launch();

// --- A photo of a question (rendered from HTML) -------------------------------
const photoPath = path.join(OUT, "question-photo.png");
{
  const p = await browser.newPage({ viewport: { width: 700, height: 260 } });
  await p.setContent(`<div style="font:22px 'Comic Sans MS',cursive;padding:24px;background:#fffdf3;color:#1d2a6b;line-height:1.5">
    Q7. A man of mass 60 kg stands on a weighing machine in a lift.<br>The lift accelerates upwards at 2 m/s². What does the machine read? (g = 10 m/s²)</div>`);
  await p.screenshot({ path: photoPath });
  await p.close();
}

// --- Student on a phone -------------------------------------------------------
const phone = await browser.newContext({ ...devices["Pixel 7"] });
const s = await phone.newPage();
await s.goto(`${BASE}/student`);
await s.fill("#code", "vcc-jee27a");
await s.fill("#name", "Sneha Patil");
await s.fill("#roll", `E2E-${Date.now()}`); // fresh student each run
await s.click("text=Start asking doubts");
await s.waitForURL("**/student/chat");
await s.getByText("Sneha Patil · JEE 2027 - Batch A").waitFor();
check(await s.getByText("Vidyankur Coaching Centre, Nagpur").isVisible(), "student lands in chat with institute name");
check(true, "chat header shows student and batch");

await s.fill("textarea", "Sir lift mein weight zyada kyun lagta hai jab wo upar accelerate karti hai?");
await s.click("button[aria-label=Send]");
await s.getByText("Bahut accha question hai!").waitFor({ timeout: 30000 });
check(await s.getByText("Physics › Laws of Motion · Notes p. 4").first().isVisible(), "answer shows chapter + page citation");

// photo doubt
await s.setInputFiles("input[type=file]", photoPath);
await s.locator("img[alt='Selected photo']").waitFor();
await s.click("button[aria-label=Send]");
await s.getByText("Concept:").waitFor({ timeout: 30000 });
check((await s.locator("img[alt='Question photo']").count()) >= 1, "photo doubt shows the uploaded photo");

// not covered -> flagged
await s.fill("textarea", "Explain the photoelectric effect and work function");
await s.click("button[aria-label=Send]");
await s.getByText("I'm not sure - please ask your teacher.").waitFor({ timeout: 30000 });
check(true, "uncovered doubt gets the not-sure reply");
await s.screenshot({ path: path.join(OUT, "student-chat.png"), fullPage: false });

// history survives reload
await s.reload();
await s.getByText("Bahut accha question hai!").waitFor();
check(true, "chat history reloads from the server");

// --- Admin ---------------------------------------------------------------------
const desk = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const a = await desk.newPage();
await a.goto(`${BASE}/admin`);
await a.waitForURL("**/admin/login");
check(true, "admin pages redirect to login when signed out");
await a.fill("#email", "owner@vidyankur.demo");
await a.fill("#password", "wrong-password");
await a.click("button:has-text('Sign in')");
await a.getByText("Wrong email or password.").waitFor();
check(true, "wrong password is rejected");
check((await a.inputValue("#email")) === "owner@vidyankur.demo", "email is kept after a failed sign-in");
await a.fill("#password", "Vidyankur@2027");
await a.click("button:has-text('Sign in')");
await a.getByText("Welcome, Rajesh").waitFor({ timeout: 15000 }).catch(async () => {
  await a.screenshot({ path: path.join(OUT, "debug-login.png") });
  console.log("URL after sign-in:", a.url());
});
check(await a.getByText("Welcome, Rajesh").isVisible(), "owner signs in");

await a.goto(`${BASE}/admin/materials`);
check(await a.getByText("Laws of Motion - Class Notes").isVisible(), "seeded notes listed");
// upload the notes again as a new material via the UI
await a.selectOption("select >> nth=0", { label: "Physics › Laws of Motion" });
await a.fill("input[placeholder='Defaults to the file name']", "UI upload test");
await a.setInputFiles("input[type=file]", path.resolve("supabase/seed-data/laws-of-motion-notes.pdf"));
await a.click("button:has-text('Upload and process')");
await a.getByText(/Done: 6 pages/).waitFor({ timeout: 60000 });
check(true, "PDF uploaded via signed URL and processed in the UI");
await a.screenshot({ path: path.join(OUT, "admin-materials.png"), fullPage: true });

await a.goto(`${BASE}/admin/batches`);
check(await a.getByText("VCC-JEE27A").isVisible(), "batch access code visible to owner");

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll Phase 1 checks passed");
process.exit(failures ? 1 : 0);
