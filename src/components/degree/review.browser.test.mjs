import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";

// Run against a local Next server with Playwright on the Node module path.
// PATHPILOT_TEST_ORIGIN and PATHPILOT_TEST_CHROME can select a server and browser.
const loadDependency = createRequire(import.meta.url);
const { chromium } = loadDependency("playwright");

function coursePdf() {
  const stream = "BT /F1 12 Tf 48 720 Td (ENG 101 Completed 3 credits) Tj 0 -18 Td (BIO 201 Needed 3 credits) Tj ET";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let body = "%PDF-1.4\n";
  const offsets = [];
  objects.forEach((object, i) => {
    offsets.push(body.length);
    body += (i + 1) + " 0 obj\n" + object + "\nendobj\n";
  });
  const xref = body.length;
  body += "xref\n0 6\n0000000000 65535 f \n" + offsets.map((n) => String(n).padStart(10, "0") + " 00000 n \n").join("");
  return Buffer.from(body + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF");
}

async function openTestTab(t) {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.PATHPILOT_TEST_CHROME });
  t.after(() => browser.close());
  const page = await browser.newPage();
  const origin = process.env.PATHPILOT_TEST_ORIGIN || "http://localhost:3000";
  assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname));
  return { page, origin };
}

test("audit suggestions require selected changes and preserve edits made during the request", async (t) => {
  const { page, origin } = await openTestTab(t);
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const requests = [];
  await page.route("**/api/assistant/audit", async (route) => {
    const { lines } = route.request().postDataJSON();
    requests.push(lines);
    await gate;
    await route.fulfill({ json: { items: lines.map((line, i) => ({
      line: i, code: line.split(" | ")[0], status: "unresolved", credits: null,
    })) } });
  });
  await page.goto(origin + "/degree#upload", { waitUntil: "domcontentloaded" });
  await page.getByLabel("Choose DegreeWorks PDF").setInputFiles({
    name: "review-test.pdf", mimeType: "application/pdf", buffer: coursePdf(),
  });
  const rows = page.locator(".degree-course-editor");
  await rows.nth(1).waitFor();
  const status = (i) => rows.nth(i).getByLabel("Status", { exact: true });
  const credits = (i) => rows.nth(i).getByLabel("Credits", { exact: true });
  const ai = page.locator(".degree-ai");
  await ai.locator(":scope > summary").click();
  const choices = ai.locator(".degree-ai-lines input");
  await choices.nth(0).check();
  await choices.nth(1).check();
  assert.equal(requests.length, 0);
  const sent = page.waitForRequest((r) => r.url().endsWith("/api/assistant/audit"));
  await ai.getByRole("button", { name: /Send selected lines to AI/ }).click();
  await sent;
  await credits(1).fill("4");
  release();
  const preview = ai.locator(".degree-audit-preview");
  await preview.getByRole("heading", { name: "Review AI suggestions" }).waitFor();
  assert.deepEqual(requests, [["ENG 101 | Completed | 3 credits", "BIO 201 | Needed | 3 credits"]]);
  assert.equal(await status(0).inputValue(), "completed");
  assert.equal(await credits(0).inputValue(), "3");
  assert.equal(await credits(1).inputValue(), "4");
  assert.ok(await preview.getByText(/This entry changed after the request/).isVisible());
  assert.ok(await preview.getByText(/AI could not confirm the status or credits/).first().isVisible());
  assert.equal(await preview.getByRole("checkbox").count(), 1);
  const apply = preview.getByRole("button", { name: "Apply selected changes" });
  assert.ok(await apply.isDisabled());
  await preview.getByRole("checkbox", { name: "Select change for ENG 101" }).check();
  assert.equal(await status(0).inputValue(), "completed");
  await apply.click();
  assert.equal(await status(0).inputValue(), "unresolved");
  assert.equal(await credits(0).inputValue(), "3");
  assert.equal(await status(1).inputValue(), "needed");
  assert.equal(await credits(1).inputValue(), "4");

  // Leaving a later suggestion unapplied must not change the confirmed totals.
  await status(0).selectOption("completed");
  await choices.nth(0).check();
  await ai.getByRole("button", { name: /Send selected lines to AI/ }).click();
  await preview.getByRole("checkbox", { name: "Select change for ENG 101" }).waitFor();
  await page.getByRole("checkbox", { name: "I reviewed these academic entries and their sources." }).check();
  await page.getByRole("button", { name: "Confirm record and plan" }).click();
  const metrics = page.locator("#degree-plan .degree-metrics dd");
  await metrics.first().waitFor();
  assert.deepEqual(await metrics.allTextContents(), ["4", "1", "0"]);
});

test("applying a course order persists the rechecked semesters in the advisor's /plan view", async (t) => {
  const { page, origin } = await openTestTab(t);
  const requests = [];
  await page.route("**/api/assistant/plan", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({ json: { mode: "model", provider: "test model", basis: "lighter", order: ["ART 110"] } });
  });
  await page.route("**/api/finder/directory", (route) => route.fulfill({ status: 503, json: { error: "Offline" } }));
  await page.goto(origin + "/degree#manual", { waitUntil: "domcontentloaded" });
  await page.locator(".degree-settings > summary").click();
  await page.getByLabel("Starting term", { exact: true }).fill("Spring 2027");
  await page.getByLabel("Desired credits per term", { exact: true }).fill("3");
  for (const [code, credits] of [["BIO 201", "3"], ["ART 110", "1"]]) {
    await page.getByRole("button", { name: "Add a course", exact: true }).click();
    const row = page.locator(".degree-course-editor").last();
    await row.getByLabel("Course code", { exact: true }).fill(code);
    await row.getByLabel("Credits", { exact: true }).fill(credits);
    await row.getByLabel("Prerequisites", { exact: true }).fill("None");
    await row.getByLabel("Status", { exact: true }).selectOption("needed");
  }
  await page.getByRole("checkbox", { name: "I reviewed these academic entries and their sources." }).check();
  await page.getByRole("button", { name: "Confirm record and plan" }).click();
  const firstCourse = page.locator(".degree-timeline .degree-plan-courses strong").first();
  assert.equal(await firstCourse.textContent(), "BIO 201");
  const order = page.locator(".degree-ordering");
  await order.locator(":scope > summary").click();
  await order.getByRole("radio", { name: "Lighter courses first" }).check();
  assert.equal(requests.length, 0);
  const request = order.getByRole("button", { name: "Request AI course order" });
  await request.click();
  const apply = order.getByRole("button", { name: "Apply course order" });
  await apply.waitFor();
  assert.equal(await firstCourse.textContent(), "BIO 201");
  assert.deepEqual(requests[0], {
    courses: [{ code: "BIO 201", credits: 3, prerequisites: [] }, { code: "ART 110", credits: 1, prerequisites: [] }],
    load: 3, priority: "lighter",
  });
  await apply.click();
  assert.equal(await firstCourse.textContent(), "ART 110");
  await order.getByRole("button", { name: "Undo course order" }).click();
  assert.equal(await firstCourse.textContent(), "BIO 201");
  await request.click();
  await apply.click();
  await page.goto(origin + "/plan", { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Proposed degree path" }).waitFor();
  const semesters = page.locator(".advisor-degree .advisor-terms > li");
  assert.deepEqual(await semesters.locator("ul li").allTextContents(), ["ART 110", "BIO 201"]);
  assert.match(await semesters.first().locator("strong").textContent(), /^Spring 2027\b.*\b1 credits?\b/);
  assert.match(await semesters.nth(1).locator("strong").textContent(), /^Fall 2027\b.*\b3 credits?\b/);
});
