import { useInfiniteQuery } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { reviewsQuery } from '../api/queries'

const ReviewForm = lazy(() => import('./ReviewForm'))

const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'long' })

export default function Reviews({ slug, canReview }: { slug: string; canReview: boolean }) {
  const { data, isPending, isError, hasNextPage, fetchNextPage, isFetchingNextPage } =
    useInfiniteQuery(reviewsQuery(slug))
  const reviews = data?.pages.flatMap((page) => page.results) ?? []

  return (
    <>
      {canReview && (
        <Suspense fallback={<p className="muted">Форма отзыва загружается…</p>}>
          <ReviewForm slug={slug} />
        </Suspense>
      )}
      {isPending ? (
        <p className="muted">Отзывы загружаются…</p>
      ) : isError ? (
        <p className="error">Не удалось загрузить отзывы</p>
      ) : reviews.length === 0 ? (
        <p className="muted">Отзывов пока нет.</p>
      ) : (
        <ul className="reviews">
          {reviews.map((review) => (
            <li key={review.id}>
              <b>{'★'.repeat(review.rating)}</b> {review.author},{' '}
              {dateFormat.format(new Date(review.created_at))}
              <p>{review.text}</p>
            </li>
          ))}
        </ul>
      )}
      {hasNextPage && (
        <button
          type="button"
          onClick={() => void fetchNextPage()}
          disabled={isFetchingNextPage}
        >
          {isFetchingNextPage ? 'Загрузка…' : 'Показать ещё'}
        </button>
      )}
    </>
  )
}
