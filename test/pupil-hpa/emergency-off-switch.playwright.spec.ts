import { test as base, expect, type Browser, type Locator, type Page } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { environmentUrls } from './playwright.config';
import { signIn } from './superuser-test.helpers';
import { getPupilsCompletedCount } from './pupil-status.helpers';

const TEACHER_CREDENTIALS = {
  username: process.env.ADMIN_USERNAME ?? 'teacher2',
  password: process.env.ADMIN_PASSWORD ?? 'password',
};

const SERVICE_MANAGER_CREDENTIALS = {
  username: 'service-manager',
  password: 'password',
};

const holdingPageHeading = 'Multiplication tables check temporarily closed';

async function getEmergencyPupilUpn(index: number, baseURL: string | undefined): Promise<string> {
  const env = baseURL === environmentUrls.dev.adminBaseUrl ? 'dev'
    : baseURL === environmentUrls.test.adminBaseUrl ? 'test' : undefined;
  if (!env) throw new Error(`Unsupported emergency-switch environment: ${baseURL}`);
  const statePath = path.join(test.info().project.outputDir, `emergency-setup-state-${env}.json`);
  const state: unknown = JSON.parse(await fs.readFile(statePath, 'utf8'));
  if (typeof state !== 'object' || state === null || !('env' in state) || state.env !== env ||
      !('upns' in state) ||
      !Array.isArray(state.upns) || state.upns.length !== 3 ||
      !state.upns.every(upn => typeof upn === 'string' && /^[a-z0-9]{13}$/i.test(upn)) ||
      new Set(state.upns).size !== 3 || index < 0 || index >= state.upns.length) {
    throw new Error('Emergency pupil setup state must contain three distinct valid UPNs.');
  }
  return state.upns[index];
}

function getPupilBaseUrl(baseURL: string | undefined): string {
  if (baseURL === environmentUrls.dev.adminBaseUrl) return environmentUrls.dev.pupilBaseUrl;
  if (baseURL === environmentUrls.test.adminBaseUrl) return environmentUrls.test.pupilBaseUrl;
  throw new Error(`Unsupported emergency-switch environment: ${baseURL}`);
}

async function loginAsServiceManager(page: Page): Promise<void> {
  await signIn(page, SERVICE_MANAGER_CREDENTIALS.username, SERVICE_MANAGER_CREDENTIALS.password);
  await expect(page).toHaveURL(/\/service-manager\/home$/);
  await expect(page.getByRole('heading', { name: 'Multiplication tables check for service managers', exact: true })).toBeVisible();
}

async function openSwitch(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Emergency off switch', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Emergency off-switch', exact: true })).toBeVisible();
}

async function setSwitch(page: Page, enabled: boolean): Promise<void> {
  await page.locator(enabled ? '#switch-on' : '#switch-off').check();
  await page.getByRole('button', { name: 'Update emergency off-switch', exact: true }).click();
  await expect(page.getByText('Emergency off-switch status updated', { exact: true })).toBeVisible();
  await expect(page.locator(enabled ? '#switch-on' : '#switch-off')).toBeChecked();
}

async function signOut(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
}

async function enableSwitchAndSignOut(page: Page): Promise<void> {
  await loginAsServiceManager(page);
  await openSwitch(page);
  await expect(page.locator('#switch-off')).toBeChecked();
  await setSwitch(page, true);
  await signOut(page);
}

async function withServiceManager(browser: Browser, baseURL: string | undefined, run: (page: Page) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  try {
    const manager = await context.newPage();
    await loginAsServiceManager(manager);
    await openSwitch(manager);
    await run(manager);
  } finally {
    await context.close();
  }
}

async function loginAsTeacher(page: Page): Promise<void> {
  await signIn(page, TEACHER_CREDENTIALS.username, TEACHER_CREDENTIALS.password);
  await expect(page).toHaveURL(/\/school\/school-home$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Manage the multiplication tables check for');
}

async function generatePupilCredentials(page: Page, pupilUpn: string): Promise<{ schoolPassword: string; pupilPin: string; pupilName: string }> {
  await page.getByRole('link', { name: 'Generate and view password and PINs for the try it out and official check', exact: true }).click();
  await page.getByRole('button', { name: 'Official check', exact: true }).click();
  const generatePinsName = 'Generate password and PINs for the official check';
  await page.getByRole('link', { name: generatePinsName, exact: true })
    .or(page.getByRole('button', { name: generatePinsName, exact: true })).click();
  await page.waitForLoadState('load');
  const pupil = page.locator('#generatePins tbody tr')
    .filter({ has: page.locator(`input[name="pupilUpn"][value="${pupilUpn}"]`) })
    .getByRole('checkbox', { name: /Tick pupil/i });
  await expect(pupil, 'The dedicated emergency-check pupil must be available for official PIN generation').toHaveCount(1);
  const pupilName = (await pupil.locator('xpath=ancestor::tr').locator('label#pupilName').innerText()).trim();
  if (!pupilName) throw new Error('The selected pupil name was not present on the PIN generation page.');
  const pupilId = await pupil.inputValue();
  await pupil.check();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page).toHaveURL(/\/pupil-pin\/view-and-custom-print-live-pins$/);

  const rowText = await page.locator(`#generatePins tr.pupil-${pupilId}`).innerText();
  const schoolPassword = rowText.match(/School Password:\s*([A-Za-z0-9]+)/i)?.[1];
  const pupilPin = rowText.match(/PIN:\s*(\d+)/i)?.[1];
  if (!schoolPassword || !pupilPin) {
    throw new Error('Generated pupil credentials were not present on the PIN page.');
  }
  return { schoolPassword, pupilPin, pupilName };
}

async function signInAsPupil(page: Page, pupilBaseUrl: string, credentials: { schoolPassword: string; pupilPin: string }): Promise<void> {
  await page.goto(`${pupilBaseUrl}/sign-in`);
  await page.getByLabel('School password', { exact: true }).fill(credentials.schoolPassword);
  await page.getByLabel('PIN', { exact: true }).fill(credentials.pupilPin);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

async function startPractice(page: Page): Promise<void> {
  for (let i = 0; i < 10; i += 1) {
    const start = page.getByRole('button', { name: 'Start now', exact: true });
    const next = page.getByRole('button', { name: 'Next', exact: true });
    await expect(start.or(next).first()).toBeVisible();
    if (await start.isVisible()) {
      await start.click();
      return;
    }
    await next.click();
  }
  throw new Error('Could not start the pupil practice questions.');
}

async function waitForTimedQuestions(page: Page, destination: Locator, timeout: number): Promise<void> {
  const nextBetweenQuestions = page.locator('app-loading #goButton, app-warmup-loading #goButton');
  await expect.poll(async () => {
    if (await destination.isVisible()) return true;
    if (await nextBetweenQuestions.isVisible()) await nextBetweenQuestions.click();
    return false;
  }, { timeout, intervals: [500], message: 'Timed questions did not reach the expected screen' }).toBe(true);
}

const test = base.extend<{ restoreSwitch: void }>({
  restoreSwitch: [async ({ browser, baseURL }, use) => {
    test.skip(baseURL !== environmentUrls.dev.adminBaseUrl && baseURL !== environmentUrls.test.adminBaseUrl,
      'Emergency switch tests run only against dev and test.');
    const context = await browser.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
    try {
      const manager = await context.newPage();
      await loginAsServiceManager(manager);
      await openSwitch(manager);
      await expect(manager.locator('#switch-off'), 'The emergency switch must be off before running these tests').toBeChecked();
      await signOut(manager);
      try {
        await use();
      } finally {
        await loginAsServiceManager(manager);
        await openSwitch(manager);
        if (await manager.locator('#switch-on').isChecked()) {
          await setSwitch(manager, false);
        }
        await expect(manager.locator('#switch-off')).toBeChecked();
      }
    } finally {
      await context.close();
    }
  }, { auto: true, timeout: 90_000 }],
});

test.describe('Emergency off-switch', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('shows the emergency holding page when a teacher signs in while enabled', async ({ page }) => {
    await enableSwitchAndSignOut(page);
    await signIn(page, TEACHER_CREDENTIALS.username, TEACHER_CREDENTIALS.password);
    await expect(page.getByRole('heading', { name: holdingPageHeading, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Manage the multiplication tables check for/ })).toHaveCount(0);
    await signOut(page);
  });

  test('shows the emergency holding page when a pupil signs in with generated credentials', async ({ page, baseURL }) => {
    test.setTimeout(180_000);
    const pupilBaseUrl = getPupilBaseUrl(baseURL);
    await loginAsTeacher(page);
    const credentials = await generatePupilCredentials(page, await getEmergencyPupilUpn(0, baseURL));
    await signOut(page);

    await enableSwitchAndSignOut(page);
    await page.goto(`${pupilBaseUrl}/sign-in`);
    await page.getByLabel('School password', { exact: true }).fill(credentials.schoolPassword);
    await page.getByLabel('PIN', { exact: true }).fill(credentials.pupilPin);
    const signInRequests: string[] = [];
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/auth' && request.method() === 'POST') {
        signInRequests.push('auth');
      }
      if (request.url() === `${baseURL}/pupil-service-availability` && request.method() === 'GET') {
        signInRequests.push('availability');
      }
    });
    const authResponse = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/auth' && response.request().method() === 'POST',
      { timeout: 60_000 }
    );
    const availabilityResponse = page.waitForResponse(response =>
      response.url() === `${baseURL}/pupil-service-availability` && response.request().method() === 'GET',
      { timeout: 60_000 }
    );
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    expect((await authResponse).status()).toBe(200);
    const response = await availabilityResponse;
    expect(response.status()).toBe(200);
    expect(await response.json()).toEqual({ isEnabled: true });
    await expect(page).toHaveURL(`${baseURL}/emergency-off-switch-service-unavailable?source=pupil`, { timeout: 60_000 });
    await expect(page.getByRole('heading', { name: holdingPageHeading, exact: true })).toBeVisible();
    await page.getByRole('link', { name: 'Sign out', exact: true }).click();
    await expect(page).toHaveURL(`${pupilBaseUrl}/sign-in`);
    await expect(page.getByRole('heading', { name: 'Sign in', exact: true })).toBeVisible();
    expect(signInRequests, 'Credentials must be authenticated before availability is checked').toEqual(['auth', 'availability']);
  });

  test('shows the existing credentials error for an invalid pupil login while enabled', async ({ page, baseURL }) => {
    const pupilBaseUrl = getPupilBaseUrl(baseURL);

    await enableSwitchAndSignOut(page);
    await page.goto(`${pupilBaseUrl}/sign-in`);
    await page.getByLabel('School password', { exact: true }).fill('invalid-school-password');
    await page.getByLabel('PIN', { exact: true }).fill('0000');
    let availabilityRequested = false;
    page.on('request', request => {
      if (request.url() === `${baseURL}/pupil-service-availability` && request.method() === 'GET') {
        availabilityRequested = true;
      }
    });
    const authResponse = page.waitForResponse(response =>
      new URL(response.url()).pathname === '/auth' && response.request().method() === 'POST'
    );

    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    expect((await authResponse).status()).toBe(401);
    await expect(page).toHaveURL(`${pupilBaseUrl}/sign-in`);
    await expect(page.getByRole('heading', { name: 'Details entered do not match our records', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: holdingPageHeading, exact: true })).toHaveCount(0);
    expect(availabilityRequested, 'Invalid credentials must retain the existing error without checking availability').toBe(false);
  });

  test('blocks an already signed-in teacher and restores teacher and pupil access when switched off', async ({ page, browser, baseURL }) => {
    test.setTimeout(180_000);
    await loginAsTeacher(page);
    const credentials = await generatePupilCredentials(page, await getEmergencyPupilUpn(1, baseURL));
    await page.goto('/school/school-home');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Manage the multiplication tables check for');

    await withServiceManager(browser, baseURL, async manager => {
      await setSwitch(manager, true);
      await page.reload();
      await expect(page.getByRole('heading', { name: holdingPageHeading, exact: true })).toBeVisible();
      await expect(page.getByRole('heading', { name: /Manage the multiplication tables check for/ })).toHaveCount(0);

      await setSwitch(manager, false);
      await page.reload();
      await expect(page).toHaveURL(/\/school\/school-home$/);
      await expect(page.getByRole('heading', { level: 1 })).toContainText('Manage the multiplication tables check for');
    });

    await signInAsPupil(page, getPupilBaseUrl(baseURL), credentials);
    await expect(page).toHaveURL(/\/sign-in-success$/, { timeout: 60_000 });
    await expect(page.getByRole('heading', { name: holdingPageHeading, exact: true })).toHaveCount(0);
  });

  test('allows a pupil already taking an official check to finish and submit while enabled', async ({ page, browser, baseURL }) => {
    test.setTimeout(12 * 60_000);
    const pupilUpn = await getEmergencyPupilUpn(2, baseURL);
    await loginAsTeacher(page);
    await page.getByRole('link', { name: 'See how many of your pupils have completed the official check', exact: true }).click();
    const completedBefore = await getPupilsCompletedCount(page);
    await page.goBack();
    const credentials = await generatePupilCredentials(page, pupilUpn);
    await signOut(page);
    await signInAsPupil(page, getPupilBaseUrl(baseURL), credentials);
    await expect(page).toHaveURL(/\/sign-in-success$/, { timeout: 60_000 });

    const checkSettings = await page.evaluate(() => {
      const config = localStorage.getItem('config');
      if (!config) throw new Error('Authenticated pupil check configuration is missing.');
      const { practice, questionReader, nextBetweenQuestions } = JSON.parse(config);
      return { practice, questionReader, nextBetweenQuestions };
    });
    expect(checkSettings.practice, 'The dedicated pupil must have an official check').toBe(false);
    expect(checkSettings.questionReader, 'Use a dedicated pupil without question-reader access arrangements').toBeFalsy();
    expect(checkSettings.nextBetweenQuestions, 'Use a dedicated pupil without next-between-questions access arrangements').toBeFalsy();

    const submissionUrl = await page.evaluate(() => {
      const tokens = localStorage.getItem('tokens');
      if (!tokens) throw new Error('Authenticated pupil check submission token is missing.');
      const url: unknown = JSON.parse(tokens)?.checkSubmission?.url;
      if (typeof url !== 'string' || !url) throw new Error('Authenticated pupil submission URL is missing.');
      return url;
    });
    const submissionResponses: number[] = [];
    page.on('response', response => {
      if (response.url() === submissionUrl && response.request().method() === 'POST') {
        submissionResponses.push(response.status());
      }
    });

    await withServiceManager(browser, baseURL, async manager => {
      await startPractice(page);
      await waitForTimedQuestions(page, page.getByRole('heading', { name: 'Practice completed', exact: true }), 90_000);
      await page.getByRole('button', { name: 'Next', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Multiplication tables check questions', exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Start now', exact: true }).click();
      await expect(page.locator('app-question, app-spoken-question')).toBeVisible({ timeout: 30_000 });

      await setSwitch(manager, true);
      await signOut(manager);
      await expect(page).toHaveURL(/\/check$/);
      await expect(page.getByRole('heading', { name: 'Thank you', exact: true })).toHaveCount(0);
      await page.bringToFront();

      const question = page.locator('app-question .question').first();
      await expect(question).toBeVisible({ timeout: 30_000 });
      const questionText = await question.innerText();
      const factors = questionText.match(/(\d+)\s*[x×]\s*(\d+)\s*=/);
      if (!factors) throw new Error(`Could not read the official question: ${questionText}`);
      for (const digit of String(Number(factors[1]) * Number(factors[2]))) {
        await page.getByRole('button', { name: digit, exact: true }).click();
      }
      await page.getByRole('button', { name: 'Enter', exact: true }).click();

      await waitForTimedQuestions(page, page.getByRole('heading', { name: 'Thank you', exact: true }), 6 * 60_000);
      await expect(page).toHaveURL(/\/check-complete$/);
      await expect(page.getByRole('heading', { name: 'Thank you', exact: true })).toBeVisible();
      expect(submissionResponses.some(status => status >= 200 && status < 300),
        'The official check must be accepted by the submission endpoint while the switch is enabled').toBe(true);
      await loginAsServiceManager(manager);
      await openSwitch(manager);
      await expect(manager.locator('#switch-on')).toBeChecked();
      await setSwitch(manager, false);
      await signOut(manager);
    });

    await page.getByRole('link', { name: 'Sign out', exact: true }).click();
    await loginAsTeacher(page);
    await page.getByRole('link', { name: 'See how many of your pupils have completed the official check', exact: true }).click();
    await expect.poll(async () => {
      await page.reload();
      return getPupilsCompletedCount(page);
    }, {
      timeout: 180_000,
      intervals: [2_000, 5_000, 10_000],
      message: `Expected pupils completed count to increase from ${completedBefore} to ${completedBefore + 1}`
    }).toBe(completedBefore + 1);
    const completedPupil = page.locator('#green-card-details tbody tr')
      .filter({ has: page.getByText(credentials.pupilName, { exact: true }) });
    await expect(completedPupil, 'The selected pupil must appear in completed checks').toHaveCount(1);
    await expect(completedPupil.locator('td').last()).toHaveText('Complete');
  });

  const nonManagerRoles = [
    { role: 'teacher', username: TEACHER_CREDENTIALS.username, password: TEACHER_CREDENTIALS.password },
    { role: 'superuser', username: process.env.SUPERUSER_USERNAME ?? 'superuser', password: process.env.SUPERUSER_PASSWORD ?? 'password' },
    { role: 'test developer', username: process.env.TEST_DEVELOPER_USERNAME ?? 'test-developer', password: process.env.TEST_DEVELOPER_PASSWORD ?? 'password' },
    { role: 'helpdesk', username: process.env.HELPDESK_USERNAME ?? 'helpdesk', password: process.env.HELPDESK_PASSWORD ?? 'password' },
    { role: 'STA admin', username: process.env.STA_ADMIN_USERNAME ?? 'sta-admin', password: process.env.STA_ADMIN_PASSWORD ?? 'password' },
    { role: 'technical support', username: process.env.TECH_SUPPORT_USERNAME ?? 'tech-support', password: process.env.TECH_SUPPORT_PASSWORD ?? 'password' }
  ];

  for (const { role, username, password } of nonManagerRoles) {
    test(`denies ${role} access to the emergency switch page`, async ({ page }) => {
      await signIn(page, username, password);
      await expect(page).not.toHaveURL(/\/sign-in(?:-failure)?$/);
      await expect(page.getByRole('link', { name: 'Emergency off switch', exact: true })).toHaveCount(0);
      await page.goto('/service-manager/emergency-off-switch');
      await expect(page).toHaveURL(/\/unauthorised$/);
      await expect(page.getByRole('heading', { name: 'Access unauthorised', exact: true })).toBeVisible();
      await expect(page.locator('#switch-on')).toHaveCount(0);
      await expect(page.locator('#switch-off')).toHaveCount(0);
    });
  }
});
