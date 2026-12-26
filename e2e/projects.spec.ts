import { expect, test } from "./fixtures";
import { registerWithOrganization, uniqueName } from "./helpers";

test("projects lifecycle: create, milestones & updates, rename, archive, delete @projects", async ({
  page,
}) => {
  const projectName = uniqueName("Apollo Launch");
  const renamedName = `${projectName} v2`;

  await registerWithOrganization(page, {
    label: "proj",
    orgName: uniqueName("Proj org"),
  });

  await page.goto("/projects");

  // Create a private project from the modal.
  await page.getByRole("button", { name: "New project" }).click();
  await page.getByLabel("Name").fill(projectName);
  await expect(page.getByText("Available")).toBeVisible();
  await page.getByRole("combobox", { name: "Visibility" }).click();
  await page.getByRole("option", { name: "Private" }).click();
  await page.getByRole("button", { name: /Create project/ }).click();

  await expect(page.getByRole("link", { name: projectName })).toBeVisible();

  // Toggle star and list/grid layout.
  await page
    .getByRole("button", { name: `Add ${projectName} to favorites` })
    .click();
  await expect(page.getByRole("region", { name: "Favorites" })).toBeVisible();

  await page.getByRole("radio", { name: "List" }).click();
  await expect(page.getByRole("link", { name: projectName })).toBeVisible();
  await page.getByRole("radio", { name: "Grid" }).click();

  // Open project detail, post a status update and add a milestone.
  await page.getByRole("link", { name: projectName }).click();
  await expect(page.getByRole("heading", { name: projectName })).toBeVisible();

  await page.getByRole("button", { name: "Post update" }).click();
  await page.getByRole("combobox", { name: "Project health" }).click();
  await page.getByRole("option", { name: "At risk" }).click();
  await page
    .getByLabel("Status update note")
    .fill("Waiting on final API signoff.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(page.getByText("Waiting on final API signoff.")).toBeVisible();

  await page.getByRole("button", { name: "Add milestone" }).click();
  await page.getByLabel("Milestone title").fill("Beta launch");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByText("Beta launch")).toBeVisible();

  await page
    .getByRole("button", { name: /Toggle milestone Beta launch/ })
    .click();

  await page.reload();
  await expect(page.getByText("Waiting on final API signoff.")).toBeVisible();
  await expect(page.getByText("Beta launch")).toBeVisible();

  // Rename in Project settings -> General.
  await page.locator("#main").getByRole("link", { name: "Settings" }).click();
  await expect(
    page.getByRole("heading", { name: "Project settings" }),
  ).toBeVisible();

  await page.getByLabel("Name").fill(renamedName);
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Project settings saved.")).toBeVisible();

  // Archive, restore, then permanently delete in Danger zone.
  await page.getByRole("link", { name: "Danger zone" }).click();
  await page.getByRole("button", { name: "Archive project" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Archive project" })
    .click();
  await expect(
    page.getByRole("button", { name: "Restore project" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Restore project" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Restore project" })
    .click();
  await expect(
    page.getByRole("button", { name: "Archive project" }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Delete project" }).click();
  await page
    .getByRole("alertdialog")
    .getByLabel(`Type ${renamedName} to confirm`)
    .fill(renamedName);
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Delete project" })
    .click();

  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole("link", { name: renamedName })).toHaveCount(0);
});
