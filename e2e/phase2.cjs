// Phase 2 browser walk-through (fresh seeded DB, server on BASE_URL):
//   node e2e/phase2.cjs
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const B = process.env.BASE_URL ?? "http://localhost:3000";
const PW = "BellPiano!2026";
const SHOT = (n) => path.join(__dirname, "screenshots", `p2-${n}.png`);
const stamp = Date.now().toString(36);
const errs = [];
const KID = `Kid ${stamp}`;

async function session(browser) {
  const ctx = await browser.newContext({ viewport: { width: 1366, height: 1000 }, permissions: ["microphone"] });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errs.push(`${page.url()} ${e}`));
  page.on("console", (m) => m.type() === "error" && !/favicon|404/.test(m.text()) && errs.push(`${page.url()} ${m.text()}`));
  return page;
}
async function login(page, email, pw = PW) {
  await page.goto(B + "/login");
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", pw);
  await page.click("button:has-text('Sign in')");
  await page.waitForURL("**/dashboard");
}
const inviteLink = async (page) => page.locator("input[readonly][value*='/invite/']").first().inputValue();
async function accept(page, link, name) {
  await page.goto(link);
  await page.fill("input[name=name]", name);
  await page.fill("input[name=password]", "Kid-Secret-2026!");
  await page.check("input[name=agree]");
  await page.click("button:has-text('Create account')");
  await page.waitForURL("**/dashboard");
}
async function record(page, secs = 2000) {
  await page.waitForSelector("text=Enable microphone");
  await page.click("text=Enable microphone");
  await page.click("text=Start recording");
  await page.waitForTimeout(secs);
  await page.click("text=■ Stop");
}

(async () => {
  const browser = await chromium.launch({ args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });

  // 1. Teacher invites a child student
  const t = await session(browser);
  await login(t, "teacher@bellpiano.test");
  await t.goto(B + "/teach/students");
  await t.selectOption("select[name=role]", "STUDENT");
  await t.fill("input[name=name]", KID);
  await t.fill("input[name=email]", `kid-${stamp}@bellpiano.test`);
  await t.check("input[name=isMinor]");
  await t.click("button:has-text('Send invitation')");
  const kidLink = await inviteLink(t);
  await t.screenshot({ path: SHOT("01-invite"), fullPage: true });
  console.log("student invite", kidLink.replace(/[^/]+$/, "…"));

  // 2. Student accepts; recording is blocked until consent
  const s = await session(browser);
  await accept(s, kidLink, KID);
  await s.goto(B + "/playbooks/foundations/lessons/1");
  await s.click("text=Back to my lesson").catch(() => {});
  await s.waitForSelector("text=needs to give consent");
  await s.screenshot({ path: SHOT("02-consent-needed") });

  // 3. Teacher invites a guardian from the student page; guardian consents
  await t.goto(B + "/teach/students");
  await t.click(`text=${KID}`);
  await t.waitForURL("**/teach/students/*");
  await t.fill("form:has(button:has-text('Invite parent')) input[name=email]", `parent-${stamp}@bellpiano.test`);
  const nameField = t.locator("form:has(button:has-text('Invite parent')) input[name=name]");
  if (await nameField.count()) await nameField.fill("Pat Parent");
  await t.click("button:has-text('Invite parent / guardian')");
  const gLink = await inviteLink(t);
  const g = await session(browser);
  await accept(g, gLink, "Pat Parent");
  await g.check("input[name=agree]");
  await g.click("button:has-text('Give consent')");
  await g.waitForSelector("text=consent", { timeout: 5000 });
  await g.screenshot({ path: SHOT("03-guardian"), fullPage: true });

  // 4. Student records and submits
  await s.goto(B + "/playbooks/foundations/lessons/1");
  await s.click("text=Back to my lesson").catch(() => {});
  await record(s);
  await s.click("button:has-text('Save & submit to teacher')");
  await s.waitForSelector("text=Saved and sent", { timeout: 10000 });

  // 5. Teacher reviews with written + spoken feedback and approves
  await t.goto(B + "/teach/review");
  const card = t.locator("article, li, .card").filter({ hasText: KID }).first();
  await card.locator("textarea[aria-label='Written feedback']").fill("Lovely steady pulse. Keep wrist relaxed.");
  await card.locator("text=Record spoken feedback").click();
  await t.waitForTimeout(1500);
  await card.locator("text=■ Stop").click();
  await t.waitForTimeout(500);
  await t.screenshot({ path: SHOT("04-review"), fullPage: true });
  await card.locator("button:has-text('Approve lesson')").click();
  await t.waitForTimeout(1500);

  // 6. Student sees feedback (with audio) and messages the teacher
  await s.goto(B + "/playbooks/foundations/lessons/1");
  await s.click("text=Back to my lesson").catch(() => {});
  await s.click("button:has-text('Notes & feedback')");
  await s.waitForSelector("text=Lovely steady pulse");
  const fbAudio = await s.locator("audio[src*='/api/feedback/']").count();
  console.log("feedback audio players:", fbAudio);
  await s.screenshot({ path: SHOT("05-student-feedback") });
  await s.goto(B + "/dashboard");
  await s.click("text=Messages");
  await s.fill("textarea[name=body]", "Thank you! Can we try lesson 2 next?");
  await s.click("button:has-text('Send')");
  await s.waitForSelector("text=Can we try lesson 2");
  await s.screenshot({ path: SHOT("06-messages") });

  // 7. Teacher report + CSV
  await t.goto(B + "/teach/reports");
  await t.screenshot({ path: SHOT("07-reports"), fullPage: true });
  const csv = await t.request.get(B + "/api/teach/reports.csv");
  console.log("csv", csv.status(), csv.headers()["content-type"]);

  // 8. Curriculum editor
  const c = await session(browser);
  await login(c, "curriculum@bellpiano.test");
  await c.goto(B + "/curriculum");
  await c.fill("input[name=title]", `Test Book ${stamp}`);
  await c.fill("input[name=levelLabel]", "Level 2 · Discovery");
  await c.click("button:has-text('Create playbook')");
  await c.waitForURL("**/curriculum/*");
  await c.click("text=1st Edition");
  await c.waitForURL("**/curriculum/editions/*");
  const edUrl = c.url();
  for (const title of ["Alpha", "Bravo", "Charlie"]) {
    await c.goto(edUrl);
    await c.fill("input[name=title]", title);
    await c.click("button:has-text('Add lesson')");
    await c.waitForURL("**/curriculum/lessons/*");
  }
  // edit the last lesson and upload files
  await c.fill("textarea[name=objectives]", "Play C position\nCount aloud");
  await c.fill("input[name=videoUrl]", "https://youtu.be/dQw4w9WgXcQ");
  await c.click("button:has-text('Save lesson')");
  await c.waitForSelector("text=Lesson saved");
  const xml = fs.readFileSync(path.join(__dirname, "fixtures", "sample.musicxml"));
  await c.setInputFiles("input[type=file][accept*='.pdf']", { name: "sample.musicxml", mimeType: "application/xml", buffer: xml });
  await c.click("button:has-text('Upload sheet music')");
  await c.waitForSelector("text=Uploaded MUSICXML");
  await c.setInputFiles("input[type=file][accept*='.pdf']", { name: "evil.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html><script>x</script></html>") });
  await c.click("button:has-text('Upload sheet music')");
  await c.waitForSelector("text=Unsupported file");
  await c.screenshot({ path: SHOT("08-lesson-editor"), fullPage: true });
  await c.click("text=Preview as student");
  await c.waitForURL("**/preview");
  await c.click("text=Back to my lesson").catch(() => {});
  await c.waitForSelector("[aria-label='Sheet music'] svg", { timeout: 20000 });
  await c.screenshot({ path: SHOT("09-preview") });
  // reorder: move Charlie to the top
  await c.goto(edUrl);
  await c.click("button[aria-label='Move Charlie up']");
  await c.click("button[aria-label='Move Charlie up']");
  await c.click("button:has-text('Save order')");
  await c.waitForSelector("text=Order saved");
  const first = await c.locator("ol li").first().innerText();
  console.log("first lesson after reorder:", first.split("\n").slice(0, 3).join(" | "));
  await c.click("button:has-text('Publish')");
  await c.waitForSelector("text=This edition is live");
  await c.screenshot({ path: SHOT("10-edition"), fullPage: true });

  console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors");
  await browser.close();
})().catch(async (e) => { console.error("FAILED", e); console.log(errs.join("\n")); process.exit(1); });
