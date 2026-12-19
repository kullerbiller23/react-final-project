# Ревью конфигурации ассистента (часть 10 lab10)

Ассистент выдал одноэтапный Dockerfile на `node:24` и простой `server` nginx. Найдено 13 проблем.

## Dockerfile

| № | Проблема | Последствие на нашем стенде |
|---|---|---|
| 1 | Один этап: Node.js, исходники и `node_modules` остаются в итоговом образе | Образ ~1,5 ГБ вместо ~63 МБ; лишняя поверхность атаки. Нужны `build` + `prod` c `nginx:1.29-alpine`. |
| 2 | `COPY . .` до установки зависимостей | Любая правка кода инвалидирует слой `npm install`/`npm ci`, сборка каждый раз заново скачивает пакеты. Сначала копируем `package*.json`. |
| 3 | `npm install` вместо `npm ci` | Версии могут разойтись с `package-lock.json`, сборка невоспроизводима. |
| 4 | `ARG VITE_API_URL=http://localhost:8000` вшивает абсолютный адрес | В браузере пользователя `localhost:8000` — его компьютер, а не ваш API; на HTTPS-стенде будет mixed-content/CORS и белая страница. Нужны относительные пути через прокси. |
| 5 | `vite preview` как production-сервер | Это локальный предпросмотр, он не предназначен для продакшена; нет HTTPS, кэширования, gzip, отдачи SPA-маршрутов и проксирования API. |
| 6 | Нет своего `.dockerignore` | В контекст попадут `node_modules` с компьютера и, возможно, `.env`. Нужен `frontend/Dockerfile.dockerignore` по принципу «исключить всё, затем разрешить нужное». |

## nginx

| № | Проблема | Последствие на нашем стенде |
|---|---|---|
| 7 | `try_files $uri $uri/ =404` | Перезагрузка `/products/bk-001`, `/login`, `/orders/5` даёт 404: SPA должен получать `index.html` (`try_files $uri /index.html`). |
| 8 | `expires max` на `location /` | Кэшируется и `index.html`: после релиза браузер получит старую страницу со ссылками на удалённые файлы сборки. Хешированные файлы — год, `index.html` — `no-cache`. |
| 9 | CSP `default-src * 'unsafe-inline' 'unsafe-eval'` | Заголовок формально есть, но разрешено всё; CSP ничего не защищает. Нужны `default-src 'self'`, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'` и точечные источники `img-src`. |
| 10 | `add_header` на уровне `server` не действует там, где в `location` есть свой `add_header`; к тому же он навешивается на ответы Django | Одни ответы останутся без нужных заголовков, а проксируемые ответы получат дубли/конфликты с заголовками Django. Заголовки безопасности — только в `location /` для SPA. |
| 11 | `location /api` без завершающего `/` и `proxy_pass http://web:8000/` со слешем | `/api` совпадёт с `/apiary` и подобными; слеш в `proxy_pass` отрежет префикс `/api/` и сломает маршруты Django. Нужен regex `^/(api|admin|healthz)/` и `proxy_pass http://django;` без URI. |
| 12 | Не передаются `Host`, `X-Forwarded-For`, `X-Forwarded-Proto` | Django увидит `Host: web:8000` → `DisallowedHost`; не будет знать исходную схему → неправильные абсолютные ссылки, CSRF и secure-cookies; логи не получат реальный IP. |
| 13 | Нет HTTPS и редиректа с 80 на 443, нет `/admin/`, `/static/`, `/media/`, `/healthz/` | API/админка/статика не работают на стенде, а пароли и JWT идут открытым текстом. Нужен TLS-сервер на 443, редирект 80→443, прокси Django-маршрутов, alias для `/static/` и `/media/`. |

## Как сделано в проекте

- `frontend/Dockerfile`: `node:24-slim AS build` → `npm ci` → `npm run build` → `nginx:1.29-alpine AS prod` с `COPY --from=build /app/dist`.
- `frontend/Dockerfile.dockerignore`: `*`, затем `!frontend/`, `!nginx/default.conf`; исключены `node_modules`, `dist`, тестовые артефакты, `.env*`.
- `nginx/default.conf`: TLS 443, редирект 80→443, regex `/api|admin|healthz/` в `upstream django` с заголовками, `/static/` и `/media/`, `/assets/` — `Cache-Control: public, max-age=31536000, immutable` и `try_files $uri =404`, остальное — SPA `try_files $uri /index.html` с `no-cache` и CSP.
- Zod 4 переведён в `jitless` (`src/lib/zod.ts`), поэтому строгая CSP без `unsafe-eval` не даёт ошибок в консоли.
