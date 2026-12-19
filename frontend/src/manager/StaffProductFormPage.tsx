import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useParams } from 'react-router'
import { saveStaffProduct, staffCategoriesQuery, staffProductQuery } from '../api/staff'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { applyServerErrors } from '../lib/serverErrors'
import { z } from '../lib/zod'

const pricePattern = /^\d+(\.\d{1,2})?$/
const schema = z
  .object({
    name: z.string().trim().min(2, 'Укажите название товара'),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Строчные латинские буквы, цифры и дефис'),
    sku: z.string().trim().min(1, 'Укажите артикул'),
    category: z.string().regex(/^\d+$/, 'Выберите категорию'),
    description: z.string(),
    price: z.string().regex(pricePattern, 'Цена, например 1290.00').refine((value) => Number(value) > 0, 'Цена должна быть больше нуля'),
    old_price: z.string().refine((value) => value === '' || pricePattern.test(value), 'Цена, например 1590.00'),
    stock: z.string().regex(/^\d+$/, 'Целое число от 0'),
    is_active: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.old_price && Number(values.old_price) <= Number(values.price)) {
      context.addIssue({
        code: 'custom',
        path: ['old_price'],
        message: 'Старая цена должна быть больше текущей',
      })
    }
  })
type ProductForm = z.infer<typeof schema>

const emptyValues: ProductForm = {
  name: '',
  slug: '',
  sku: '',
  category: '',
  description: '',
  price: '',
  old_price: '',
  stock: '0',
  is_active: true,
}

const fields = [
  'name',
  'slug',
  'sku',
  'category',
  'description',
  'price',
  'old_price',
  'stock',
  'is_active',
] as const satisfies readonly (keyof ProductForm)[]

export default function StaffProductFormPage() {
  const params = useParams()
  const id = params.id ? Number(params.id) : undefined
  const isEdit = id !== undefined
  useDocumentTitle(isEdit ? 'Редактирование товара' : 'Новый товар')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const categories = useQuery(staffCategoriesQuery())
  const product = useQuery({ ...staffProductQuery(id ?? 0), enabled: isEdit })
  const [imageFile, setImageFile] = useState<File | null>(null)
  const previewUrl = useMemo(
    () => (imageFile ? URL.createObjectURL(imageFile) : null),
    [imageFile],
  )

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductForm>({ resolver: zodResolver(schema), defaultValues: emptyValues })

  useEffect(() => {
    if (!product.data) return
    reset({
      name: product.data.name,
      slug: product.data.slug,
      sku: product.data.sku,
      category: String(product.data.category),
      description: product.data.description ?? '',
      price: product.data.price,
      old_price: product.data.old_price ?? '',
      stock: String(product.data.stock ?? 0),
      is_active: Boolean(product.data.is_active),
    })
  }, [product.data, reset])

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  async function onSubmit(values: ProductForm) {
    try {
      await saveStaffProduct(
        {
          name: values.name,
          slug: values.slug,
          sku: values.sku,
          category: Number(values.category),
          description: values.description,
          price: values.price,
          old_price: values.old_price || null,
          stock: Number(values.stock),
          is_active: values.is_active,
        },
        imageFile,
        id,
      )
      await queryClient.invalidateQueries({ queryKey: ['staff', 'products'] })
      await queryClient.invalidateQueries({ queryKey: ['products'] })
      navigate('/manager/products')
    } catch (error) {
      applyServerErrors(error, setError, fields)
    }
  }

  if (isEdit && product.isPending) return <p className="muted">Загрузка товара…</p>
  if (isEdit && product.isError) return <p className="error">Не удалось загрузить товар: {product.error.message}</p>

  const preview = previewUrl ?? product.data?.image ?? null

  return (
    <section className="details narrow">
      <p>
        <Link to="/manager/products">← К списку товаров</Link>
      </p>
      <h1>{isEdit ? 'Редактирование товара' : 'Новый товар'}</h1>
      <form className="form" onSubmit={handleSubmit(onSubmit)} noValidate>
        <label>
          Название
          <input {...register('name')} />
        </label>
        {errors.name && <p className="error">{errors.name.message}</p>}
        <label>
          Slug
          <input {...register('slug')} />
        </label>
        {errors.slug && <p className="error">{errors.slug.message}</p>}
        <label>
          Артикул
          <input {...register('sku')} />
        </label>
        {errors.sku && <p className="error">{errors.sku.message}</p>}
        <label>
          Категория
          <select {...register('category')} disabled={categories.isPending}>
            <option value="">Выберите категорию</option>
            {(categories.data ?? []).map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        {categories.isError && <p className="error">Не удалось загрузить категории</p>}
        {errors.category && <p className="error">{errors.category.message}</p>}
        <label>
          Описание
          <textarea rows={4} {...register('description')} />
        </label>
        <label>
          Цена
          <input type="number" step="0.01" min="0" {...register('price')} />
        </label>
        {errors.price && <p className="error">{errors.price.message}</p>}
        <label>
          Старая цена (необязательно)
          <input type="number" step="0.01" min="0" {...register('old_price')} />
        </label>
        {errors.old_price && <p className="error">{errors.old_price.message}</p>}
        <label>
          Остаток
          <input type="number" min="0" step="1" {...register('stock')} />
        </label>
        {errors.stock && <p className="error">{errors.stock.message}</p>}
        <label className="inline">
          <input type="checkbox" {...register('is_active')} />
          Показывать в каталоге
        </label>
        <label>
          Фото товара
          <input
            type="file"
            accept="image/*"
            onChange={(event) => setImageFile(event.target.files?.[0] ?? null)}
          />
        </label>
        {preview && (
          <img className="product-image" src={preview} alt="Предпросмотр товара" />
        )}
        {errors.root && (
          <p className="error" role="alert">
            {errors.root.message}
          </p>
        )}
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Сохраняем…' : 'Сохранить товар'}
        </button>
      </form>
    </section>
  )
}
