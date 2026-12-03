import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test('login es accesible y no expone demo de credenciales', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
  await expect(page.getByText(/password123|admin@uni-nacional/)).toHaveCount(0)
  await expect(page.getByRole('link', { name: '¿Olvidaste tu contraseña?' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Registrar mi institución' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})

test('la ruta de contraseña permite solicitar un enlace nuevo y es accesible', async ({ page }) => {
  await page.goto('/establecer-contrasena')
  await expect(page.getByRole('heading', { name: 'Crea tu contraseña' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Correo electrónico' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Solicitar otro enlace' })).toBeVisible()
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations).toEqual([])
})
