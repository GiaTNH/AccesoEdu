import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('login es accesible y no expone demo de credenciales', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
  await expect(page.getByText(/password123|admin@uni-nacional/)).toHaveCount(0)
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
