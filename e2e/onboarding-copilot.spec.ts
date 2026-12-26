import { expect, test } from "./fixtures";
import {
  createProjectViaUi,
  registerWithOrganization,
  uniqueName,
} from "./helpers";

test.describe("Onboarding and Stepper Walkthrough @dashboard", () => {
  test("starter checklist and interactive tour stepper work seamlessly @dashboard", async ({
    page,
  }) => {
    const orgName = uniqueName("Acme Onboarding");
    await registerWithOrganization(page, {
      label: "onboard-user",
      orgName,
    });

    // 1. The starter checklist follows what the workspace really has.
    await page.goto("/dashboard");
    const checklistCard = page.getByRole("region", {
      name: "Getting started",
    });
    await expect(checklistCard).toBeVisible();
    await expect(checklistCard.getByText("0 of 5 done")).toBeVisible();

    // Steps can't be ticked by hand; making a project completes that step.
    await expect(
      checklistCard.getByRole("button", { name: /Mark .* as complete/i }),
    ).toHaveCount(0);
    await createProjectViaUi(page, uniqueName("Onboarding project"));
    await page.goto("/dashboard");
    await expect(checklistCard.getByText("1 of 5 done")).toBeVisible();
    await expect(
      checklistCard.getByRole("link", { name: "Go to Projects" }),
    ).toHaveCount(0);

    // 2. Interactive Stepper Walkthrough from TopBar
    const tourBtn = page.getByRole("button", { name: "Take a tour" });
    await expect(tourBtn).toBeVisible();
    await tourBtn.click();

    const tourDialog = page.getByRole("dialog");
    await expect(tourDialog).toBeVisible();
    await expect(
      tourDialog.getByRole("button", { name: "Go to tour step 1" }),
    ).toHaveAttribute("aria-current", "step");

    // Click Next
    const nextBtn = tourDialog.getByRole("button", { name: "Next" });
    await expect(nextBtn).toBeVisible();
    await nextBtn.click();

    await expect(
      tourDialog.getByRole("button", { name: "Go to tour step 2" }),
    ).toHaveAttribute("aria-current", "step");

    // Click Previous
    const prevBtn = tourDialog.getByRole("button", { name: "Back" });
    await expect(prevBtn).toBeVisible();
    await prevBtn.click();

    await expect(
      tourDialog.getByRole("button", { name: "Go to tour step 1" }),
    ).toHaveAttribute("aria-current", "step");

    // Close tour via Escape
    await page.keyboard.press("Escape");
    await expect(tourDialog).not.toBeVisible();
  });
});
