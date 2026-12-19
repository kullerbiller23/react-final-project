import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { expect, test } from 'vitest'
import { renderRoute } from '../test/render'
import { server } from '../test/server'
import Reviews from './Reviews'

const firstPage = {
  count: 6,
  next: 'http://localhost:3000/api/catalog/products/bk-001/reviews/?page=2',
  previous: null,
  results: [
    {
      id: 1,
      author: 'reader1',
      rating: 5,
      text: 'Первый отзыв',
      created_at: '2026-12-19T10:00:00Z',
    },
  ],
}
const secondPage = {
  count: 6,
  next: null,
  previous: 'http://localhost:3000/api/catalog/products/bk-001/reviews/',
  results: [
    {
      id: 6,
      author: 'reader6',
      rating: 4,
      text: 'Шестой отзыв',
      created_at: '2026-12-19T11:00:00Z',
    },
  ],
}

test('одобренные отзывы подгружаются кнопкой «Показать ещё», форма скрыта при can_review=false', async () => {
  const user = userEvent.setup()
  server.use(
    http.get('*/api/catalog/products/bk-001/reviews/', ({ request }) => {
      const page = new URL(request.url).searchParams.get('page')
      return HttpResponse.json(page === '2' ? secondPage : firstPage)
    }),
  )
  renderRoute(<Reviews slug="bk-001" canReview={false} />)

  expect(await screen.findByText('Первый отзыв')).toBeInTheDocument()
  expect(screen.queryByRole('heading', { name: 'Оставить отзыв' })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Показать ещё' }))
  expect(await screen.findByText('Шестой отзыв')).toBeInTheDocument()
  expect(screen.getByText('Первый отзыв')).toBeInTheDocument()
  expect(screen.queryByRole('button', { name: 'Показать ещё' })).not.toBeInTheDocument()
})

test('форма отзыва показывается, когда сервер вернул can_review=true', async () => {
  server.use(http.get('*/api/catalog/products/bk-001/reviews/', () => HttpResponse.json(firstPage)))
  renderRoute(<Reviews slug="bk-001" canReview />)

  expect(await screen.findByRole('heading', { name: 'Оставить отзыв' })).toBeInTheDocument()
})
