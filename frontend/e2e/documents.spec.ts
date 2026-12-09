import { expect, test } from "@playwright/test";
import { signIn, workflowCredentials } from "./workflow-fixtures";

test("reviews local document claims and opens their graph evidence", async ({ page, request }) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  const api = `http://127.0.0.1:${process.env.KG_E2E_BACKEND_PORT ?? "8000"}/api/v1`;
  const login = await request.post(api + "/login", { data: workflowCredentials });
  expect(login.ok()).toBeTruthy();
  const headers = { Authorization: "Bearer " + (await login.json()).access_token };
  const name = `Synthetic document pilot ${Date.now()}`;
  const created = await request.post(api + "/sessions", { headers, data: { name } });
  expect(created.ok()).toBeTruthy();
  const id = (await created.json()).data.id;
  const session = api + "/sessions/" + id;
  const scope = await request.put(session + "/scope", {
    headers, data: { project: name, business_questions: ["How many Asset entities are there?"] },
  });
  expect(scope.ok()).toBeTruthy();
  const manageSource = () => page.getByRole("link", { name: "Manage Source", exact: true }).click();
  const reopenSources = async () => {
    await page.goto(`/workspaces/${id}/overview`);
    await manageSource();
  };
  const screenshot = async (name: string) => {
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.screenshot({ path: test.info().outputPath(name), fullPage: true, animations: "disabled" });
  };

  await signIn(page);
  await page.getByRole("link", { name: new RegExp(name) }).click();
  await manageSource();
  const structured = page.getByRole("radio", { name: "Structured Data", exact: true });
  const unstructured = page.getByRole("radio", { name: "Unstructured Data", exact: true });
  await expect(structured).toBeChecked();
  await expect(page.getByText("Source Connection", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Choose Files" })).toHaveCount(0);
  await screenshot("structured-data.png");
  await structured.focus();
  await structured.press("ArrowRight");
  await expect(unstructured).toBeChecked();
  await expect(page.getByText("Source Connection", { exact: true })).toHaveCount(0);
  const upload = page.getByRole("button", { name: "Upload and Process Documents" });
  await expect(upload).toBeDisabled();
  const drop = page.getByText("Drag and drop your documents here", { exact: true });
  const payload = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["example"], "invalid.exe"));
    return data;
  });
  await drop.dispatchEvent("drop", { dataTransfer: payload });
  await expect(page.getByText("invalid.exe has an unsupported format.")).toBeVisible();
  await expect(upload).toBeDisabled();
  const validDrop = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File(["Example"], "dragged.txt", { type: "text/plain" }));
    return data;
  });
  await drop.dispatchEvent("drop", { dataTransfer: validDrop });
  await expect(upload).toBeEnabled();
  await page.getByRole("button", { name: "Clear selection" }).click();
  await expect(upload).toBeDisabled();
  const oversized = Buffer.alloc(2 * 1024 * 1024 + 1);
  await page.getByLabel("Documents", { exact: true }).setInputFiles({
    name: "large.txt", mimeType: "text/plain", buffer: oversized,
  });
  await expect(page.getByText("large.txt must contain between 1 byte and 2 MiB.")).toBeVisible();
  await page.getByLabel("Documents", { exact: true }).setInputFiles(
    Array.from({ length: 6 }, (_, index) => ({ name: `file${index}.txt`, mimeType: "text/plain", buffer: Buffer.from("example") })),
  );
  await expect(page.getByText("Choose up to 5 files per upload.")).toBeVisible();
  await page.getByLabel("Documents", { exact: true }).setInputFiles([
    { name: "assets.txt", mimeType: "text/plain", buffer: Buffer.from("Asset A1 belongs to Team T1.") },
    { name: "assets.json", mimeType: "application/json", buffer: Buffer.from('{"asset":"A2","team":"T1"}') },
    { name: "remove.txt", mimeType: "text/plain", buffer: Buffer.from("Remove before upload.") },
  ]);
  await page.getByRole("button", { name: "Remove remove.txt" }).click();
  await expect(page.getByText("remove.txt", { exact: true })).toHaveCount(0);
  await screenshot("unstructured-data.png");
  const desktop = page.viewportSize()!;
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  const structuredBounds = (await structured.boundingBox())!;
  const unstructuredBounds = (await unstructured.boundingBox())!;
  expect(unstructuredBounds.y).toBeGreaterThan(structuredBounds.y);
  await screenshot("unstructured-data-mobile.png");
  await page.setViewportSize(desktop);
  await page.getByRole("button", { name: "Expand sidebar" }).click();
  await upload.click();
  await expect(page.getByRole("button", { name: "Preview assets.txt", exact: true })).toBeVisible();
  await reopenSources();
  await expect(unstructured).toBeChecked();
  await page.getByRole("button", { name: "Preview assets.txt", exact: true }).click();
  await page.getByRole("checkbox", { name: "Asset A1 belongs to Team T1." }).check();
  await page.getByRole("button", { name: "Preview assets.json", exact: true }).click();
  await page.getByRole("checkbox", { name: /"asset": "A2"/ }).check();
  await page.getByRole("button", { name: "Use reviewed claims as source" }).click();
  await expect(page.getByText("Document source connected.", { exact: false })).toBeVisible();
  await expect(page.getByRole("link", { name: "Continue to Goal & Scope" })).toBeVisible();
  await expect(structured).toBeDisabled();
  await screenshot("unstructured-reviewed-claims.png");
  await reopenSources();
  await expect(unstructured).toBeChecked();
  await page.getByRole("button", { name: "Preview assets.txt", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Asset A1 belongs to Team T1." })).toBeChecked();

  const post = async (path: string, data?: object) => {
    const response = await request.post(session + path, { headers, data });
    expect(response.ok(), path + " " + await response.text()).toBeTruthy();
    return (await response.json()).data;
  };
  await page.getByRole("link", { name: "Schema Extraction & Analysis", exact: true }).click();
  const metadataPosts: string[] = [];
  page.on("request", (req) => {
    if (req.method() === "POST" && /\/metadata\/(extract|analyze)$/.test(req.url())) {
      metadataPosts.push(req.url().split("/").at(-1)!);
    }
  });
  await page.getByRole("button", { name: "Extract Metadata & Schema Analysis" }).click();
  await expect(page.getByText("Metadata extraction and schema analysis completed successfully.")).toBeVisible();
  expect(metadataPosts).toEqual(["extract", "analyze"]);
  await page.getByRole("button", { name: /^Schema Extraction Inspect/ }).click();
  await expect(page.getByRole("heading", { name: "Reviewed claims and evidence" })).toBeVisible();
  await page.getByRole("combobox", { name: "Document", exact: true }).click();
  await page.getByRole("option", { name: "assets.txt", exact: true }).click();
  await expect(page.getByText("Asset A1 belongs to Team T1.", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Qualified table")).toHaveCount(0);
  await page.getByRole("button", { name: /^Schema Analysis Review/ }).click();
  await expect(page.getByRole("heading", { name: "Relationship candidates", exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Continue to Ontology Studio" }).click();
  await expect(page).toHaveURL(/\/ontology$/);
  await expect(page.getByRole("button", { name: "Create draft" })).toBeVisible();
  await post("/ontology/draft", { mode: "schema" });
  await post("/ontology/draft/save");
  const stages = await request.get(api + "/stages", { headers });
  if ((await stages.json()).data.some((stage: { no: number }) => stage.no === 6)) {
    await post("/ontology/suggestions/skip");
    await post("/ontology/review", { actor: "data.modeller" });
    expect((await post("/ontology/validate")).ok).toBeTruthy();
    await post("/ontology/approve", { author: "data.modeller", reviewer: "reviewer.lead" });
  } else {
    expect((await post("/ontology/validate")).ok).toBeTruthy();
  }
  for (let stage = 10; stage <= 15; stage++) await post(`/builds/stages/${stage}`, {});
  await post("/graphs/snapshots", {});
  await page.goto(`/workspaces/${id}/overview`);
  await page.getByRole("link", { name: "Explore Knowledge Graph", exact: true }).click();
  await page.getByText("Ask Your Knowledge Graph", { exact: true }).click();
  await page.getByRole("textbox", { name: "Ask a business question" }).fill("How many Asset entities are there?");
  await page.getByRole("button", { name: "Ask graph", exact: true }).click();
  await expect(page.getByText("Answered by rules.", { exact: true })).toBeVisible();
  await expect(page.getByText("2 matching entities in the selected graph.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Inspect Asset:A1", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Source evidence", exact: true })).toBeVisible();
  await expect(page.getByText("Asset A1 belongs to Team T1.", { exact: true })).toBeVisible();

  const isolated = await request.post(api + "/sessions", {
    headers, data: { name: `Synthetic empty workspace ${Date.now()}` },
  });
  expect(isolated.ok()).toBeTruthy();
  const isolatedId = (await isolated.json()).data.id;
  await page.goto(`/workspaces/${isolatedId}/overview`);
  await manageSource();
  await expect(structured).toBeChecked();
  await unstructured.check();
  await expect(page.getByRole("heading", { name: "Document Source" })).toBeVisible();
  await expect(page.getByText("assets.txt", { exact: true })).toHaveCount(0);
  expect(pageErrors).toEqual([]);
});
