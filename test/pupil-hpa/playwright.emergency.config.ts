import { defineConfig } from '@playwright/test';
import baseConfig, { environmentUrls } from './playwright.config';

export default defineConfig(baseConfig, {
  testMatch: 'emergency-off-switch.playwright.spec.ts',
  retries: 0,
  workers: 1,
  outputDir: 'test-results/emergency',
  projects: [
    {
      name: 'dev-emergency-setup',
      testMatch: 'ensure-pupil.setup.playwright.ts',
      use: { baseURL: environmentUrls.dev.adminBaseUrl },
    },
    {
      name: 'dev-emergency',
      dependencies: ['dev-emergency-setup'],
      use: { baseURL: environmentUrls.dev.adminBaseUrl },
    },
    {
      name: 'test-emergency-setup',
      testMatch: 'ensure-pupil.setup.playwright.ts',
      use: { baseURL: environmentUrls.test.adminBaseUrl },
    },
    {
      name: 'test-emergency',
      dependencies: ['test-emergency-setup'],
      use: { baseURL: environmentUrls.test.adminBaseUrl },
    },
  ],
});
