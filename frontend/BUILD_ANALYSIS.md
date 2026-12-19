# Замеры сборки и визуализатор (самостоятельное задание 1 lab10)

`rollup-plugin-visualizer` подключён только при `ANALYZE=1` в `vite.config.ts`; обычная сборка не создаёт отчётов.

```powershell
$env:ANALYZE='1'; npm run build     # dist/stats.html и dist/stats.json
Remove-Item Env:ANALYZE
npm run build                       # обычная сборка
```

`dist/` в `.gitignore`, поэтому отчёт не коммитится.

## До разбиения (lab9, до изменений lab10)

| Файл | Размер | gzip |
|---|---:|---:|
| `assets/index-zf3Qc7pi.js` — почти весь фронтенд одним файлом | 519.36 kB | 160.56 kB |
| `assets/ManagerOrdersPage-FeZL1qr3.js` — уже ленивый раздел менеджера | 3.77 kB | 1.69 kB |
| `assets/index-BbwwpMe_.css` | 4.30 kB | 1.46 kB |

## После разбиения (lab10)

| Файл | Размер | gzip | Когда грузится |
|---|---:|---:|---|
| `assets/index-C6enzM1x.js` | **380.73 kB** | **119.48 kB** | сразу (каталог, карточка, корзина, root layout) |
| `assets/serverErrors-B929P3x6.js` — общий lazy-чанк React Hook Form + Zod + resolver | 127.93 kB | 38.68 kB | при первом переходе на lazy-страницу/форму |
| `assets/LoginPage-tlawFz4Z.js` | 1.47 kB | 0.79 kB | `/login` |
| `assets/RegisterPage-Cn0nWtiH.js` | 1.89 kB | 0.88 kB | `/register` |
| `assets/CheckoutPage-QYu8oXcR.js` | 3.81 kB | 1.71 kB | `/checkout` |
| `assets/OrdersPage-KWIvBGVJ.js` | 1.07 kB | 0.59 kB | `/orders` |
| `assets/OrderPage-B2MigFtD.js` | 1.73 kB | 0.96 kB | `/orders/:id` |
| `assets/ManagerOrdersPage-DEre_hUU.js` | 3.81 kB | 1.70 kB | `/manager/orders` |
| `assets/ReviewForm-syR5WPXe.js` | 2.41 kB | 1.30 kB | форма отзыва на странице товара (только после входа) |
| `assets/statuses-zV1DdKKP.js` | 0.38 kB | 0.22 kB | общий lazy-чанк статусов |
| `assets/index-XRQgoBVE.css` | 4.34 kB | 1.47 kB | сразу |

**Итог:** основной JS уменьшился с 519.36 до 380.73 kB (−138.63 kB, −26.7%), gzip — со 160.56 до 119.48 kB. React Hook Form и Zod больше не входят в основной файл; `ReviewForm` из самостоятельного задания lab9 тоже переведён на `React.lazy` + Suspense, иначе он удерживал бы RHF/Zod в основном чанке. Каталог и карточка намеренно остались в основном файле — это первое, что видит посетитель.

## Три самых больших модуля основного файла (stats.json, renderedLength)

| Модуль | renderedLength | gzipLength | Можно ли грузить лениво |
|---|---:|---:|---|
| `node_modules/react-dom/cjs/react-dom-client.production.js` | 529 350 | 99 043 | Нет: это runtime React, без него не рендерится вообще ничего. |
| `node_modules/react-router/dist/production/lib/router/router.js` | 106 281 | 21 642 | Нет: маршрутизатор нужен для первого экрана; дробить внутренности библиотеки нельзя. |
| `node_modules/react-router/dist/production/lib/router/utils.js` | 20 810 | 6 362 | Нет по той же причине; это часть ядра роутера. |

Вывод: три крупнейших модуля — ядро React/React Router, их ленивая загрузка ухудшит первый рендер и не даст выигрыша. Реальные кандидаты на ленивую загрузку — формы и второстепенные страницы: React Hook Form (~102 kB rendered) + Zod уже вынесены в `serverErrors-*.js`, `ReviewForm` вынесен отдельно, а Login/Register/Checkout/Orders/Order/Manager загружаются по маршруту или наведению. Каталог и товар остаются в основном файле согласно lab10.
