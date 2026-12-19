# Замеры сборки и визуализатор (R6, самостоятельное задание 1)

`rollup-plugin-visualizer` подключён только при `ANALYZE=1`. Обычная сборка отчётов не создаёт.

```powershell
cd frontend
$env:ANALYZE='1'; npm run build     # dist/stats.html и dist/stats.json
Remove-Item Env:ANALYZE
npm run build                       # обычная сборка, без stats
```

`dist/` в `.gitignore`, поэтому отчёт не коммитится.

## До разбиения (lab9)

| Файл | Размер | gzip |
|---|---:|---:|
| `assets/index-zf3Qc7pi.js` — почти весь фронтенд | 519.36 kB | 160.56 kB |
| `assets/ManagerOrdersPage-FeZL1qr3.js` — уже ленивый | 3.77 kB | 1.69 kB |
| `assets/index-BbwwpMe_.css` | 4.30 kB | 1.46 kB |

## После разбиения и финального проекта

| Файл | Размер | gzip | Когда грузится |
|---|---:|---:|---|
| `assets/index-BioWmZq7.js` | **383.95 kB** | **120.31 kB** | сразу (каталог, карточка, корзина, root layout) |
| `assets/serverErrors-Dyw34z2I.js` — React Hook Form + Zod + resolver | 128.42 kB | 38.79 kB | первый lazy-переход на форму/страницу |
| `assets/StaffProductFormPage-DqKWjf5p.js` | 5.05 kB | 2.06 kB | форма товара персонала |
| `assets/CheckoutPage-DRD13jJH.js` | 3.87 kB | 1.72 kB | `/checkout` |
| `assets/ManagerOrdersPage-CfNmnoFA.js` | 3.85 kB | 1.71 kB | `/manager/orders` |
| `assets/ReviewForm-CmOo_7sS.js` | 2.37 kB | 1.28 kB | форма отзыва после входа |
| `assets/RegisterPage-D-4Ut_0G.js` | 1.93 kB | 0.89 kB | `/register` |
| `assets/StaffProductsPage-BDZrzoMN.js` | 1.81 kB | 0.81 kB | `/manager/products` |
| `assets/ReviewModerationPage-CDLQ7jZ2.js` | 1.77 kB | 0.86 kB | `/manager/reviews` |
| `assets/OrderPage-BF7N1xmW.js` | 1.76 kB | 0.98 kB | `/orders/:id` |
| `assets/LoginPage-Cw-5zHkV.js` | 1.49 kB | 0.80 kB | `/login` |
| `assets/staff-mBefFNi-.js` | 1.22 kB | 0.48 kB | общий каркас персонала |
| `assets/OrdersPage-BFtM9fka.js` | 1.09 kB | 0.61 kB | `/orders` |
| `assets/statuses-zV1DdKKP.js` | 0.38 kB | 0.22 kB | общий lazy-чанк статусов |
| `assets/index-DAehxWJ8.css` | 5.09 kB | 1.67 kB | сразу |

**Итог:** основной JS уменьшился с 519.36 до **383.95 kB** (−135.41 kB, −26.1%), gzip — со 160.56 до **120.31 kB**. React Hook Form/Zod вынесены в `serverErrors-*.js`, формы и рабочее место персонала — отдельными чанками. Каталог и карточка намеренно остались в основном файле — это первое, что видит посетитель.

## Три самых больших модуля основного файла

По `stats.json` (renderedLength исходных модулей):

| Модуль | renderedLength | gzipLength | Ленивая загрузка |
|---|---:|---:|---|
| `react-dom/cjs/react-dom-client.production.js` | 529 350 | 99 043 | Нет — runtime React нужен для первого рендера. |
| `react-router/dist/production/lib/router/router.js` | 106 281 | 21 642 | Нет — ядро маршрутизатора нужно сразу. |
| `react-router/dist/production/lib/router/utils.js` | 20 810 | 6 362 | Нет по той же причине. |

Вывод: крупнейшие модули — ядро React/React Router, его нельзя лениво грузить без ущерба первому экрану. Практические кандидаты уже вынесены: RHF+Zod, формы, кабинет, рабочее место персонала. Следующие по величине app-компоненты — `Filters`/`CartPage`/`RootLayout` (по 2–3 kB), их дробление не даст значимого эффекта.
