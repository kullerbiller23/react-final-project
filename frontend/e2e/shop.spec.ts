import { expect, test } from '@playwright/test'
import { loginAs } from './helpers.ts'

test('гость собирает корзину, входит и оформляет заказ', async ({ page }) => {
  await page.goto('/?category=books&in_stock=true')
  const card = page.locator('.card').first()
  const name = await card.locator('h2').innerText()
  await card.getByRole('button', { name: 'В корзину' }).click()
  await expect(page.getByRole('link', { name: /Корзина: 1 шт\./ })).toBeVisible()

  await page.getByRole('link', { name: /Корзина/ }).click()
  await page.getByRole('link', { name: 'Оформить заказ' }).click()
  await expect(page).toHaveURL(/\/login\?next=%2Fcheckout/)

  await page.getByLabel('Имя пользователя').fill('buyer')
  await page.getByLabel('Пароль').fill('buyer12345')
  await page.getByRole('button', { name: 'Войти' }).click()
  await expect(page).toHaveURL('/checkout')

  await page.getByLabel('Получатель').fill('Анна Смирнова')
  await page.getByLabel('Телефон').fill('+7 913 123-45-67')
  await page.getByRole('button', { name: 'Подтвердить заказ' }).click()

  await expect(page.getByText('Заказ оформлен. Спасибо!')).toBeVisible()
  await expect(page.getByRole('cell', { name })).toBeVisible()
})

test('менеджер подтверждает новый заказ', async ({ page }) => {
  await loginAs(page, 'manager', 'manager12345', '/manager/orders?status=new')
  const row = page.locator('.table tr').first()
  const number = await row.locator('td').first().innerText()
  const button = row.getByRole('button', { name: 'Подтвердить' })
  await button.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.getByLabel('Комментарий')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(button).toBeFocused()
  await button.click()
  await dialog.getByLabel('Комментарий').fill('Подтверждаю заказ')
  await dialog.getByRole('button', { name: 'Применить' }).click()
  await expect(page.locator('.table tr', { hasText: number })).toHaveCount(0)

  await page.getByLabel('Статус').selectOption('confirmed')
  await expect(page.locator('.table tr', { hasText: number })).toContainText('Подтверждён')
})

test('покупатель не попадает в раздел менеджера', async ({ page }) => {
  await loginAs(page, 'buyer', 'buyer12345')
  await page.goto('/manager/orders')
  await expect(page.getByRole('heading', { name: 'Нет доступа' })).toBeVisible()
})

test('новый покупатель: регистрация → поиск → корзина → заказ → личный кабинет', async ({ page }) => {
  const username = `e2e_${Date.now()}`
  const password = 'E2eBuyer-2026!Qx7'
  await page.goto('/register')
  await page.getByLabel('Имя пользователя').fill(username)
  await page.getByLabel('Электронная почта').fill(`${username}@example.com`)
  await page.getByLabel('Пароль', { exact: true }).fill(password)
  await page.getByLabel('Пароль ещё раз').fill(password)
  await page.getByRole('button', { name: 'Зарегистрироваться' }).click()

  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Выйти' })).toBeVisible()
  await page.getByLabel('Поиск').fill('канбан')
  const product = page.getByRole('link', { name: 'Книга «Канбан»' })
  await expect(product).toBeVisible()
  await expect(page).toHaveURL(/\?q=/)
  await product.click()
  await page.getByRole('button', { name: 'В корзину' }).click()
  await expect(page.getByRole('link', { name: /Корзина: 1 шт\./ })).toBeVisible()

  await page.getByRole('link', { name: /Корзина/ }).click()
  await page.getByRole('link', { name: 'Оформить заказ' }).click()
  await page.getByLabel('Получатель').fill('Новый Покупатель')
  await page.getByLabel('Телефон').fill('+7 913 000-00-00')
  await page.getByRole('button', { name: 'Подтвердить заказ' }).click()
  await expect(page).toHaveURL(/\/orders\/\d+$/)
  await expect(page.getByText('Заказ оформлен. Спасибо!')).toBeVisible()

  await page.getByRole('link', { name: 'Мои заказы' }).click()
  await expect(page).toHaveURL('/orders')
  await expect(page.getByRole('link', { name: /Заказ №\d+/ }).first()).toBeVisible()
})
