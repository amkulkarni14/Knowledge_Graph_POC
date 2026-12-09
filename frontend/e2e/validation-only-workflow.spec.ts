import { expect, test, type ConsoleMessage } from "@playwright/test";
import { signIn } from "./workflow-fixtures";

test("validation-only policy hides governance stages and continues to build", async ({
  page,
}) => {
  test.setTimeout(150000);
  test.skip(process.env.KG_WORKFLOW_POLICY !== "poc_validation_only");
  const questionsEnabled = process.env.KG_SCOPE_BUSINESS_QUESTIONS === "true";
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await signIn(page);
  await page
    .getByLabel("Workspace name")
    .fill("Validation-only browser workspace");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page.getByRole("heading", { name: "Validation-only browser workspace" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Workflow Stages" })).toBeVisible();
  await page.getByRole("link", { name: "Start Workflow" }).click();
  const sidebar = page.getByRole("complementary", { name: "Main navigation" });
  const navigation = page.getByRole("navigation", {
    name: "Workflow navigation",
  });
  await expect(
    sidebar.getByRole("link", { name: "Ontology Studio", exact: true }),
  ).toBeVisible();
  for (const title of [
    "AI Suggestions",
    "Review & Approval",
    "Ontology Versioning",
  ])
    await expect(
      sidebar.getByRole("link", { name: title, exact: true }),
    ).toHaveCount(0);
  await expect(
    page.getByLabel("Workflow progress", { exact: true }),
  ).toContainText("0 of 13");
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Workflow Stages" })).toHaveCount(0);
  await expect(
    sidebar.getByRole("link", { name: "Graph Build Manager", exact: true }),
  ).toHaveAttribute("title", "Graph Build Manager");

  await sidebar
    .getByRole("link", { name: "Data Sources", exact: true })
    .click();
  await page.getByRole("combobox", { name: "Select data source" }).click();
  await page.getByRole("option", { name: "Upload Files", exact: true }).click();
  await page
    .getByLabel("Choose source files")
    .setInputFiles(
      [
        "accounts",
        "banks",
        "credit_enquiry",
        "credit_score",
        "customers",
        "loans",
        "payments",
      ].map((file) => `../data/samples/customer360/${file}.csv`),
    );
  await page.getByRole("button", { name: "Analyze and connect files" }).click();
  await page.getByRole("checkbox", { name: "Select all on this page" }).check();
  await page.getByRole("button", { name: "Confirm selection" }).click();
  await navigation
    .getByRole("link", { name: "Continue to Goal & Scope" })
    .click();
  await expect(page.getByRole("heading", { name: "Define your scope" })).toBeVisible();
  const checkScopeConsole = (message: ConsoleMessage) => {
    if (message.type() === "error") errors.push(message.text());
  };
  page.on("console", checkScopeConsole);
  await page.getByRole("button", { name: "Save scope" }).click();
  expect(await page.getByLabel("Project name").evaluate((field) =>
    (field as HTMLInputElement).validity.valueMissing)).toBe(true);
  await expect(navigation.getByRole("button", { name: "Continue to Schema Extraction & Analysis" })).toBeDisabled();
  await page.getByLabel("Project name").fill("Customer 360");
  if (questionsEnabled) {
    await page.getByRole("button", { name: "Save scope" }).click();
    await expect(page.getByText(/Add at least one business question and remove/)).toBeVisible();
    const input = page.getByLabel("Add custom business question");
    await input.fill("How are customers connected to accounts?");
    await input.press("Enter");
  } else {
    await expect(page.getByRole("heading", { name: /business questions/i })).toHaveCount(0);
    await expect(page.getByLabel("Add custom business question")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Add question" })).toHaveCount(0);
    await expect(page.getByLabel("Scope notes")).toBeVisible();
  }
  const savedScope = page.waitForResponse((response) =>
    response.request().method() === "PUT" && response.url().endsWith("/scope"));
  await page.getByRole("button", { name: "Save scope" }).click();
  const scopeResponse = await savedScope;
  expect(scopeResponse.ok()).toBeTruthy();
  expect((await scopeResponse.json()).data.business_questions).toEqual(
    questionsEnabled ? ["How are customers connected to accounts?"] : [],
  );
  page.off("console", checkScopeConsole);
  await navigation
    .getByRole("link", { name: "Continue to Schema Extraction & Analysis" })
    .click();
  await expect(page.getByRole("heading", { name: "Schema Extraction & Analysis" })).toBeVisible();
  await expect(sidebar.getByRole("link", { name: "Schema Analysis", exact: true })).toHaveCount(0);
  const extraction = page.getByRole("button", { name: /^Schema Extraction Inspect/ });
  const analysis = page.getByRole("button", { name: /^Schema Analysis Review/ });
  await expect(extraction).toHaveAttribute("aria-expanded", "false");
  await expect(analysis).toHaveAttribute("aria-expanded", "false");
  await expect(navigation.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/scope");
  const stages: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && /\/metadata\/(extract|analyze)$/.test(request.url())) {
      stages.push(request.url().split("/").at(-1)!);
    }
  });
  // Interrupt each request at the transport boundary without substituting any results.
  await page.route("**/metadata/extract", (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Extract Metadata & Schema Analysis" }).click();
  await expect(extraction).toContainText("Failed");
  expect(stages).toEqual(["extract"]);
  await expect(navigation.getByRole("button", { name: "Continue to Ontology Studio" })).toBeDisabled();
  await page.route("**/metadata/analyze", (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Retry Metadata Extraction" }).click();
  await expect(extraction).toContainText("Completed");
  await expect(analysis).toContainText("Failed");
  await expect(page.getByRole("heading", { name: "Source tables" })).toBeVisible();
  await expect(navigation.getByRole("button", { name: "Continue to Ontology Studio" })).toBeDisabled();
  await page.getByRole("button", { name: "Retry Schema Analysis" }).click();
  await expect(analysis).toContainText("Completed");
  await expect(page.getByLabel("Workflow progress")).toContainText("4 of 13 stages completed (31%)");
  await expect(sidebar.getByRole("link", { name: "Schema Extraction & Analysis" })
    .getByLabel("Completed")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Relationship candidates", exact: true })).toBeVisible();
  await expect(page.getByLabel("Qualified table")).toBeEnabled();
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({ path: test.info().outputPath("schema-expanded.png"), fullPage: true });
  await extraction.click();
  await analysis.click();
  await expect(extraction).toHaveAttribute("aria-expanded", "false");
  await expect(analysis).toHaveAttribute("aria-expanded", "false");
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await page.screenshot({ path: test.info().outputPath("schema-collapsed.png"), fullPage: true });
  expect(stages).toEqual(["extract", "extract", "analyze", "analyze"]);
  const workspace = new URL(page.url()).searchParams.get("workspace");
  await page.goto(`/analysis?workspace=${workspace}`);
  await expect(page).toHaveURL(/\/metadata\?/);
  await expect(analysis).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("heading", { name: "Relationship candidates", exact: true })).toBeVisible();
  await expect(page.getByText("N:1 foreign key", { exact: true }).first()).toBeVisible();
  expect(stages).toEqual(["extract", "extract", "analyze", "analyze"]);
  await navigation
    .getByRole("link", { name: "Continue to Ontology Studio" })
    .click();
  const ontologyName = page.getByRole("textbox", { name: "Ontology Name" });
  await ontologyName.fill("Customer 360 Ontology");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(page.getByRole("button", { name: "Create draft" })).toHaveCount(0);
  await expect(ontologyName).toHaveValue("Customer 360 Ontology");
  await ontologyName.fill("   ");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Enter an ontology name.")).toBeVisible();
  await ontologyName.fill("x".repeat(201));
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Use 200 characters or fewer.")).toBeVisible();
  await ontologyName.fill("Customer 360 Ontology");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByText("Ontology draft saved.")).toBeVisible();

  await expect(
    navigation.getByRole("link", { name: "Continue to Ontology Validation" }),
  ).toBeVisible();
  // Simulate a location change without reloading the workspace session.
  for (const [route, target] of [
    ["/suggestions", "/ontology"],
    ["/review", "/ontology"],
    ["/repository", "/validation"],
  ]) {
    await sidebar
      .getByRole("link", { name: "Schema Extraction & Analysis", exact: true })
      .click();
    await expect(
      navigation.getByRole("link", { name: "Continue to Ontology Studio" }),
    ).toBeVisible();
    await page.evaluate(
      `history.pushState({ ...history.state, key: ${JSON.stringify(route)}, idx: (history.state.idx ?? 0) + 1 }, "", ${JSON.stringify(route)}); dispatchEvent(new PopStateEvent("popstate"));`,
    );
    await expect(page).toHaveURL(new RegExp(target + "$"));
    await expect(
      navigation.getByRole(target === "/validation" ? "button" : "link", {
        name:
          target === "/validation"
            ? "Continue to Graph Build Manager"
            : "Continue to Ontology Validation",
      }),
    ).toBeVisible();
  }
  await expect(
    page.getByRole("button", { name: "Approve ontology" }),
  ).toHaveCount(0);
  await expect(page.getByLabel("Independent reviewer")).toHaveCount(0);
  await expect(
    navigation.getByRole("button", { name: "Continue to Graph Build Manager" }),
  ).toBeDisabled();
  await navigation.getByRole("link", { name: "Back", exact: true }).click();
  await expect(page).toHaveURL(/\/ontology$/);
  await navigation
    .getByRole("link", { name: "Continue to Ontology Validation" })
    .click();
  await page.getByRole("button", { name: "Validate ontology" }).click();
  await expect(page.getByText("Validation passed.")).toBeVisible();
  await navigation
    .getByRole("link", { name: "Continue to Graph Build Manager" })
    .click();
  await expect(page).toHaveURL(/\/build\/10$/);
  await expect(
    page.getByRole("heading", { name: "Graph Build Manager", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Breadcrumb")).toHaveText(
    "Validation-only browser workspace/Graph Build Manager",
  );
  await expect(page.getByLabel("Workflow progress")).toContainText(
    "Stage 7 · Graph Build Manager",
  );
  await expect(
    page.getByText(
      "Configure, execute, and monitor the knowledge graph construction pipeline.",
      { exact: true },
    ),
  ).toBeVisible();
  const backToValidation = navigation.getByRole("link", {
    name: "Back",
    exact: true,
  });
  await expect(backToValidation).toHaveAttribute("href", "/validation");
  await backToValidation.click();
  await expect(page).toHaveURL(/\/validation$/);
  await expect(
    page.getByText("Customer 360 Ontology", { exact: true }),
  ).toBeVisible();
  await navigation.getByRole("link", { name: "Back", exact: true }).click();
  await ontologyName.fill("  Retail Customer Ontology  ");
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(ontologyName).toHaveValue("Retail Customer Ontology");
  await expect(page.getByText("Ontology draft saved.")).toBeVisible();
  await page.reload();
  await page
    .getByRole("link", { name: /Validation-only browser workspace/ })
    .click();
  await sidebar
    .getByRole("link", { name: "Ontology Studio", exact: true })
    .click();
  await expect(ontologyName).toHaveValue("Retail Customer Ontology");
  await navigation
    .getByRole("link", { name: "Continue to Ontology Validation" })
    .click();
  await expect(
    page.getByText("Retail Customer Ontology", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Validation passed.")).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Continue to Graph Build Manager" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
