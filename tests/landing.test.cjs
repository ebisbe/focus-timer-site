/* Optional browser checks. The published site itself has no dependencies. */
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const { chromium, webkit, firefox } = require("playwright");

const root = path.resolve(__dirname, "..");
const mimeTypes = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png" };
let server;
let browser;
let baseURL;

before(async () => {
  server = http.createServer(async (request, response) => {
    try {
      const pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
      const file = path.resolve(root, `.${pathname.endsWith("/") ? `${pathname}index.html` : pathname}`);
      if (!file.startsWith(`${root}${path.sep}`)) throw new Error("Outside site root");
      const data = await fs.readFile(file);
      response.writeHead(200, { "Content-Type": mimeTypes[path.extname(file)] || "application/octet-stream" });
      response.end(data);
    } catch {
      response.writeHead(404);
      response.end("Not found");
    }
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseURL = `http://127.0.0.1:${server.address().port}`;
  const engines = { chromium, webkit, firefox };
  const engineBrowser = await (engines[process.env.BROWSER || "chromium"]).launch();
  // Every test context intercepts automatic analytics, including non-analytics
  // UI tests. Tests may override the route, but never pollute the real project.
  browser = {
    async newContext(options = {}) {
      const context = await engineBrowser.newContext(options);
      await mockAnalytics(context);
      return context;
    },
    async newPage(options = {}) {
      const context = await this.newContext(options);
      const page = await context.newPage();
      const close = page.close.bind(page);
      page.close = async () => { await close(); await context.close(); };
      return page;
    },
    close: () => engineBrowser.close(),
  };
});

after(async () => {
  if (browser) await browser.close();
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

async function newPage(options = {}) {
  const page = await browser.newPage(options);
  await page.goto(baseURL);
  await page.locator("#workday-demo:not([hidden])").waitFor();
  return page;
}

async function assertState(page, state) {
  assert.equal(await page.locator("#workday-demo").getAttribute("data-state"), state);
  assert.equal(await page.locator(".desktop > [id]:not([hidden])").count(), state === "break" ? 0 : 1);
}

test("guided tour supports custom sessions, static previews, alternative movements and reset", async () => {
  const page = await newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await assertState(page, "idle");
  await page.getByRole("button", { name: "Open Focus - Timer menu" }).click();
  await assertState(page, "menu");
  await page.getByRole("button", { name: "Start Focus Session", exact: true }).click();
  await assertState(page, "setup");
  const customName = '<img src=x onerror="alert(1)">';
  await page.getByLabel("Insert Focus Session Description:").fill(customName);
  await page.getByLabel("Duration", { exact: true }).fill("45");
  await page.locator("#session-form button[type=submit]").click();
  await assertState(page, "focus");
  assert.equal(await page.locator("#focus-task").textContent(), customName);
  assert.equal(await page.locator("#focus-task img").count(), 0);
  assert.match(await page.locator("#menu-countdown").textContent(), /^(45:00|44:5\d)$/);
  await page.locator("#demo-next").click();
  await assertState(page, "movement");
  assert.equal(await page.locator("#movement-heading").textContent(), "Seated shoulder rolls");
  assert.equal(await page.locator("#play-movement").count(), 0);
  assert.equal(await page.locator(".native-media-label").textContent(), "Website illustration · the Mac app uses video");
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Standing calf raise");
  assert.equal(await page.locator("#standing-figure").isVisible(), true);
  assert.equal(await page.locator("#seated-figure").isVisible(), false);
  await page.locator("#demo-next").click();
  await assertState(page, "complete");
  await page.locator("#replay-demo").click();
  await assertState(page, "idle");
  assert.equal(await page.locator("#session-name").inputValue(), "Write the project proposal");
  assert.equal(await page.locator("#session-duration").inputValue(), "25");
  assert.deepEqual(errors, []);
  await page.close();
});

test("keyboard-only path and Escape work with meaningful focus destinations", async () => {
  const page = await newPage();
  await page.locator(".hero [data-try-demo]").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "menu-timer");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "open-session");
  await page.keyboard.press("Escape");
  await assertState(page, "idle");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement.id), "session-name");
  await page.keyboard.press("Enter");
  await assertState(page, "focus");
  assert.equal(await page.evaluate(() => document.activeElement.id), "notification-skip");
  await page.keyboard.press("Enter");
  await assertState(page, "movement");
  assert.equal(await page.evaluate(() => document.activeElement.id), "movement-heading");
  await page.close();
});

test("How it works lands on the sample and the header demo action restarts the guided experience", async () => {
  const page = await newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
  const navigation = page.getByRole("navigation", { name: "Main navigation", exact: true });
  const howItWorks = navigation.getByRole("link", { name: "How it works", exact: true });
  assert.equal(await howItWorks.getAttribute("href"), "#interactive-demo");
  await howItWorks.click();
  assert.equal(new URL(page.url()).hash, "#interactive-demo");
  const sampleBeforeBenefits = await page.locator("#interactive-demo").evaluate((sample) => Boolean(sample.compareDocumentPosition(document.querySelector(".rhythm-section")) & Node.DOCUMENT_POSITION_FOLLOWING));
  assert.equal(sampleBeforeBenefits, true, "Keep the interactive sample before the benefits section");
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  await assertState(page, "movement");
  const tryDemo = navigation.getByRole("link", { name: "Try a little workday", exact: true });
  assert.equal(await tryDemo.isVisible(), true);
  await tryDemo.click();
  await assertState(page, "idle");
  assert.equal(await page.evaluate(() => document.activeElement.id), "menu-timer");
  await page.keyboard.press("Enter");
  await assertState(page, "menu");
  await page.close();
});

test("native session window uses real labels, dimensions and notification wording", async () => {
  const page = await newPage({ viewport: { width: 1440, height: 1000 } });
  await page.locator("#demo-next").click();
  assert.equal(await page.locator("#open-session").textContent(), "Start Focus Session");
  assert.equal(await page.locator("#timer-menu").getByText("Movement Break…", { exact: true }).count(), 1);
  await page.locator("#demo-next").click();
  assert.equal(await page.locator("#session-heading").textContent(), "Focus Session Name");
  assert.equal((await page.locator("#session-panel").boundingBox()).width, 426);
  assert.equal(await page.locator("#session-panel").evaluate((panel) => getComputedStyle(panel).backgroundColor), "rgb(30, 30, 30)");
  const nameBox = await page.locator("#session-name").boundingBox();
  const durationBox = await page.locator("#session-duration").boundingBox();
  assert.equal(nameBox.y, durationBox.y, "Fields should share the native screenshot's horizontal row");
  assert.equal(await page.locator("#session-form").getByRole("button", { name: "OK", exact: true }).count(), 1);
  await page.locator("#session-duration").fill("0");
  await page.locator("#demo-next").click();
  await assertState(page, "setup");
  await page.locator("#session-duration").fill("600");
  await page.locator("#demo-next").click();
  await assertState(page, "focus");
  assert.match(await page.locator("#focus-panel").textContent(), /Focus session started/);
  assert.match(await page.locator("#focus-panel").textContent(), /Your focus session has started\./);
  assert.match(await page.locator("#menu-countdown").textContent(), /^(600:00|599:5\d)$/);
  await page.close();
});

test("Cancel and Escape close session setup; the movement switch controls suggestions", async () => {
  const page = await newPage();
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await page.locator("#cancel-session").click();
  await assertState(page, "idle");
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await page.keyboard.press("Escape");
  await assertState(page, "idle");
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await page.getByRole("switch", { name: "Movement breaks" }).uncheck();
  assert.equal(await page.locator("#movement-rotation").isVisible(), false);
  assert.equal(await page.locator("#movement-off-message").isVisible(), true);
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await assertState(page, "break");
  assert.equal(await page.locator("#movement-panel").isVisible(), false);
  assert.match(await page.locator("#menu-countdown").textContent(), /^[45]:[0-5]\d$/);
  await page.close();
});

test("the notification keeps its demo-only shortcut visible without stopping focus time", async () => {
  const page = await newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 1000 } });
  await page.clock.install();
  for (let step = 0; step < 3; step++) await page.locator("#demo-next").click();
  const banner = page.locator("#focus-panel");
  const box = await banner.boundingBox();
  assert.equal(box.width, 336);
  assert.ok(box.height >= 110 && box.height <= 160, "Allow a clearly separated demo-only action beneath the native message");
  assert.equal((await banner.locator("img").boundingBox()).width, 32);
  assert.equal(await banner.locator(".notification-time").count(), 0, "Do not invent an extra timestamp row");
  assert.equal(await page.locator("#menu-countdown").textContent(), "25:00");
  assert.equal(await page.getByRole("button", { name: "Skip ahead to your break", exact: false }).first().isVisible(), true);
  assert.equal(await banner.locator(".notification-demo-label").textContent(), "Website demo only");
  await page.clock.fastForward(6000);
  assert.equal(await banner.isVisible(), true, "Do not hide the shortcut while visitors read");
  assert.equal(await page.locator("#workday-demo").getAttribute("data-state"), "focus");
  assert.match(await page.locator("#menu-countdown").textContent(), /^24:/);
  await page.locator("#notification-skip").click();
  await assertState(page, "movement");
  assert.equal(await banner.isVisible(), false);
  await page.close();
});

test("versioned landing assets avoid stale CSS/JS and apply the actual notification styles", async () => {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  let staleRequests = 0;
  // Model a warm browser still holding obsolete files at the old unversioned URLs.
  await page.route(/\/(styles\.css|landing\.css|native-demo\.css|demo\.js)$/, async (route) => {
    staleRequests++;
    await route.fulfill({ contentType: route.request().url().endsWith(".js") ? "text/javascript" : "text/css", body: "/* obsolete cached asset */" });
  });
  await page.goto(baseURL);
  await page.locator("#workday-demo:not([hidden])").waitFor();
  const revisions = await page.locator('link[rel="stylesheet"], script[src]').evaluateAll((elements) => elements.map((element) => new URL(element.href || element.src).searchParams.get("v")));
  assert.equal(revisions.length, 5);
  assert.ok(revisions.every(Boolean), "Every landing CSS/JS URL must be versioned");
  assert.equal(new Set(revisions).size, 1, "Keep the HTML/CSS/JS bundle on one asset revision");
  assert.equal(staleRequests, 0);
  for (let step = 0; step < 3; step++) await page.locator("#demo-next").click();
  const styles = await page.locator("#notification-skip").evaluate((button) => {
    const style = getComputedStyle(button);
    return { borderStyle: style.borderTopStyle, borderWidth: style.borderTopWidth, fontSize: style.fontSize, borderRadius: style.borderRadius, bannerDisplay: getComputedStyle(button.closest(".native-notification")).display };
  });
  assert.deepEqual(styles, { borderStyle: "solid", borderWidth: "1px", fontSize: "12px", borderRadius: "6px", bannerDisplay: "grid" });
  await page.locator("#notification-skip").click();
  await assertState(page, "movement");
  await page.close();
});

test("closing the notification leaves focus running and the existing fallback shortcut usable", async () => {
  const page = await newPage({ reducedMotion: "reduce" });
  await page.clock.install();
  for (let step = 0; step < 3; step++) await page.locator("#demo-next").click();
  await page.locator("#focus-panel").hover();
  await page.clock.fastForward(6000);
  assert.equal(await page.locator("#focus-panel").isVisible(), true);
  await page.getByRole("button", { name: "Dismiss example notification", exact: true }).click();
  assert.equal(await page.locator("#focus-panel").isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), "demo-next");
  await page.clock.fastForward(2000);
  assert.equal(await page.locator("#workday-demo").getAttribute("data-state"), "focus");
  assert.match(await page.locator("#menu-countdown").textContent(), /^24:/);
  await page.locator("#demo-next").click();
  await assertState(page, "movement");
  await page.close();
});

test("leaving focus hides the notification without later overwriting the break guide", async () => {
  const page = await newPage({ reducedMotion: "reduce" });
  await page.clock.install();
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  await page.clock.fastForward(6000);
  await assertState(page, "movement");
  assert.match(await page.locator("#demo-instruction").textContent(), /The app’s break window/);
  await page.close();
});

test("the asterisk highlights the nearby explanation without navigation, scrolling or layout shift", async () => {
  const page = await newPage({ reducedMotion: "reduce", viewport: { width: 1440, height: 1000 } });
  for (let step = 0; step < 3; step++) await page.locator("#demo-next").click();
  assert.equal(await page.locator("#notification-skip").getAttribute("aria-describedby"), "demo-skip-note");
  const before = await page.evaluate(() => ({
    url: location.href, x: scrollX, y: scrollY,
    note: document.querySelector("#demo-skip-note").getBoundingClientRect().toJSON(),
  }));
  const highlight = page.getByRole("button", { name: "Highlight the demo-only shortcut explanation", exact: true });
  await highlight.click();
  const after = await page.evaluate(() => ({
    url: location.href, x: scrollX, y: scrollY,
    note: document.querySelector("#demo-skip-note").getBoundingClientRect().toJSON(),
  }));
  assert.deepEqual(after, before, "Highlighting must not navigate, scroll or resize/reposition the note");
  const note = page.locator("#demo-skip-note");
  assert.equal(await note.evaluate((element) => element.classList.contains("is-highlighted")), true);
  assert.equal(await note.evaluate((element) => getComputedStyle(element).outlineColor), "rgb(217, 119, 6)");
  await highlight.focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => location.href), before.url);
  assert.equal(await page.evaluate(() => scrollY), before.y);
  assert.match(await note.textContent(), /^\* No need to wait:/);
  assert.match(await note.textContent(), /not part of the Mac app/);
  assert.match(await note.textContent(), /does not shorten a real focus session/);
  assert.equal(await note.evaluate((element) => element.closest(".demo-guide") !== null), true);
  assert.equal(await page.locator(".demo-footnote").count(), 0, "Do not duplicate the note at the bottom of the page");
  assert.equal(await page.locator("#workday-demo").getAttribute("data-state"), "focus");
  await page.locator("#notification-skip").click();
  await assertState(page, "movement");
  assert.equal(await note.evaluate((element) => element.classList.contains("is-highlighted")), false, "Clear the highlight when the tour advances");
  await page.close();
});

test("the notification shortcut respects the movement-off selection", async () => {
  const page = await newPage();
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await page.getByRole("switch", { name: "Movement breaks" }).uncheck();
  await page.locator("#demo-next").click();
  await page.locator("#notification-skip").click();
  await assertState(page, "break");
  assert.equal(await page.locator("#movement-panel").isVisible(), false);
  await page.close();
});

test("Dismiss closes only the suggestion and leaves the normal break clock running", async () => {
  const page = await newPage();
  await page.clock.install();
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  assert.equal(await page.locator("#break-remaining").textContent(), "5:00");
  await page.clock.fastForward(2000);
  assert.equal(await page.locator("#break-remaining").textContent(), "4:58");
  await page.locator("#dismiss-movement").click();
  await assertState(page, "break");
  await page.clock.fastForward(3000);
  assert.equal(await page.locator("#menu-countdown").textContent(), "4:55");
  await page.locator("#reset-demo").click();
  await assertState(page, "idle");
  assert.equal(await page.locator("#movement-enabled").isChecked(), true);
  await page.clock.fastForward(2000);
  assert.equal(await page.locator("#menu-countdown").textContent(), "25:00");
  await page.close();
});

test("target controls match current app defaults and never compress rests to fit", async () => {
  const page = await newPage();
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  assert.equal(await page.locator("#target-summary").textContent(), "Your target: 2 sets of 8 reps");
  assert.equal(await page.locator("#target-estimate").textContent(), "Estimated total: ~1 min 44 sec, including rest.");
  await page.locator("#target-editor summary").click();
  await page.getByLabel("Repetitions per set", { exact: true }).fill("12");
  assert.equal(await page.locator("#target-summary").textContent(), "Your target: 2 sets of 12 reps");
  assert.equal(await page.locator("#target-estimate").textContent(), "Estimated total: ~2 min 16 sec, including rest.");
  await page.getByLabel("Repetitions per set", { exact: true }).fill("999");
  assert.equal(await page.locator("#target-summary").textContent(), "Skip this movement for this break");
  assert.match(await page.locator("#target-fit-note").textContent(), /don’t rush/);
  assert.equal(await page.locator("#target-rest").textContent(), "Rest at least 30 seconds between sets.");
  await page.locator("#reset-target").click();
  assert.equal(await page.locator("#target-summary").textContent(), "Your target: 2 sets of 8 reps");
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#movement-target-name").textContent(), "Yoga");
  assert.equal(await page.locator("#movement-heading").textContent(), "Floor cat-cow");
  await page.locator("#close-movement").click();
  await assertState(page, "break");
  await page.close();
});

test("two rotation targets have separate suggestions and wrap without repeating the last choice", async () => {
  const page = await newPage();
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  assert.equal(await page.locator("#movement-rotation li").count(), 2);
  assert.match(await page.locator("#movement-rotation li").nth(0).textContent(), /1\. Desk Breaks/);
  assert.match(await page.locator("#movement-rotation li").nth(1).textContent(), /2\. Yoga/);
  assert.equal(await page.locator("#movement-rotation .is-next").getAttribute("data-rotation-target"), "desk");
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  assert.equal(await page.locator("#movement-target-name").textContent(), "Desk Breaks");
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Standing calf raise");
  assert.equal(await page.locator("#movement-target-name").textContent(), "Desk Breaks");
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Seated shoulder rolls");
  await page.locator("#next-target").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#movement-target-name").textContent(), "Yoga");
  assert.equal(await page.locator("#movement-heading").textContent(), "Floor cat-cow");
  assert.equal(await page.locator("#cat-cow-figure").isVisible(), true);
  assert.equal(await page.locator("#movement-rotation .is-next").getAttribute("data-rotation-target"), "desk");
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Chair pose");
  assert.equal(await page.locator("#movement-target-name").textContent(), "Yoga");
  assert.equal(await page.locator("#chair-pose-figure").isVisible(), true);
  assert.equal(await page.locator("[data-movement-figure]:not([hidden])").count(), 1);
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Floor cat-cow");
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#movement-target-name").textContent(), "Desk Breaks");
  assert.equal(await page.locator("#movement-heading").textContent(), "Standing calf raise");
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Chair pose");
  await page.close();
});

test("Yoga suggestions use the correct difficulty, rep or hold controls and estimates", async () => {
  const page = await newPage();
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#target-summary").textContent(), "Your target: 2 sets of 8 reps");
  assert.equal(await page.locator("#target-estimate").textContent(), "Estimated total: ~2 min 36 sec, including rest.");
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#movement-difficulty").textContent(), "Intermediate");
  assert.equal(await page.locator("#target-summary").textContent(), "Your target: Hold for 15 seconds · 2 times total");
  assert.equal(await page.locator("#target-estimate").textContent(), "Estimated total: ~1 min 20 sec, including rest.");
  assert.equal(await page.locator("#target-rest").textContent(), "Rest at least 30 seconds between repeats.");
  await page.locator("#target-editor summary").click();
  assert.equal(await page.getByLabel("Repeats", { exact: true }).inputValue(), "2");
  const hold = page.getByLabel("Hold duration", { exact: true });
  assert.equal(await hold.getAttribute("max"), "3600");
  await hold.fill("20");
  assert.equal(await page.locator("#target-summary").textContent(), "Your target: Hold for 20 seconds · 2 times total");
  assert.equal(await page.locator("#target-estimate").textContent(), "Estimated total: ~1 min 30 sec, including rest.");
  await page.getByLabel("Repeats", { exact: true }).fill("1");
  assert.equal(await page.locator("#target-summary").textContent(), "Your target: Hold for 20 seconds · 1 time total");
  assert.equal(await page.locator("#target-estimate").textContent(), "Estimated total: ~30 sec, including rest.");
  await page.locator("#reset-target").click();
  assert.equal(await hold.inputValue(), "15");
  assert.equal(await page.getByLabel("Repeats", { exact: true }).inputValue(), "2");
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#target-amount-label").textContent(), "Repetitions per set");
  assert.equal(await page.locator("#target-amount").getAttribute("max"), "999");
  assert.equal(await page.locator("#chair-pose-figure").isVisible(), false);
  await page.close();
});

test("suggestions keep per-movement targets, leave the break clock alone and reset on replay", async () => {
  const page = await newPage({ reducedMotion: "reduce" });
  await page.clock.install();
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  await page.locator("#target-editor summary").click();
  await page.getByLabel("Repetitions per set", { exact: true }).fill("12");
  await page.clock.fastForward(2000);
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#break-remaining").textContent(), "4:58");
  assert.equal(await page.locator("#target-amount").inputValue(), "8");
  await page.locator("#target-editor summary").click();
  await page.getByLabel("Repetitions per set", { exact: true }).fill("10");
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#target-amount").inputValue(), "15");
  await page.locator("#next-target").click();
  await page.locator("#another-movement").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Seated shoulder rolls");
  assert.equal(await page.locator("#target-amount").inputValue(), "12");
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Floor cat-cow");
  assert.equal(await page.locator("#target-amount").inputValue(), "10");
  await page.locator("#reset-demo").click();
  assert.equal(await page.locator("#movement-rotation .is-next").getAttribute("data-rotation-target"), "desk");
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Seated shoulder rolls");
  assert.equal(await page.locator("#target-amount").inputValue(), "8");
  await page.locator("#next-target").click();
  assert.equal(await page.locator("#movement-heading").textContent(), "Floor cat-cow");
  assert.equal(await page.locator("#target-amount").inputValue(), "8");
  await page.close();
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`all demo panels fit the desktop and the page at ${width}px`, async () => {
    const page = await newPage({ viewport: { width, height: 900 } });
    assert.equal(await page.locator(".landing-header .nav-demo").isVisible(), true, "Keep the demo entry point visible at every screen width");
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "Header links must not cause horizontal overflow");
    if (width <= 850) {
      await page.locator(".landing-header .nav-demo").click();
      await assertState(page, "idle");
      assert.equal(await page.evaluate(() => document.activeElement.id), "menu-timer");
    }
    for (const state of ["idle", "menu", "setup", "focus", "movement", "complete"]) {
      await assertState(page, state);
      const layout = await page.evaluate(() => {
        const desktop = document.querySelector(".desktop").getBoundingClientRect();
        const visible = document.querySelector(".desktop > [id]:not([hidden])").getBoundingClientRect();
        return {
          noOverflow: document.documentElement.scrollWidth <= innerWidth,
          fits: visible.left >= desktop.left && visible.right <= desktop.right + 1 && visible.top >= desktop.top && visible.bottom <= desktop.bottom + 1,
          inViewport: visible.top >= 0 && visible.bottom <= innerHeight,
        };
      });
      assert.equal(layout.noOverflow, true, `${state}: horizontal overflow`);
      assert.equal(layout.fits, true, `${state}: panel clipped by desktop`);
      if (state !== "idle") assert.equal(layout.inViewport, true, `${state}: new panel left offscreen`);
      if (state === "movement") {
        await page.locator("#another-movement").click();
        assert.equal(await page.locator("#movement-panel").evaluate((panel) => panel.getBoundingClientRect().bottom <= panel.closest(".desktop").getBoundingClientRect().bottom + 1), true, "Alternative movement is clipped");
        await page.locator("#next-target").click();
        await page.locator("#another-movement").click();
        assert.equal(await page.locator("#movement-target-name").textContent(), "Yoga");
        assert.equal(await page.locator("#movement-scroll").evaluate((panel) => panel.scrollWidth <= panel.clientWidth + 1), true, "Yoga details overflow horizontally");
        await page.locator("#target-editor summary").click();
        assert.equal(await page.locator("#movement-scroll").evaluate((panel) => panel.scrollWidth <= panel.clientWidth + 1), true, "Hold controls overflow horizontally");
      }
      if (state !== "complete") await page.locator("#demo-next").click();
    }
    await page.close();
  });
}

test("reduced motion keeps static sample captions and disables the notification entry animation", async () => {
  const page = await newPage({ reducedMotion: "reduce" });
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  await assertState(page, "movement");
  assert.equal(await page.locator("#play-movement").count(), 0);
  assert.equal(await page.locator("#focus-panel").evaluate((element) => getComputedStyle(element).animationName), "none");
  assert.equal(await page.locator("#movement-illustration").isVisible(), true);
  assert.equal(await page.locator(".native-media-label").isVisible(), true);
  await page.close();
});

test("without JavaScript, the page explains the flow and still links to the App Store", async () => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto(baseURL);
  assert.equal(await page.locator("#workday-demo").isVisible(), false);
  assert.equal(await page.locator(".static-demo").isVisible(), true);
  assert.ok(await page.locator('a[href="https://apps.apple.com/app/id6819719002"]').count() >= 3);
  await page.close();
});

test("website resources are local; demo data is not persisted", async () => {
  const page = await browser.newPage();
  const external = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== baseURL) external.push(request.url());
  });
  await page.goto(baseURL);
  await page.locator("#workday-demo:not([hidden])").waitFor();
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await page.locator("#session-name").fill("A private example");
  await page.reload();
  assert.equal(await page.locator("#session-name").inputValue(), "Write the project proposal");
  assert.deepEqual(await page.evaluate(() => ({ local: localStorage.length, session: sessionStorage.length })), { local: 0, session: 0 });
  assert.deepEqual(await page.context().cookies(), []);
  assert.ok(external.every((url) => url.startsWith("https://eu.i.posthog.com/")), "Only the explicit analytics endpoint is external");
  await page.close();
});

async function mockAnalytics(target) {
  const events = [];
  await target.route("https://eu.i.posthog.com/**", async (route) => {
    if (route.request().method() === "POST") events.push(route.request().postDataJSON());
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" },
      body: '{"status":1}',
    });
  });
  return events;
}

test("analytics count page loads automatically without a consent banner", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.goto(baseURL);
  assert.deepEqual(events.map((event) => event.event), ["$pageview"]);
  assert.equal(await page.locator("#analytics-preferences, #analytics-allow, #analytics-decline").count(), 0);
  assert.equal(await page.locator("[data-analytics-toggle]").textContent(), "Turn off website analytics");
  assert.deepEqual(await page.evaluate(() => Object.keys(localStorage)), []);
  await page.locator("#demo-next").click();
  assert.deepEqual(events.map((event) => event.event), ["$pageview", "website_demo_started"]);
  await page.close();
});

test("automatic demo funnel has an explicit schema and excludes all demo text and raw URLs", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.goto(`${baseURL}/?utm_source=reddit&utm_medium=social&utm_campaign=movement-breaks&utm_term=private-search&email=secret@example.com#private-fragment`);
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await page.locator("#session-name").fill("Private customer contract");
  for (let step = 0; step < 3; step++) await page.locator("#demo-next").click();
  // Exercise the actual link without leaving the test page.
  await page.locator("#demo-download").evaluate((link) => link.addEventListener("click", (event) => event.preventDefault()));
  await page.locator("#demo-download").click();
  await page.locator("#demo-download").click();
  await page.waitForFunction(() => true);
  assert.deepEqual(events.map((event) => event.event), ["$pageview", "website_demo_started",
    "website_demo_setup_viewed", "website_demo_focus_started", "website_demo_break_reached",
    "website_demo_movement_viewed", "website_demo_completed", "website_app_store_clicked"]);
  assert.equal(new Set(events.map((event) => event.distinct_id)).size, 1);
  assert.match(events[0].distinct_id, /^[0-9a-f-]{36}$/);
  for (const event of events) {
    assert.deepEqual(Object.keys(event).sort(), ["api_key", "distinct_id", "event", "properties", "timestamp"]);
    assert.ok(Number.isFinite(Date.parse(event.timestamp)));
    assert.deepEqual(event.properties, {
      $process_person_profile: false, $geoip_disable: true, $ip: null,
      $current_url: "https://ebisbe.github.io/focus-timer-site/",
      page: "home", analytics_version: "automatic-v2", environment: "preview", referral_source: "direct",
      utm_source: "reddit", utm_medium: "social", utm_campaign: "movement-breaks",
    });
    assert.doesNotMatch(JSON.stringify(event), /Private customer|private-search|secret@example|private-fragment|session-name|target-sets/);
  }
  const storage = await page.evaluate(() => ({ keys: Object.keys(localStorage), session: sessionStorage.length }));
  assert.deepEqual(storage, { keys: [], session: 0 });
  assert.deepEqual(await page.context().cookies(), []);
  // Reload starts a new page load, never a returning-person identifier.
  const firstID = events[0].distinct_id;
  await page.reload();
  await page.locator("#workday-demo:not([hidden])").waitFor();
  assert.equal(events.length, 9);
  assert.notEqual(events[8].distinct_id, firstID);
  await page.close();
});

test("unknown campaign values and private referrers are reduced to categories", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.goto(`${baseURL}/?utm_source=person@example.com&utm_medium=secret&utm_campaign=contract`, { referer: "https://private-workspace.example.com/private?q=secret" });
  await page.locator("#demo-next").click();
  assert.equal(events.length, 2);
  assert.equal(events[0].properties.utm_source, "other");
  assert.equal(events[0].properties.utm_medium, "other");
  assert.equal(events[0].properties.utm_campaign, "other");
  assert.equal(events[0].properties.referral_source, "other");
  assert.doesNotMatch(JSON.stringify(events), /person@example|private-workspace|contract|q=secret/);
  await page.close();
});

test("footer opt-out stops events, persists, and re-enabling starts a fresh ID without backfill", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.goto(baseURL);
  await page.getByRole("button", { name: "Turn off website analytics", exact: true }).click();
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  assert.deepEqual(events.map((event) => event.event), ["$pageview"]);
  await page.reload();
  assert.equal(await page.locator("[data-analytics-toggle]").textContent(), "Turn on website analytics");
  assert.deepEqual(events.map((event) => event.event), ["$pageview"]);
  await page.getByRole("button", { name: "Turn on website analytics", exact: true }).click();
  assert.deepEqual(events.map((event) => event.event), ["$pageview", "$pageview"]);
  assert.notEqual(events[0].distinct_id, events[1].distinct_id);
  await page.close();
});

test("opt-out in another tab stops capture in an already-open page", async () => {
  const context = await browser.newContext();
  const events = await mockAnalytics(context);
  const first = await context.newPage();
  await first.goto(baseURL);
  const second = await context.newPage();
  await second.goto(baseURL);
  await second.getByRole("button", { name: "Turn off website analytics", exact: true }).click();
  await first.waitForFunction(() => document.getElementById("analytics-status").textContent.includes("off"));
  for (let step = 0; step < 4; step++) await first.locator("#demo-next").click();
  assert.deepEqual(events.map((event) => event.event), ["$pageview", "$pageview"]);
  await context.close();
});

test("opt-out aborts an in-flight capture and does not queue it for retry", async () => {
  const page = await browser.newPage();
  let attempts = 0;
  await page.addInitScript(() => {
    const originalFetch = window.fetch;
    window.captureSignals = [];
    window.fetch = (url, options) => {
      if (String(url).startsWith("https://eu.i.posthog.com/")) window.captureSignals.push(options.signal);
      return originalFetch.call(window, url, options);
    };
  });
  await page.route("https://eu.i.posthog.com/**", async (route) => {
    if (route.request().method() === "OPTIONS") {
      await route.fulfill({ status: 200, headers: { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type" } });
      return;
    }
    attempts++;
    // Intentionally leave the POST pending until withdrawal aborts the fetch.
  });
  const sent = page.waitForRequest((request) => request.url().startsWith("https://eu.i.posthog.com/") && request.method() === "POST");
  await page.goto(baseURL);
  await sent;
  await page.getByRole("button", { name: "Turn off website analytics", exact: true }).click();
  // Engines differ in whether an intercepted keepalive request emits requestfailed.
  // Verify the actual AbortSignal rather than relying on Playwright's transport event.
  assert.deepEqual(await page.evaluate(() => window.captureSignals.map((signal) => signal.aborted)), [true]);
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  assert.equal(attempts, 1);
  await page.close();
});

test("previous explicit declines are respected until expiry or an explicit new preference", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.addInitScript(() => localStorage.setItem("focus-timer-analytics-consent-v1", JSON.stringify({ choice: "denied", expires: Date.now() + 60000 })));
  await page.goto(baseURL);
  assert.deepEqual(events, []);
  await page.getByRole("button", { name: "Turn on website analytics", exact: true }).click();
  assert.deepEqual(events.map((event) => event.event), ["$pageview"]);
  await page.reload();
  assert.deepEqual(events.map((event) => event.event), ["$pageview", "$pageview"]);
  await page.close();
  const expired = await browser.newPage();
  const expiredEvents = await mockAnalytics(expired);
  await expired.addInitScript(() => localStorage.setItem("focus-timer-analytics-consent-v1", JSON.stringify({ choice: "denied", expires: Date.now() - 1000 })));
  await expired.goto(baseURL);
  assert.deepEqual(expiredEvents.map((event) => event.event), ["$pageview"]);
  await expired.close();
});

test("support and privacy pages never collect events", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.goto(baseURL);
  await page.goto(`${baseURL}/support/`);
  await page.goto(`${baseURL}/privacy/`);
  assert.equal(await page.locator("#website-analytics").count(), 1);
  assert.deepEqual(events.map((event) => event.event), ["$pageview"]);
  await page.close();
});

test("blocked storage and failed analytics requests never break the demo", async () => {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw new Error("Storage blocked"); } });
  });
  await page.route("https://eu.i.posthog.com/**", (route) => route.abort());
  await page.goto(baseURL);
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  await assertState(page, "movement");
  await page.reload();
  assert.equal(await page.locator("#analytics-preferences").count(), 0);
  assert.deepEqual(errors, []);
  await page.close();
});

test("browser GPC and Do Not Track signals disable automatic measurement", async () => {
  for (const property of ["globalPrivacyControl", "doNotTrack"]) {
    const page = await browser.newPage();
    const events = await mockAnalytics(page);
    await page.addInitScript((key) => Object.defineProperty(navigator, key, { get: () => key === "globalPrivacyControl" ? true : "1" }), property);
    await page.goto(baseURL);
    for (let step = 0; step < 5; step++) await page.locator("#demo-next").click();
    assert.deepEqual(events, []);
    assert.equal(await page.locator("[data-analytics-toggle]").isDisabled(), true);
    await page.close();
  }
});

test("movement-off users reach the main funnel without a false movement-view event", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.goto(baseURL);
  for (let step = 0; step < 2; step++) await page.locator("#demo-next").click();
  await page.getByRole("switch", { name: "Movement breaks" }).uncheck();
  for (let step = 0; step < 3; step++) await page.locator("#demo-next").click();
  await assertState(page, "complete");
  assert.deepEqual(events.filter((e) => e.event !== "website_demo_action").map((e) => e.event),
    ["$pageview", "website_demo_started", "website_demo_setup_viewed", "website_demo_focus_started",
      "website_demo_break_reached", "website_demo_completed"]);
  assert.equal(events.find((e) => e.event === "website_demo_action").properties.demo_action, "movement_toggled");
  await page.close();
});

test("demo action names are allowlisted and deduplicated without transmitting edited values", async () => {
  const page = await browser.newPage();
  const events = await mockAnalytics(page);
  await page.goto(baseURL);
  await page.locator(".hero [data-try-demo]").click();
  for (let step = 0; step < 4; step++) await page.locator("#demo-next").click();
  await page.locator("#another-movement").click();
  await page.locator("#another-movement").click();
  await page.locator("#next-target").click();
  await page.locator("#target-editor summary").click();
  await page.locator("#target-amount").fill("127");
  await page.locator("#reset-target").click();
  await page.locator("#dismiss-movement").click();
  await page.locator("#demo-next").click();
  await page.locator("#replay-demo").click();
  for (let step = 0; step < 5; step++) await page.locator("#demo-next").click();
  const actionNames = events.filter((e) => e.event === "website_demo_action").map((e) => e.properties.demo_action);
  // <details> toggle events are queued by the browser; request arrival order is
  // not an ordering guarantee for these independent exploration actions.
  assert.deepEqual(actionNames.sort(), ["try_demo", "another_suggestion", "next_target", "target_editor_opened",
    "target_changed", "target_reset", "movement_dismissed", "replay"].sort());
  assert.equal(events.filter((e) => e.event === "website_demo_completed").length, 1);
  assert.equal(events.filter((e) => e.event === "website_demo_started").length, 1);
  assert.doesNotMatch(JSON.stringify(events.map((e) => e.properties)), /127|target-amount|floor-cat-cow|Yoga/);
  const before = events.length;
  await page.evaluate(() => {
    for (const detail of [{ state: "unknown" }, { state: "toString" }, { action: "user-secret" }, null]) {
      window.dispatchEvent(new CustomEvent("focus-website-demo", { detail }));
    }
  });
  assert.equal(events.length, before);
  await page.close();
});

test("support, privacy, assets and internal anchor destinations resolve", async () => {
  const page = await newPage();
  const paths = await page.locator('a[href], link[rel="stylesheet"], link[rel="icon"], script[src], img[src]').evaluateAll((elements) => elements.map((element) => element.getAttribute("href") || element.getAttribute("src")).filter((href) => !/^(https?:|mailto:)/.test(href)));
  for (const href of new Set(paths)) {
    if (href.startsWith("#")) {
      assert.equal(await page.locator(href).count(), 1, `Missing anchor: ${href}`);
    } else {
      const response = await page.request.get(`${baseURL}/${href}`);
      assert.equal(response.status(), 200, `Broken local resource: ${href}`);
    }
  }
  await page.close();
});

test("movement count is presented as a starting collection, not a final limit", async () => {
  const page = await newPage();
  const note = page.locator("#free-and-full .catalog-note");
  assert.equal(await note.isVisible(), true);
  assert.equal(await note.textContent(), "72 movements is just the beginning. More movements are planned for future updates.");
  const faq = page.locator(".faq-list details").filter({ has: page.locator("summary", { hasText: "Will more movements be added?" }) });
  await faq.locator("summary").click();
  assert.equal(await faq.locator("p").isVisible(), true);
  assert.match(await faq.locator("p").textContent(), /starting collection, not a final limit/);
  assert.match(await faq.locator("p").textContent(), /add more movements in future updates/);
  assert.match(await page.locator("#free-and-full .release-note").textContent(), /Movement Breaks are available in version 1\.1/);
  assert.doesNotMatch(await page.locator("body").textContent(), /pending App Store approval|awaiting App Store approval/i);
  await page.close();
});

test("all pages use the supplied logo and favicon, with the original gradient colors", async () => {
  const page = await newPage();
  const palette = await page.locator("body").evaluate((element) => {
    const style = getComputedStyle(element);
    return ["--brand-navy", "--brand-blue", "--brand-sky"].map((name) => style.getPropertyValue(name).trim());
  });
  assert.deepEqual(palette, ["#173857", "#306f99", "#57c3ff"]);
  for (const route of ["/", "/support/", "/privacy/"]) {
    await page.goto(`${baseURL}${route}`);
    const image = page.locator("header img");
    assert.equal(await image.count(), 1);
    assert.equal(await image.evaluate((element) => element.complete && element.naturalWidth > 0), true);
    assert.match(await image.getAttribute("src"), /assets\/focus-timer\.svg$/);
    assert.match(await page.locator('link[rel="icon"]').getAttribute("href"), /assets\/favicon\.svg$/);
  }
  for (const asset of ["focus-timer.svg", "favicon.svg"]) {
    const response = await page.request.get(`${baseURL}/assets/${asset}`);
    const svg = await response.text();
    for (const color of palette) assert.ok(svg.includes(`stop-color="${color}"`));
    assert.equal((svg.match(/<path /g) || []).length, 2, "Keep both original logo paths");
  }
  await page.close();
});
