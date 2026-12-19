import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router'
import { staffCategoriesQuery, staffProductsQuery } from '../api/staff'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { formatPrice } from '../lib/format'

export default function StaffProductsPage() {
  useDocumentTitle('Товары магазина')
  const products = useQuery(staffProductsQuery())
  const categories = useQuery(staffCategoriesQuery())

  if (products.isPending) return <p className="muted">Загрузка…</p>
  if (products.isError) {
    return (
      <p role="alert" className="error">
        Не удалось загрузить товары: {products.error.message}
      </p>
    )
  }
  const categoryNames = new Map((categories.data ?? []).map((category) => [category.id, category.name]))

  return (
    <section className="details">
      <div className="page-heading">
        <h1>Товары магазина</h1>
        <Link className="button" to="/manager/products/new">
          Добавить товар
        </Link>
      </div>
      {products.data.length === 0 ? (
        <p className="muted">Товаров пока нет.</p>
      ) : (
        <div className="table-scroll">
          <table className="table">
            <thead>
              <tr>
                <th>Фото</th>
                <th>Название</th>
                <th>Артикул</th>
                <th>Категория</th>
                <th>Цена</th>
                <th>Остаток</th>
                <th>Статус</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {products.data.map((product) => (
                <tr key={product.id}>
                  <td>
                    <img
                      className="staff-thumb"
                      src={product.image || '/no-image.svg'}
                      alt=""
                      loading="lazy"
                    />
                  </td>
                  <td>{product.name}</td>
                  <td>{product.sku}</td>
                  <td>{categoryNames.get(product.category) ?? `#${product.category}`}</td>
                  <td>{formatPrice(product.price)}</td>
                  <td>{product.stock ?? 0}</td>
                  <td>{product.is_active ? 'Активен' : 'Скрыт'}</td>
                  <td>
                    <Link to={`/manager/products/${product.id}/edit`}>Изменить</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
