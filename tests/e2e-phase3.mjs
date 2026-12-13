// Phase 3 end-to-end: practice test generation, usage page, plan limits.
//   node tests/e2e-phase3.mjs   (same setup as Phase 1; uses psql for the limit test)
import { createRequire } from "node:module";
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
const { chromium, devices } = createRequire(import.meta.url)("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DB = process.env.DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const OUT = process.env.SHOTS ?? "/tmp/doubtdesk-shots";
fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) failures++; };
const sql = (q) => execSync(`psql "${DB}" -At -c ${JSON.stringify(q)}`).toString().trim();

const browser = await chromium.launch();
const login = async (email) => {
  const p = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  await p.goto(`${BASE}/admin/login`);
  await p.fill("#email", email);
  await p.fill("#password", "Vidyankur@2027");
  await p.click("button:has-text('Sign in')");
  await p.waitForURL(`${BASE}/admin`);
  return p;
};

// Practice test
const o = await login("owner@vidyankur.demo");
await o.goto(`${BASE}/admin/tests`);
await o.selectOption("#chapter", { label: "Physics › Laws of Motion" });
await o.selectOption("#difficulty", "medium");
await o.fill("#count", "6");
await o.click("button:has-text('Generate test')");
await o.waitForURL("**/admin/tests/*", { timeout: 60000 });
check((await o.locator("article").first().locator(":scope > ol > li").count()) === 6, "generated test has 6 questions");
check(await o.getByRole("heading", { name: "Answer key" }).isVisible(), "test has an answer key");
check(await o.getByText(/Laws of Motion - Weekly Test Question Bank, p\. \d/).first().isVisible(), "answer key cites the question bank page");
await o.screenshot({ path: path.join(OUT, "practice-test.png"), fullPage: true });

await o.goto(`${BASE}/admin/tests`);
await o.selectOption("#chapter", { label: "Physics › Work, Energy and Power (no question bank)" });
check(await o.getByText("Upload a question bank for this chapter first.").isVisible(), "chapter without a question bank can't generate");

// Usage page
await o.goto(`${BASE}/admin/usage`);
check(await o.getByText("Growth plan").isVisible(), "usage page shows the plan");
check((await o.getByRole("meter").count()) === 2, "usage page shows doubt and test meters");
await o.screenshot({ path: path.join(OUT, "usage.png"), fullPage: true });

// Teachers can't see usage
const t = await login("physics@vidyankur.demo");
await t.goto(`${BASE}/admin/usage`);
await t.waitForURL(`${BASE}/admin`);
check(true, "teacher is redirected away from the owner-only usage page");
check((await t.locator("nav a[href='/admin/usage']").count()) === 0, "usage link hidden from teachers");

// Doubt limit: put the second test institute on a 1-doubt plan
sql("insert into plans(id,name,monthly_doubt_limit,monthly_test_limit) values ('e2e-tiny','E2E tiny',1,1) on conflict (id) do nothing");
sql("insert into institutes(name,slug,city) values ('Limit Test Academy','limit-test','Pune') on conflict (slug) do nothing");
sql("update institutes set plan_id='e2e-tiny' where slug='limit-test'");
sql("delete from usage_events where institute_id=(select id from institutes where slug='limit-test')");
sql("insert into batches(institute_id,name,access_code) select id,'Batch L','LIM-TEST01' from institutes where slug='limit-test' on conflict (access_code) do nothing");
const s = await (await browser.newContext({ ...devices["Pixel 7"] })).newPage();
await s.goto(`${BASE}/student`);
await s.fill("#code", "LIM-TEST01");
await s.fill("#name", "Limit Tester");
await s.fill("#roll", `L-${Date.now()}`);
await s.click("text=Start asking doubts");
await s.waitForURL("**/student/chat");
await s.fill("textarea", "hello");
await s.click("button[aria-label=Send]");
await s.getByText("Hi! Send me any doubt").waitFor({ timeout: 30000 });
await s.fill("textarea", "What is inertia?");
await s.click("button[aria-label=Send]");
await s.getByText("used this month's doubt limit").waitFor({ timeout: 15000 });
check(true, "second doubt is blocked by the 1-doubt plan with a clear message");
check((await s.inputValue("textarea")) === "What is inertia?", "blocked doubt text is kept in the box");

// Clean up the test-only institute and plan
sql("delete from institutes where slug='limit-test'");
sql("delete from plans where id='e2e-tiny'");

await browser.close();
console.log(failures ? `\n${failures} check(s) failed` : "\nAll Phase 3 checks passed");
process.exit(failures ? 1 : 0);
