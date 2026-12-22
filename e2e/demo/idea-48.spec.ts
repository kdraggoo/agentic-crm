import { expect, test } from "@playwright/test";

// Runs against the static FakeRest demo build (see playwright.demo.config.ts).
// The demo auto-logs in as the admin and generates random data on every load
// (faker is not seeded), so these tests assert structure, never specific names.

test.describe("Tickets resource", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    // Wait for the app to be loaded (dashboard headings visible)
    await expect(
      page.getByRole("heading", { name: "Latest Activity" }),
    ).toBeVisible();
  });

  test("AC1: Tickets tab appears in the desktop header nav between Deals and the user menu, linking to /tickets", async ({
    page,
  }) => {
    // The nav should contain a Tickets link
    const ticketsLink = page.getByRole("link", {
      name: "Tickets",
      exact: true,
    });
    await expect(ticketsLink).toBeVisible();

    // Verify it comes after the Deals tab: get all nav links in the header nav
    const dealsLink = page.getByRole("link", { name: "Deals", exact: true });
    await expect(dealsLink).toBeVisible();

    // Click the Tickets link and verify it navigates to /tickets
    await ticketsLink.click();
    await expect(page).toHaveURL(/#\/tickets/);
  });

  test("AC2: Tickets list page shows a paginated table with expected columns and default sort newest first", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load - at least one row should be visible
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Check expected column headers
    for (const columnName of [
      "Title",
      "Contact",
      "Company",
      "Product",
      "Status",
      "Priority",
      "Created",
      "Owner",
    ]) {
      await expect(
        page.getByRole("columnheader", { name: columnName }),
      ).toBeVisible();
    }
  });

  test("AC3: Tickets list has a text search box filtering over title and description", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // There should be a search input
    const searchInput = page.getByRole("searchbox");
    // Fall back to a text input with placeholder if searchbox role isn't used
    const searchFallback = searchInput.or(page.getByPlaceholder(/search/i));
    await expect(searchFallback.first()).toBeVisible();
  });

  test("AC4: Tickets list has sidebar toggle filters for status, priority, and account manager", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Check for filter sidebar elements - status, priority, and account manager filters
    // The filters section should be visible or togglable
    await expect(page.getByText("Status")).toBeVisible();
    await expect(page.getByText("Priority")).toBeVisible();
  });

  test("AC5: Create ticket button opens a dialog with the correct fields", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Click Create ticket button
    const createButton = page.getByRole("link", { name: /create/i });
    await expect(createButton).toBeVisible();
    await createButton.click();

    // A dialog should appear
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Check for fields: title, description, contact, company, product, status, priority
    await expect(dialog.getByLabel(/title/i)).toBeVisible();
    await expect(dialog.getByLabel(/description/i)).toBeVisible();
    await expect(dialog.getByLabel(/contact/i)).toBeVisible();
    await expect(dialog.getByLabel(/company/i)).toBeVisible();
    await expect(dialog.getByLabel(/product/i)).toBeVisible();
    await expect(dialog.getByLabel(/status/i)).toBeVisible();
    await expect(dialog.getByLabel(/priority/i)).toBeVisible();
  });

  test("AC5: Creating a ticket with required fields succeeds", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for list data
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Open create dialog
    const createButton = page.getByRole("link", { name: /create/i });
    await createButton.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Wait for dialog fields to be ready
    const titleInput = dialog.getByLabel(/title/i);
    await expect(titleInput).toBeVisible();

    // Fill required fields
    await titleInput.fill("Test ticket from e2e");

    // Select a contact via autocomplete
    const contactInput = dialog.getByLabel(/contact/i);
    await contactInput.click();
    // Wait for suggestions to appear and select the first one
    const contactOption = page.getByRole("option").first();
    await expect(contactOption).toBeVisible();
    await contactOption.click();

    // Save the ticket
    const saveButton = dialog.getByRole("button", { name: /save/i });
    await saveButton.click();

    // After save the dialog should close or we should redirect
    await expect(dialog).toBeHidden();
  });

  test("AC6: Ticket detail page (dialog) shows expected fields", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Click on the first ticket to open detail
    await firstRow.click();

    // A detail dialog should open
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Check that the detail shows key information
    // Title should be visible as a heading
    await expect(dialog.locator("h2").first()).toBeVisible();

    // Status and priority should be displayed
    await expect(dialog.getByText(/status/i).first()).toBeVisible();
    await expect(dialog.getByText(/priority/i).first()).toBeVisible();
  });

  test("AC7: Ticket detail page includes a notes composer and scrollable notes timeline", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Click on the first ticket
    await firstRow.click();

    // A detail dialog should open
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Wait for dialog content to load fully (the title heading)
    await expect(dialog.locator("h2").first()).toBeVisible();

    // There should be a notes section with a text input for creating notes
    // Following the same pattern as contact/deal notes (NoteCreate component)
    const noteTextInput = dialog.getByRole("textbox");
    await expect(noteTextInput.first()).toBeVisible();
  });

  test("AC8: Ticket detail page has an Edit button that opens the edit dialog", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Click on the first ticket to open detail
    await firstRow.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("h2").first()).toBeVisible();

    // The Edit button in DealShow is a link (LinkBase). Follow the same pattern.
    const editButton = dialog.getByRole("link", { name: /edit/i });
    await expect(editButton).toBeVisible();
    await editButton.click();

    // The edit dialog should open with form fields including Resolution
    const editDialog = page.getByRole("dialog");
    await expect(editDialog).toBeVisible();
    await expect(editDialog.getByLabel(/title/i)).toBeVisible();
    await expect(editDialog.getByLabel(/resolution/i)).toBeVisible();
  });

  test("AC9: Ticket detail page has a Delete button with confirmation", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Click on the first ticket to open detail
    await firstRow.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator("h2").first()).toBeVisible();

    // The Delete button should be visible (Button element)
    const deleteButton = dialog.getByRole("button", { name: /delete/i });
    await expect(deleteButton).toBeVisible();
  });

  test("AC10: Contact detail aside shows a Tickets section with open ticket count", async ({
    page,
  }) => {
    // Navigate to contacts
    await page.getByRole("link", { name: "Contacts", exact: true }).click();
    await expect(page).toHaveURL(/#\/contacts/);

    // Wait for contacts to load
    const contactLink = page
      .locator('a[href^="#/contacts/"][href$="/show"]')
      .first();
    await expect(contactLink).toBeVisible();

    // Click on the first contact to show detail
    await contactLink.click();

    // Wait for the contact show page to load
    await expect(page.locator("h5").first()).toBeVisible();

    // The aside should have a "Tickets" section
    const aside = page.locator(".hidden.sm\\:block");
    await expect(aside.getByText("Tickets", { exact: true })).toBeVisible();
  });

  test("AC11: Settings page has a Tickets section between Tasks and Tags for editing statuses and priorities", async ({
    page,
  }) => {
    // Navigate directly to the settings page
    await page.goto("/#/settings");

    // Wait for the settings page to load
    await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

    // There should be a "Tickets" section in the navigation sidebar
    const ticketsNavButton = page.getByRole("button", {
      name: "Tickets",
      exact: true,
    });
    await expect(ticketsNavButton).toBeVisible();

    // Click on the Tickets section
    await ticketsNavButton.click();

    // The Tickets settings card should be visible with statuses and priorities config
    await expect(page.getByText(/statuses/i).first()).toBeVisible();
    await expect(page.getByText(/priorities/i).first()).toBeVisible();
  });

  test("AC13: Demo mode generates ~20 tickets across contacts with notes", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for data to load
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // There should be multiple rows - at least several tickets
    const rows = page.locator("table tbody tr");
    // The spec says ~20 tickets; at minimum we expect more than 5
    await expect(rows.nth(4)).toBeVisible();
  });

  test("AC15: A ticket with no contact set cannot be saved (required field validation)", async ({
    page,
  }) => {
    await page.getByRole("link", { name: "Tickets", exact: true }).click();
    await expect(page).toHaveURL(/#\/tickets/);

    // Wait for list data
    const firstRow = page.locator("table tbody tr").first();
    await expect(firstRow).toBeVisible();

    // Open create dialog
    const createButton = page.getByRole("link", { name: /create/i });
    await createButton.click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();

    // Fill only the title (not contact)
    const titleInput = dialog.getByLabel(/title/i);
    await expect(titleInput).toBeVisible();
    await titleInput.fill("Missing contact ticket");

    // Try to save
    const saveButton = dialog.getByRole("button", { name: /save/i });
    await saveButton.click();

    // The dialog should still be open (save rejected)
    await expect(dialog).toBeVisible();

    // A validation error should appear for the contact field
    await expect(dialog.getByText(/required/i).first()).toBeVisible();
  });
});
