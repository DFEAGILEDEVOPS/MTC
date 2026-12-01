import { type Page } from '@playwright/test';

export async function getPupilsCompletedCount(page: Page): Promise<number> {
  const parseCount = (text: string): number | null => {
    const normalized = text.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
    const completionMatch = normalized.match(/Pupils completed\s+([\d,]+)\s+of\s+[\d,]+\s+pupils/i);
    if (!completionMatch) {
      return null;
    }
    return Number(completionMatch[1].replace(/,/g, ''));
  };

  const completionLabel = page.getByText(/Pupils completed/i).first();
  await completionLabel.waitFor({ state: 'visible', timeout: 10000 });

  const candidateTexts: string[] = [];
  const labelText = await completionLabel.innerText().catch(() => '');
  if (labelText) candidateTexts.push(labelText);

  const containerText = await completionLabel
    .locator('xpath=ancestor::*[self::section or self::div or self::li][1]')
    .innerText()
    .catch(() => '');
  if (containerText) candidateTexts.push(containerText);
  candidateTexts.push(await page.locator('body').innerText());

  for (const candidate of candidateTexts) {
    const parsed = parseCount(candidate);
    if (parsed !== null) return parsed;
  }

  const debugSnippet = candidateTexts
    .map((text, index) => `[candidate ${index + 1}] ${text.replace(/\s+/g, ' ').trim().slice(0, 300)}`)
    .join(' | ');
  throw new Error(`Unable to parse pupils completed count. Debug text: ${debugSnippet}`);
}
