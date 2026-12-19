import { useQuery } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { reviewsQuery } from '../api/queries'
import { meQuery } from '../auth/session'

const ReviewForm = lazy(() => import('./ReviewForm'))

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' })

export default function Reviews({ slug }: { slug: string }) {
  const { data, isPending, isError } = useQuery(reviewsQuery(slug))
  const { data: me } = useQuery(meQuery())

  return (
    <>
      {me && (
        <Suspense fallback={<p className="muted">Форма отзыва загружается…</p>}>
          <ReviewForm slug={slug} />
        </Suspense>
      )}
      {isPending ? (
        <p className="muted">Отзывы загружаются…</p>
      ) : isError ? (
        <p className="error">Не удалось загрузить отзывы</p>
      ) : data.length === 0 ? (
        <p className="muted">Отзывов пока нет.</p>
      ) : (
        <ul className="reviews">
          {data.map((review) => (
            <li key={review.id}>
              <b>{'★'.repeat(review.rating)}</b> {review.author},{' '}
              {dateFormat.format(new Date(review.created_at))}
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
