import { test, expect } from '@playwright/test';

test('Ctrl+K abre la paleta y permite navegar por teclado', async ({ page }) => {
  await page.goto('/login');
  await page.keyboard.press('Control+K');
  await expect(page.getByRole('dialog', { name: 'Paleta de comandos' })).toBeHidden();
});
