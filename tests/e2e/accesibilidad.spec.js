import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('login mantiene el estado de accesibilidad y pasa axe', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();

  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});

test('login rechaza envío incompleto sin navegación falsa', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.locator('input:invalid')).toHaveCount(2);
});
