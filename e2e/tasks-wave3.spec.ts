import { expect, test } from "./fixtures";
import { registerWithOrganization, trpcMutation, uniqueName } from "./helpers";

async function createProject(
  page: Parameters<typeof trpcMutation>[0],
  name: string,
) {
  const slug =
    name.toLowerCase().replace(/[^a-z0-9]+/g, "-") +
    "-" +
    Math.random().toString(36).slice(2, 6);
  return trpcMutation<{ id: string }>(page, "project.createProject", {
    name,
    slug,
    description: "",
  });
}

test("board drag-and-drop moves a task between columns @tasks", async ({
  page,
}) => {
  await registerWithOrganization(page, {
    label: "boarddnd",
    orgName: uniqueName("BoardDnD"),
  });
  const project = await createProject(page, "Board project");
  const task = await trpcMutation<{ key: string }>(page, "task.createTask", {
    projectId: project.id,
    name: "Drag me across board",
    status: "todo",
  });

  await page.goto("/tasks");
  await page.getByRole("radio", { name: "Board" }).click();

  const todoCol = page.getByRole("region", { name: "To do" });
  const inProgressCol = page.getByRole("region", { name: "In progress" });
  const card = todoCol.getByRole("link", { name: new RegExp(task.key) });

  await expect(card).toBeVisible();
  await card.dragTo(inProgressCol);

  await expect(
    inProgressCol.getByRole("link", { name: new RegExp(task.key) }),
  ).toBeVisible();
});

test("bulk actions update status and delete selected tasks @tasks", async ({
  page,
}) => {
  await registerWithOrganization(page, {
    label: "bulk",
    orgName: uniqueName("BulkOrg"),
  });
  const project = await createProject(page, "Bulk project");
  const t1 = await trpcMutation<{ key: string }>(page, "task.createTask", {
    projectId: project.id,
    name: "Bulk one",
    status: "todo",
  });
  const t2 = await trpcMutation<{ key: string }>(page, "task.createTask", {
    projectId: project.id,
    name: "Bulk two",
    status: "todo",
  });

  await page.goto("/tasks");
  await page.getByRole("checkbox", { name: `Select ${t1.key}` }).click();
  await page.getByRole("checkbox", { name: `Select ${t2.key}` }).click();

  await page
    .getByRole("toolbar", { name: "Bulk actions" })
    .getByRole("button", { name: "Status" })
    .click();
  await page.getByRole("menuitem", { name: "In progress" }).click();

  await expect(
    page.getByRole("row", { name: /Bulk one/ }).getByText("In progress"),
  ).toBeVisible();
  await expect(
    page.getByRole("row", { name: /Bulk two/ }).getByText("In progress"),
  ).toBeVisible();

  await page
    .getByRole("toolbar", { name: "Bulk actions" })
    .getByRole("button", { name: "Delete" })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();

  await expect(page.getByRole("link", { name: "Bulk one" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Bulk two" })).toHaveCount(0);
});

test("task detail supports comment edit/delete and subtasks @tasks", async ({
  page,
}) => {
  await registerWithOrganization(page, {
    label: "detail",
    orgName: uniqueName("DetailOrg"),
  });
  const project = await createProject(page, "Detail project");
  const task = await trpcMutation<{ key: string }>(page, "task.createTask", {
    projectId: project.id,
    name: "Detail task",
  });

  await page.goto(`/tasks/${task.key}`);
  await expect(page).toHaveTitle(new RegExp(`${task.key} · Detail task`));

  // Add a subtask and toggle it
  await page.getByLabel("New subtask").fill("First step");
  await page
    .getByRole("region", { name: "Subtasks" })
    .getByRole("button", { name: "Add" })
    .click();
  await expect(page.getByText("First step")).toBeVisible();

  // Add, edit, and delete a comment
  await page.getByRole("button", { name: "Write a comment." }).click();
  await page.locator(".ProseMirror").last().fill("Initial note");
  await page.getByRole("button", { name: /Comment/ }).click();
  await expect(page.getByText("Initial note")).toBeVisible();

  const commentsPanel = page.getByRole("tabpanel", { name: "Comments" });
  await commentsPanel.getByRole("button", { name: /Edit comment by/ }).click();
  await commentsPanel.locator(".ProseMirror").first().fill("Updated note");
  await commentsPanel
    .getByRole("button", { name: "Save", exact: true })
    .click();
  await expect(commentsPanel.getByText("Updated note")).toBeVisible();

  await commentsPanel
    .getByRole("button", { name: /Delete comment by/ })
    .click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(commentsPanel.getByText("Updated note")).toHaveCount(0);
});

test("project automation fires when a matching task is created @tasks", async ({
  page,
}) => {
  await registerWithOrganization(page, {
    label: "autofire",
    orgName: uniqueName("AutoFire"),
  });
  const project = await createProject(page, "Auto project");

  await page.goto("/settings/organization/automations");
  await page.getByRole("button", { name: "New automation" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Rule name").fill("Auto high priority");
  await dialog.getByLabel("When").selectOption("task.created");
  await dialog.getByLabel("Then").selectOption("set_priority");
  await dialog.getByLabel("Priority to set").selectOption("high");
  await dialog.getByLabel("Project this rule runs on").selectOption(project.id);
  await dialog.getByRole("button", { name: "Create rule" }).click();
  await expect(dialog).toBeHidden();

  const created = await trpcMutation<{ key: string }>(page, "task.createTask", {
    projectId: project.id,
    name: "Should become high priority",
    priority: "low",
  });

  await page.goto(`/tasks/${created.key}`);
  await expect(page.getByRole("combobox", { name: "Priority" })).toContainText(
    "High",
  );
});

test("tasks data table supports faceted filtering, search, and column sorting @tasks", async ({
  page,
}) => {
  await registerWithOrganization(page, {
    label: "tablecn",
    orgName: uniqueName("TableCN"),
  });
  const project = await createProject(page, "Table project");
  await trpcMutation<{ key: string }>(page, "task.createTask", {
    projectId: project.id,
    name: "Alpha urgent task",
    status: "todo",
    priority: "high",
  });
  await trpcMutation<{ key: string }>(page, "task.createTask", {
    projectId: project.id,
    name: "Zulu backlog task",
    status: "backlog",
    priority: "low",
  });

  await page.goto("/tasks");
  await expect(page.getByRole("table", { name: "Tasks table" })).toBeVisible();

  // Faceted Status filter
  await page
    .getByRole("button", { name: "Status", exact: true })
    .first()
    .click();
  await page.getByRole("option", { name: /Backlog/ }).click();
  await page.keyboard.press("Escape");

  await expect(
    page.getByRole("link", { name: "Zulu backlog task" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Alpha urgent task" }),
  ).toHaveCount(0);

  // Reset filters
  await page.getByRole("button", { name: "Reset" }).click();
  await expect(
    page.getByRole("link", { name: "Alpha urgent task" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Zulu backlog task" }),
  ).toBeVisible();

  // Search filter
  await page.getByLabel("Filter tasks").fill("Alpha");
  await expect(
    page.getByRole("link", { name: "Alpha urgent task" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Zulu backlog task" }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Reset" }).click();

  // Column sorting
  await page.getByRole("button", { name: "Title" }).click();
  const rows = page.locator("tbody tr");
  await expect(rows.first()).toContainText("Alpha urgent task");
});
