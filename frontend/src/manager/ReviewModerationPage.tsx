import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router'
import { api, toApiError, type ModerationReview } from '../api/client'
import { moderationReviewsQuery } from '../api/staff'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { formatDate } from '../lib/format'

type ModerationAction = 'approve' | 'reject'

export default function ReviewModerationPage() {
  useDocumentTitle('Отзывы на модерации')
  const queryClient = useQueryClient()
  const reviews = useQuery(moderationReviewsQuery())
  const moderate = useMutation({
    mutationFn: async ({ id, action }: { id: number; action: ModerationAction }) => {
      const result =
        action === 'approve'
          ? await api.POST('/api/staff/reviews/{id}/approve/', { params: { path: { id } } })
          : await api.POST('/api/staff/reviews/{id}/reject/', { params: { path: { id } } })
      if (!result.response.ok) {
        throw toApiError(result.response, (result as { error?: unknown }).error)
      }
      return result.data
    },
    onSuccess: (_data, variables) => {
      queryClient.setQueryData<ModerationReview[]>(
        moderationReviewsQuery().queryKey,
        (current) => current?.filter((review) => review.id !== variables.id) ?? [],
      )
      void queryClient.invalidateQueries({ queryKey: moderationReviewsQuery().queryKey })
      void queryClient.invalidateQueries({ queryKey: ['products'] })
    },
  })

  if (reviews.isPending) return <p className="muted">Загрузка…</p>
  if (reviews.isError) return <p className="error">{reviews.error.message}</p>

  return (
    <section className="details">
      <h1>Отзывы на модерации</h1>
      {moderate.error && (
        <p className="error" role="alert">
          {moderate.error.message}
        </p>
      )}
      {reviews.data.length === 0 ? (
        <p className="muted">Отзывов на модерации нет.</p>
      ) : (
        <ul className="reviews">
          {reviews.data.map((review) => (
            <li key={review.id}>
              <b>{'★'.repeat(review.rating)}</b>{' '}
              <Link to={`/products/${review.product_slug}`}>{review.product_name}</Link> ·{' '}
              {review.author}, {formatDate(review.created_at)}
              <p>{review.text}</p>
              <div className="actions">
                <button
                  type="button"
                  disabled={moderate.isPending && moderate.variables?.id === review.id}
                  onClick={() => moderate.mutate({ id: review.id, action: 'approve' })}
                >
                  Одобрить
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={moderate.isPending && moderate.variables?.id === review.id}
                  onClick={() => moderate.mutate({ id: review.id, action: 'reject' })}
                >
                  Отклонить
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
