import { useQuery } from '@tanstack/react-query'
import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { logout, meQuery } from '../auth/session'

export default function StaffLayout() {
  const navigate = useNavigate()
  const { data: me } = useQuery(meQuery())

  return (
    <>
      <header className="header">
        <Link to="/manager/orders" className="brand">
          Магазин · персонал
        </Link>
        <nav className="nav" aria-label="Рабочее место">
          <NavLink to="/manager/orders">Заказы</NavLink>
          <NavLink to="/manager/products">Товары</NavLink>
          <NavLink to="/manager/reviews">Отзывы</NavLink>
          <NavLink to="/">Витрина</NavLink>
          {me && <span>{me.username}</span>}
          <button
            type="button"
            className="secondary"
            onClick={() => {
              logout()
              navigate('/login')
            }}
          >
            Выйти
          </button>
        </nav>
      </header>
      <main className="staff-main">
        <Outlet />
      </main>
    </>
  )
}
