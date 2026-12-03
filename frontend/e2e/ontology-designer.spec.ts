/// <reference lib="dom" />
import { expect, test } from "@playwright/test";
import { signIn } from "./workflow-fixtures";

test("ontology studio layout and editing", async ({ page, request }, testInfo) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await signIn(page);
  const created = page.waitForResponse((response) =>
    response.url().endsWith("/api/v1/sessions") && response.request().method() === "POST");
  await page.getByLabel("Workspace name").fill("Disposable visual designer");
  await page.getByRole("button", { name: "Create Workspace" }).click();
  const session = await created;
  const overview = (await session.json()).data.id as string;
  const base = session.url() + "/" + overview;
  const authorization = (await session.request().headerValue("authorization")) ?? "";
  const headers = { authorization };
  expect((await request.put(base + "/scope", {
    headers, data: { project: "Synthetic design", business_questions: ["How many rows?"] },
  })).ok()).toBeTruthy();
  const multipart = new FormData();
  multipart.append("files", new Blob(["id,label\n1,One\n2,Two\n"], { type: "text/csv" }), "items.csv");
  multipart.append("files", new Blob(["id,label\n1,Blue\n"], { type: "text/csv" }), "tags.csv");
  expect((await request.post(base + "/sources/upload", { headers, multipart })).ok()).toBeTruthy();
  for (const stage of ["extract", "analyze"]) {
    expect((await request.post(base + "/metadata/" + stage, { headers })).ok()).toBeTruthy();
  }
  expect((await request.post(base + "/ontology/draft", { headers, data: { mode: "new" } })).ok()).toBeTruthy();
  const catalog = await request.get(base + "/metadata", { headers });
  const [table, secondTable] = Object.keys((await catalog.json()).data.tables);
  expect(secondTable).toBeTruthy();
  await page.getByRole("link", { name: "Ontology Studio", exact: true }).click();
  const diagram = page.getByRole("region", { name: "Ontology diagram" });
  await expect(diagram.locator("canvas").first()).toBeVisible();
  const assets = page.getByRole("region", { name: "Source assets" });
  const inspector = page.locator(".ontology-inspector");
  const toolbar = page.getByRole("group", { name: "Graph controls" });
  const width = async () => (await diagram.boundingBox())!.width;
  for (const [w, h] of [[1366, 768], [1440, 900], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    const graph = (await diagram.boundingBox())!;
    const left = (await assets.boundingBox())!;
    const right = (await inspector.boundingBox())!;
    expect(left.x + left.width).toBeLessThanOrEqual(graph.x);
    expect(graph.x + graph.width).toBeLessThanOrEqual(right.x);
    expect((await toolbar.boundingBox())!.y).toBeGreaterThanOrEqual(graph.y + graph.height - 1);
  }
  await page.setViewportSize({ width: 1366, height: 768 });
  let previousWidth = await width();
  await page.getByRole("button", { name: "Collapse source assets" }).click();
  await expect.poll(width).toBeGreaterThan(previousWidth);
  await page.getByRole("button", { name: "Expand source assets" }).click();
  previousWidth = await width();
  await page.getByRole("separator", { name: "Resize source assets" }).press("ArrowRight");
  await expect.poll(width).toBeLessThan(previousWidth);
  previousWidth = await width();
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await expect.poll(width).toBeGreaterThan(previousWidth);
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await page.getByRole("button", { name: "Collapse inspector" }).click();
  await page.getByRole("button", { name: "Expand inspector" }).click();
  await page.setViewportSize({ width: 1093, height: 614 });
  await page.getByRole("button", { name: "Expand source assets" }).click();
  await expect(assets.getByLabel("Search source assets")).toBeVisible();
  await page.getByRole("button", { name: "Expand inspector" }).click();
  await expect(assets.getByLabel("Search source assets")).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1093);
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(assets.getByLabel("Search source assets")).toBeVisible();
  const dataTransfer = await page.evaluateHandle((tableName) => {
    const data = new DataTransfer();
    data.setData("application/x-kg-source-asset", tableName);
    return data;
  }, table);
  const bounds = await diagram.boundingBox();
  if (!bounds) throw new Error("Missing diagram bounds");
  await diagram.dispatchEvent("drop", { dataTransfer, clientX: bounds.x + 130, clientY: bounds.y + 135 });
  await expect(page.getByRole("heading", { name: "Entity Inspector" })).toBeVisible();
  await page.getByRole("textbox", { name: "Identifier columns" }).fill("id");
  await page.getByRole("textbox", { name: "Identifier columns" }).blur();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Ontology draft saved.")).toBeVisible();
  const saved = await request.get(base + "/ontology/designer", { headers });
  const design = (await saved.json()).data;
  expect(design.ontology.classes).toHaveLength(1);
  expect(Object.keys(design.positions)).toEqual([design.ontology.classes[0].name]);
  const validate = page.getByRole("button", { name: "Validate ontology", exact: true });
  if (process.env.KG_WORKFLOW_POLICY === "poc_validation_only") await expect(validate).toBeEnabled();
  const canValidate = await validate.isEnabled();
  if (canValidate) {
    await validate.click();
    await expect(page.locator(".ontology-validation")).toContainText(/Validation (passed|warnings|failed)/);
  }
  previousWidth = await width();
  await page.getByRole("button", { name: "Full screen", exact: true }).click();
  await expect.poll(width).toBeGreaterThan(previousWidth);
  await expect(page.getByRole("heading", { name: "Entity Inspector" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Full screen", exact: true })).toBeVisible();

  const search = page.getByRole("textbox", { name: "Find an entity or relationship" });
  await search.fill(design.ontology.classes[0].name);
  await search.press("Enter");
  await expect(page.getByRole("heading", { name: "Entity Inspector" })).toBeVisible();
  const canvas = (await diagram.boundingBox())!;
  const first = { x: canvas.x + canvas.width / 2, y: canvas.y + canvas.height / 2 };
  const second = { x: first.x - 120, y: first.y + 45 };
  await diagram.dispatchEvent("drop", {
    dataTransfer: await page.evaluateHandle((name) => {
      const data = new DataTransfer();
      data.setData("application/x-kg-source-asset", name);
      return data;
    }, secondTable),
    clientX: second.x, clientY: second.y,
  });
  const handle = page.getByRole("button", { name: "Drag to connect entities" });
  await expect(handle).toBeVisible();
  const start = (await handle.boundingBox())!;
  const currentCanvas = (await diagram.boundingBox())!;
  const destination = { x: currentCanvas.x + canvas.width / 2, y: currentCanvas.y + canvas.height / 2 };
  const drag = async () => {
    await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await page.mouse.down();
    await page.mouse.move(destination.x, destination.y, { steps: 6 });
    await expect(page.locator(".ontology-connection-preview")).toBeVisible();
  };
  await drag();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(page.locator(".ontology-connection-preview")).toBeHidden();
  await drag();
  await page.mouse.up();
  await expect(page.getByRole("heading", { name: "Relationship Inspector" })).toBeVisible();
  if (canValidate) await expect(page.locator(".ontology-validation")).toContainText("Validation outdated");
  for (const [w, h] of [[1366, 768], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.evaluate(() => window.scrollTo(0, 0));
    expect((await toolbar.boundingBox())!.y + (await toolbar.boundingBox())!.height).toBeLessThanOrEqual(h);
    const screenshot = testInfo.outputPath(`ontology-studio-${w}x${h}.png`);
    await page.screenshot({ path: screenshot });
    await testInfo.attach(`Ontology Studio ${w}x${h}`, { path: screenshot, contentType: "image/png" });
  }
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("link", { name: "Workspace Overview", exact: true }).click();
  await page.reload();
  await page.getByRole("link", { name: "Ontology Studio", exact: true }).click();
  await expect(page.getByText(/1 classes .* 0 relationships/)).toBeVisible();
});
