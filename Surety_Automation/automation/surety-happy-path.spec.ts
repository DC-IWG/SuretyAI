import { expect, test } from '@playwright/test';

const stagingUrl = process.env.SURETY_STAGING_URL;
const stagingEmail = process.env.SURETY_STAGING_EMAIL;
const stagingPassword = process.env.SURETY_STAGING_PASSWORD;

test('Super Admin can review ingested financials and cancel an unapproved export', async ({ page }) => {
  // This test deliberately uses the existing QA Regression record and makes no
  // persistent changes. Overrides and contractor approval are one-time actions.
  expect(stagingUrl, 'SURETY_STAGING_URL must be configured').toBeTruthy();
  expect(stagingEmail, 'SURETY_STAGING_EMAIL must be configured').toBeTruthy();
  expect(stagingPassword, 'SURETY_STAGING_PASSWORD must be configured').toBeTruthy();

  await page.goto(stagingUrl!);

  await page.locator(
    'input[type="email"], input[name="email"], input[autocomplete="username"]',
  ).first().fill(stagingEmail!);
  await page.locator('input[type="password"]').fill(stagingPassword!);
  await page.getByRole('button', { name: /^(sign in|log in|login)$/i }).click();

  // QA Regression is the unapproved staging fixture recorded in the QA notes.
  await page.getByText('CON-26-00266', { exact: true }).click();
  await expect(page.getByText('CON-26-00266', { exact: true })).toBeVisible();

  await page.getByRole('link', { name: /financials/i }).click();

  // These values and the three successful FS ingestion rows were verified on
  // staging. CQ ingestion is intentionally excluded because it was still
  // In Progress at the time the fixture was documented.
  await expect(page.getByText('Success', { exact: true })).toHaveCount(3);
  await expect(page.getByText(/50,217,992/)).toBeVisible();
  await expect(page.getByText(/1,263,821/)).toBeVisible();
  await expect(page.getByText(/10,868,294/)).toBeVisible();

  await page.getByRole('button', { name: /export/i }).click();
  await expect(page.getByText('Unapproved Data Warning', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^cancel$/i }).click();
  await expect(page.getByText('Unapproved Data Warning', { exact: true })).toBeHidden();
});
