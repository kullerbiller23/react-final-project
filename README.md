# Финальный проект блока React — интернет-магазин

Django + DRF + PostgreSQL и SPA на React + TypeScript. Покупатель работает в витрине, персонал — в отдельном React-рабочем месте. Реализован модуль **М1 «Отзывы и рейтинг»**; расширения: **R1 TypeScript**, **R5 E2E Playwright**, **R6 разбиение кода**, **R8 корзина на сервере**.

Проект вырос из лабораторных №1–10. Предыдущая версия перед финальной доработкой — тег `v1.2.0`, итоговая — **`v2.0`**.

## Быстрый запуск с нуля

Нужны Docker Desktop, Git и Node.js 24+ (Node нужен для тестов; само приложение запускается в Docker).

```powershell
git clone https://github.com/kullerbiller23/react-final-project.git
cd react-final-project
Copy-Item .env.example .env
docker compose up -d --build
docker compose exec web python manage.py migrate
docker compose exec web python manage.py seed_demo
```

Открыть: **http://localhost:5173/**
Swagger UI: **http://localhost:8000/api/docs/**
Mailpit: **http://localhost:8025/**

`seed_demo` можно запускать повторно: дублей нет. Он создаёт 30 товаров и 10 категорий, пользователей `buyer`, `manager`, 7 одобренных отзывов на первый товар (для кнопки «Показать ещё») и 3 отзыва в очереди модерации. Чтобы создать картинки, используется Pillow; при повторном запуске отсутствующие файлы картинок догенерируются.

### Демо-пользователи

| Роль | Логин | Пароль | Возможности |
|---|---|---|---|
| Покупатель | `buyer` | `buyer12345` | каталог, корзина, оформление, «Мои заказы», отзыв при `can_review=true` |
| Сотрудник | `manager` | `manager12345` | заказы и статусы, товары с фото, очередь отзывов |

`manager` — `is_staff=True`, не superuser, в группе «Менеджеры магазина» (право `orders.change_order`). `buyer` не staff. Пароли задаёт `seed_demo`.

### Запуск без Docker (вариант из протокола защиты)

Docker всё равно нужен для PostgreSQL.

```powershell
Copy-Item .env.example .env
docker compose up -d db
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env     # DATABASE_URL уже указывает на localhost:5432
python manage.py migrate
python manage.py seed_demo
python manage.py runserver
```

Во втором терминале:

```powershell
cd frontend
Copy-Item .env.example .env
npm ci
npm run dev
```

Vite проксирует `/api` на адрес из `VITE_API_URL` (`http://127.0.0.1:8000`). В Docker Compose используется `http://web:8000`. CORS для `http://localhost:5173` и `http://127.0.0.1:5173` настроен через `django-cors-headers`.

Остановить dev-стек: `docker compose down` (данные в volume сохраняются). Стенд с gunicorn, nginx и HTTPS из lab10 остаётся в `docker-compose.prod.yml`; его отдельные локальные секреты `.env.prod`, `nginx/certs/` и `backups/` в Git не входят.

## Структура

```text
backend/                 Django + DRF
  accounts/              пользователь, регистрация, /api/auth/me/, IsManager
  catalog/               категории, товары, отзывы, API модерации и staff CRUD
  cart/  orders/         корзина и заказы, сервисный слой
  employees/             сотрудники и отделы
  config/settings/       base / dev / test / prod
  requirements.txt       плюс requirements/base.txt и dev.txt
  manage.py  Dockerfile  docker/  pyproject.toml
frontend/                React 19 + TypeScript strict
  src/api/client.ts      openapi-fetch + JWT middleware
  src/api/queries.ts     product/review queryOptions
  src/api/staff.ts       staff API
  src/auth/  src/cart/   сессия, корзина, формы
  src/manager/           StaffLayout, заказы, товары, модерация
  src/orders/ src/routes/ src/components/ src/hooks/
  e2e/                   Playwright
  Dockerfile             shop-nginx: build React → nginx
nginx/default.conf       SPA, /assets, CSP, прокси Django
docker-compose.yml       dev: db + web + frontend(Vite) + mailpit
docker-compose.prod.yml  стенд: db + migrate + web(gunicorn) + nginx(shop-nginx) + smoke + mailpit
```

## Роли и сценарии (по протоколу приёмки)

**Покупатель может:**
1. зарегистрироваться, войти по JWT, выйти; после входа вернуться на страницу, куда шёл;
2. искать товары, фильтровать по категории, цене, наличию, скидке, сортировать; ссылка на выдачу сохраняет параметры;
3. открыть карточку товара, увидеть цену, остаток, рейтинг, одобренные отзывы; нажать «Показать ещё»;
4. добавить товар в корзину гостем (localStorage); после входа корзина переносится на сервер через `/api/cart/merge/`;
5. оформить самовывоз или курьерскую доставку, применить промокод, увидеть ошибки под полями/в root;
6. открыть «Мои заказы», заказ с историей, отменить новый заказ по `can_cancel`;
7. оставить отзыв, если API товара вернул `can_review=true`; после отправки отзыв уходит на модерацию, форма исчезает;
8. после одобрения отзыва сотрудником увидеть его в списке и обновлённый рейтинг (после обновления/инвалидации кэша).

**Сотрудник может:**
1. открыть рабочее место `/manager` (покупателю оно недоступно → «Нет доступа»);
2. видеть все заказы, фильтровать по статусу, страница — в адресе;
3. нажать только допустимый переход статуса; для отмены обязателен комментарий (на клиенте и сервере); действия подтверждаются модальным окном с фокусом/Escape;
4. открыть список товаров (включая скрытые), добавить товар с фото, отредактировать его, увидеть предпросмотр выбранного файла;
5. открыть очередь отзывов на модерации, нажать «Одобрить»/«Отклонить» — строка исчезает сразу, публичные данные и рейтинг инвалидируются.

**Негативные проверки:**
- чужой заказ по `/orders/<id>/` или `/api/orders/<id>/` → 404; покупатель видит только свои заказы в `/api/orders/`;
- `/api/staff/*` покупателю → 403, аноним → 401; `/manager/*` покупателю → «Нет доступа»;
- недопустимый переход статуса → 400, отмена менеджером без комментария → 400;
- цена/сумма/статус/items, присланные клиентом в checkout, игнорируются (тест `test_checkout_ignores_client_prices_and_status`);
- недопустимый отзыв/повторный отзыв → 400/403 по правилам; отзыв без одобрения не попадает в публичный список;
- количество больше остатка ограничивается сервером; чужой товар в staff API требует прав;
- истёкший access обновляется одним refresh-запросом и запрос повторяется; при остановленном Django форма показывает ошибку сервера, а ErrorBoundary — понятное сообщение;
- в `config/settings/test.py` для тестов быстрый хешер; `DEBUG=False` на prod-настройках.

## Модуль М1 — отзывы и рейтинг

- Модель `Review` получила `moderation_status`: `pending`, `approved`, `rejected` (миграция `catalog.0003_review_moderation_status`); `is_published` остаётся для рейтинга.
- `GET /api/catalog/products/<slug>/` и список товаров возвращают `can_review`: `true` только аутентифицированному пользователю, который ещё не оставлял отзыв на этот товар.
- `GET /api/catalog/products/<slug>/reviews/?page=N` — только одобренные, по **5** на страницу (`ReviewPagination`), ответ `{count, next, previous, results}`. В React `useInfiniteQuery` + кнопка **«Показать ещё»**; предыдущие страницы не теряются.
- `POST /api/catalog/products/<slug>/reviews/` — только аутентифицированный; отзыв создаётся `is_published=False`, `moderation_status='pending'`; он не виден публично до одобрения. Повторный отзыв → 400.
- `GET /api/staff/reviews/` — очередь только `pending` (персонал). `POST .../<id>/approve/` и `.../reject/` меняют статус; после действия объект пропадает из очереди. React-страница модерации сразу убирает строку из кэша и инвалидирует товары; после одобрения `with_rating()` пересчитывает рейтинг и `reviews_count`.
- Форма отзыва показывается только если API товара вернул `can_review=true`. `StarRating` — свой компонент: `role=radiogroup`, 5 кнопок `role=radio`, roving `tabIndex`, стрелки/Home/End, Enter/Space, `aria-checked`, видимый фокус. `ReviewForm` использует React Hook Form + Zod; серверный массив-ошибка показывается `role=alert` над формой. После 201 инвалидируются `reviewsQuery(slug)` и `productQuery(slug)`.
- Тесты: backend `catalog/tests/test_staff_api.py` (5 тестов: права staff, создание/редактирование с фото, валидация цены, can_review, модерация, пагинация, CORS — фактически 8 в файле), плюс фронтенд `Reviews.test.tsx` и `ReviewForm.test.tsx`; живая проверка — см. ниже.

### Выбранные расширения

- **R1 TypeScript:** весь `frontend/src` на TypeScript, `strict: true` в `tsconfig.app.json` и `tsconfig.node.json`; типы API генерируются из OpenAPI (`npm run api:types`); `any` в исходниках фронтенда нет (кроме отсутствия, проверяется `rg '\bany\b' src`); `npm run typecheck` и `npm run build` проходят.
- **R5 E2E:** Playwright Chromium, `frontend/e2e/shop.spec.ts`: гость → корзина → вход → checkout; менеджер подтверждает заказ через модалку; покупатель → «Нет доступа»; новый покупатель: регистрация → поиск → корзина → заказ → «Мои заказы». **4 теста проходят** (`npm run e2e`; для HTTPS-стенда `E2E_BASE_URL=https://localhost`).
- **R6 Разбиение кода:** lazy-маршруты и lazy `ReviewForm`, `React.lazy`+Suspense; `rollup-plugin-visualizer` только при `ANALYZE=1`. До/после: основной JS **519.36 → 383.95 kB** (−26.1%), gzip **160.56 → 120.31 kB**; RHF+Zod — в общем lazy-чанке 128.42 kB; staff-страницы отдельными файлами 1.2–5.05 kB. Подробности и топ-3 модуля — в [frontend/BUILD_ANALYSIS.md](frontend/BUILD_ANALYSIS.md).
- **R8 Корзина на сервере:** у вошедшего `Cart` в БД; гостевая в `localStorage['shop-guest-cart']`; при входе `POST /api/cart/merge/` в транзакции суммирует позиции с ограничением остатка; повторно не дублирует; `guestCart.clear()` после успеха. Правило покрыто backend `test_merge_adds_guest_items_skips_hidden_and_respects_stock` (2+2 при остатке 3 → 3, скрытый товар игнорируется) и `session.test.ts` (гостевая корзина переносится и очищается).

Дополнительно в проекте есть OpenAPI (`/api/schema/`, `/api/docs/`, strict `--fail-on-warn`), Docker Compose, токен-обновление одним запросом, error boundary, JWT-защита маршрутов, адаптивность 360 px и тёмная/светлая схема из CSS-переменных lab10. Их можно предъявить как дополнительные расширения (R7, R9-подобные решения не заявляются).

## Адреса API (все под `/api/`, если не указано иное)

| Метод | Адрес | Доступ | Назначение |
|---|---|---|---|
| GET | `/healthz/` | все | проверка приложения/БД, версия из `config.__version__` |
| GET | `/api/schema/` | все | OpenAPI YAML |
| GET | `/api/docs/` | все | Swagger UI |
| POST | `/api/auth/token/` | все | JWT access + refresh |
| POST | `/api/auth/token/refresh/` | все (refresh в теле) | новый access |
| POST | `/api/auth/register/` | все | регистрация, валидация пароля Django; 201 |
| GET | `/api/auth/me/` | вошедший | id, username, email, имя, фамилия, is_manager |
| GET, POST | `/api/employees/` | аутентификация; изменение по правам модели (`StrictDjangoModelPermissions`) | список/создание сотрудников |
| GET, PUT, PATCH, DELETE | `/api/employees/{id}/` | права модели | сотрудник |
| GET, POST | `/api/departments/` | то же | отделы |
| GET, PUT, PATCH, DELETE | `/api/departments/{id}/` | то же | отдел |
| GET | `/api/catalog/categories/` | все | плоский список категорий с parent-slug |
| GET | `/api/catalog/categories/{slug}/` | все | категория |
| GET | `/api/catalog/products/` | все | список active, пагинация; query `q`, `category`, `price_min`, `price_max`, `in_stock`, `on_sale`, `ordering` (`price`, `-price`, `-rating`, `created_at`, `-created_at`, `name`, `-name`), `page` |
| GET | `/api/catalog/products/{slug}/` | все | товар + rating, reviews_count, **can_review** |
| GET | `/api/catalog/products/{slug}/reviews/` | все | одобренные отзывы, **5 на странице** (`page`) |
| POST | `/api/catalog/products/{slug}/reviews/` | вошедший, ещё не оставивший отзыв | создать отзыв → `pending` (201; повтор 400) |
| GET | `/api/catalog/suggest/?q=` | все | подсказка при опечатке (trigram), `{suggestion, slug}` |
| GET | `/api/cart/` | вошедший | корзина: items/count/total |
| POST | `/api/cart/items/` | вошедший | добавить `{product, quantity}`, ограничить остатком |
| PATCH, DELETE | `/api/cart/items/{product_id}/` | владелец корзины | изменить количество (`0` удаляет) / удалить позицию |
| POST | `/api/cart/merge/` | вошедший | перенести `{items:[{product,quantity}]}` из localStorage, пропустить снятые, ограничить остатком |
| GET, POST | `/api/orders/` | вошедший | список только своих (менеджер видит все); создание заказа только из серверной корзины |
| GET | `/api/orders/{id}/` | владелец или менеджер с правом | заказ, items, history, allowed_transitions, can_cancel |
| POST | `/api/orders/{id}/cancel/` | владелец, статус `new` | отмена покупателем (возврат остатков, комментарий «Отменён покупателем») |
| POST | `/api/orders/{id}/status/` | только staff с `orders.change_order` | смена статуса; допустимые переходы только из `Order.TRANSITIONS`; отмена требует комментарий |
| GET, POST | `/api/staff/products/` | только `IsManager` (сотрудник) | все товары (включая is_active=False) / создать товар, multipart-фото |
| GET, PUT, PATCH, DELETE | `/api/staff/products/{id}/` | только staff | чтение/изменение/удаление товара; фото multipart |
| GET, POST | `/api/staff/categories/` | только staff | категории, создание |
| GET, PUT, PATCH, DELETE | `/api/staff/categories/{id}/` | только staff | изменение категории |
| GET | `/api/staff/reviews/` | только staff | очередь отзывов `moderation_status=pending` |
| GET | `/api/staff/reviews/{id}/` | только staff | ожидающий отзыв |
| POST | `/api/staff/reviews/{id}/approve/` | только staff | одобрить → `is_published=True`, `approved`; исчезает из очереди |
| POST | `/api/staff/reviews/{id}/reject/` | только staff | отклонить → `is_published=False`, `rejected`; исчезает из очереди |

`IsManager` определён в `backend/accounts/permissions.py`: требуются аутентификация и право `orders.change_order`. Все staff-адреса возвращают анониму 401, покупателю 403. Публичный каталог и токены — явные `AllowAny`; остальные API по умолчанию `IsAuthenticated`. У покупателя `OrderViewSet.get_queryset()` фильтрует `user=request.user`, поэтому чужой заказ — 404. `CheckoutSerializer` не содержит price/total/status/items: эти поля клиента игнорируются.

### Примеры JSON

`POST /api/auth/token/` (200):
```json
{"refresh":"<jwt>","access":"<jwt>"}
```

`GET /api/auth/me/` (Bearer access):
```json
{"id":2,"username":"buyer","email":"buyer@example.com","first_name":"Анна","last_name":"Смирнова","is_manager":false}
```

`GET /api/catalog/products/?q=канбан&ordering=-price`:
```json
{"count":1,"next":null,"previous":null,"results":[{"id":7,"name":"Книга «Канбан»","slug":"bk-007","sku":"BK-007","price":"1190.00","old_price":null,"discount_percent":0,"stock":40,"in_stock":true,"rating":null,"reviews_count":0,"can_review":false}]}
```

`POST /api/orders/` (Bearer, Content-Type: application/json):
```json
{"full_name":"Анна Смирнова","phone":"8 (913) 555-12-34","email":"buyer@example.com","delivery_method":"pickup","address":"","comment":"","promo_code":""}
```
Ответ 201 содержит `id`, `status: "new"`, `items` с ценами сервера, `total`, `allowed_transitions: []`, `can_cancel: true`. Курьер без адреса → 400; `delivery_method` отсутствует → 400; неизвестные поля вроде `price` игнорируются.

`GET /api/catalog/products/nb-001/reviews/?page=1`:
```json
{"count":7,"next":"http://localhost:8000/api/catalog/products/nb-001/reviews/?page=2","previous":null,"results":[{"id":3,"author":"reader3","rating":5,"text":"Демонстрационный отзыв покупателя №3.","created_at":"2026-12-19T11:00:00Z"}]}
```
(в реальном ответе 5 объектов).

`POST /api/staff/products/` — `multipart/form-data`: текстовые поля `name`, `slug`, `sku`, `category` (id), `description`, `price`, `old_price` (или пусто), `stock`, `is_active` и файл `image`. Ответ 201 — `StaffProduct`.

## Модуль, расширения и проверки

```powershell
# из корня репозитория
docker compose exec web python manage.py check
docker compose exec web python manage.py makemigrations --check --dry-run
docker compose exec web python manage.py test --settings=config.settings.test
docker compose exec web python manage.py spectacular --validate --fail-on-warn --file /tmp/schema.yml
npm --prefix frontend ci
npm --prefix frontend run typecheck
npm --prefix frontend run lint
npm --prefix frontend test
npm --prefix frontend run build
npm --prefix frontend run e2e
```

Фактические результаты на финальной версии:

- backend: **49 тестов OK**, coverage **86%** (`1280 statements, 175 missed`); `check` — no issues; `makemigrations --check` — No changes detected; `spectacular --validate --fail-on-warn` — exit 0, без вывода.
- frontend: **31 тест OK** (12 файлов; есть тесты компонентов/форм/хуков, `Reviews.test.tsx`, `ReviewForm.test.tsx`, staff-модалка и пагинация), `typecheck` (strict) — 0 ошибок, `oxlint` — 0 warnings/errors, production build успешен.
- Playwright: **4 passed** — указанные выше сценарии. На dev-базе после тестов могут появляться заказы/пользователи — это нормально.
- Живой Chromium-чек: отзыв buyer → скрытие формы по `can_review=false`; manager одобрил отзыв → строка исчезла из очереди, отзыв появился на странице товара; manager создал товар с загрузкой файла, увидел preview, отредактировал остаток; все ключевые страницы на 360 px без горизонтального overflow, console errors = 0, HTTP 4xx/5xx = 0.
- `frontend/BUILD_ANALYSIS.md`: замеры до/после, три крупнейших модуля main-чанка (React DOM, React Router core — лениво грузить нельзя) и какие модули уже вынесены.
- `frontend/PROD_CONFIG_REVIEW.md` — 13 проблем неправильной prod-конфигурации из lab10; `frontend/HOOK_REVIEW.md` — 11 проблем плохого хука из lab9; `frontend/CODE_REVIEW.md` — 14 проблем компонента из lab8.
- `AGENTS.md` — правила проекта для ИИ-ассистентов.

### Что смотреть при защите

1. `GET /api/auth/me/` анонимно → 401; buyer → `is_manager:false`; manager → `true`.
2. `/api/staff/products/` buyer → 403; manager → 200.
3. `GET /api/catalog/products/` → `can_review:false` анонимно; buyer на товаре без своего отзыва → `true`; после отправки отзыва → `false`, отзыв уходит в `/api/staff/reviews/`.
4. `GET /api/catalog/products/nb-001/reviews/` → 5 отзывов, `count:7`, `next` на `page=2`; на фронте кнопка «Показать ещё» догружает оставшиеся без потери первых.
5. `GET /api/staff/reviews/` manager → pending; approve/reject → очередь пустеет, публичный список/рейтинг меняются.
6. `POST /api/orders/` с `price`/`total`/`status` клиента → сервер игнорирует (цена и сумма из БД).
7. `/manager/reviews` и `/manager/products` в браузере: модерация, загрузка фото, preview, статусы.
8. Разбиение кода: `npm run build` печатает отдельные `StaffProductFormPage-*.js`, `ReviewModerationPage-*.js`, `ReviewForm-*.js`, `serverErrors-*.js`; `npm run build` не создаёт stats, а `ANALYZE=1` — создаёт.
