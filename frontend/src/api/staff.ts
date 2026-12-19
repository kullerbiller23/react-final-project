import { queryOptions } from '@tanstack/react-query'
import {
  api,
  toApiError,
  type StaffProduct,
  type StaffProductRequest,
} from './client'

export const staffProductsQuery = () =>
  queryOptions({
    queryKey: ['staff', 'products'],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/staff/products/', { signal })
      if (error) throw toApiError(response, error)
      return data
    },
  })

export const staffProductQuery = (id: number) =>
  queryOptions({
    queryKey: ['staff', 'products', id],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/staff/products/{id}/', {
        params: { path: { id } },
        signal,
      })
      if (error) throw toApiError(response, error)
      return data
    },
  })

export const staffCategoriesQuery = () =>
  queryOptions({
    queryKey: ['staff', 'categories'],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/staff/categories/', { signal })
      if (error) throw toApiError(response, error)
      return data
    },
    staleTime: 10 * 60 * 1000,
  })

export const moderationReviewsQuery = () =>
  queryOptions({
    queryKey: ['staff', 'reviews', 'pending'],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET('/api/staff/reviews/', { signal })
      if (error) throw toApiError(response, error)
      return data
    },
  })

export async function saveStaffProduct(
  payload: StaffProductRequest,
  image: File | null,
  id?: number,
): Promise<StaffProduct> {
  const bodySerializer = () => {
    const body = new FormData()
    for (const [name, value] of Object.entries(payload)) {
      if (value !== undefined && value !== null) body.append(name, String(value))
    }
    if (image) body.append('image', image)
    return body
  }
  const result = id
    ? await api.PATCH('/api/staff/products/{id}/', {
        params: { path: { id } },
        body: payload,
        bodySerializer,
      })
    : await api.POST('/api/staff/products/', { body: payload, bodySerializer })
  if (!result.response.ok || !result.data) {
    throw toApiError(result.response, (result as { error?: unknown }).error)
  }
  return result.data
}
