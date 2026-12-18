---
title: Momentum Extension Rewrite - Plan
type: feat
date: 2026-12-12
topic: momentum-extension-rewrite
artifact_contract: ce-unified-plan/v1
product_contract_source: ce-brainstorm
execution: code
deepened: 2026-12-15
---

# Momentum Extension Rewrite - Plan

## Goal Capsule

- **Objective:** работодатель или техлид за несколько минут видит по Momentum, как автор строит фронтенд сейчас: все функции версии 2021 года работают в обновлённом виде как расширение новой вкладки в Chrome и Firefox и как веб-демо по ссылке.
- **Means:** одна кодовая база на TypeScript и React в монорепозитории «ядро и оболочки» (KTD1). Фоны приходят из ленты, которую раз в сутки собирает GitHub Actions (KTD13).
- **Product authority:** автор проекта. План покрывает только перенос: фундамент репозитория и паритет функций. Фоны со слайдером, подготовка к магазинам, Spotify, версия для телефона и новые идеи описаны в разделе How This Work Fits Together и в активный объём не входят.
- **Execution profile:** сначала этот план попадает в main отдельным PR. Затем идут четыре PR по очереди: фундамент, виджеты 2021 года с погодой, фоны с лентой, музыка с публичным демо и документацией. Ветка каждого PR начинается от main после слияния предыдущего, как требует Key Decision о ветках.
- **Stop conditions:** исполнитель останавливается и спрашивает автора, если:
  - решение с пометкой `session-settled` оказалось невыполнимым;
  - функции нужны новое разрешение, host permission или ключ API (R21, R23);
  - условия источника данных запрещают такое использование;
  - шаг затрагивает ветки `gh-pages` или `momentum`, рабочую копию на диске E: или отправку в магазины;
  - пора делать коммит, пуш, тег или PR: каждый коммит автор согласует заранее, а пушит исполнитель только по его просьбе.
- **Who finishes:** исполнитель (`ce-work`) реализует юниты PR за PR и пишет описание каждого PR с принятыми решениями. Автор согласует коммиты, выполняет условия слияния из Planning Contract → Open Questions и сам сливает PR. Публикация в магазины в этот план не входит.
- **Open blockers:** нет.

---

## Product Contract

**Product Contract preservation:** changed: R5, R7, R9, R11, R29; added: R38–R44 и AE7–AE13. Автор подтвердил эти изменения в резюме плана и на ревью плана:

- R5, R29 и Key Decision о фавиконках: иконка во всех сборках берётся с самого сайта, а `_favicon` не используется.
- R9 касается фото третьих лиц, а R11 подписывает свои фото «Ваше фото».
- R7 оставляет правило времени суток ленте и встроенному набору: у своих фото времени суток нет, а теги ищутся без него (KTD16, KTD17).
- Добавлены Key Decisions о хостинге, вкладках, городе, доступности и старых ключах, два критерия успеха и список «Рассмотрено и не строим».
- Вопросы из Deferred to Planning решены в Planning Contract.
- Добавлена область «Телефон»: автор попросил записать её 2026-12-16 и отложил до конца этого плана. Активный объём не изменился.
- Restructured, no scope change: на схеме архитектуры реестр виджетов убран из ядра, как в KTD1 и U5; критерий успеха про две вкладки называет расширение в Chromium и веб-демо.

### Summary

Momentum переписывается на TypeScript и React и собирается из одного кода в расширение новой вкладки для Chrome и Firefox (Manifest V3) и в веб-демо.
Первый этап переносит все функции версии 2021 года со свежим визуалом и только с легальным контентом: фоны из открытых источников, свои фото и музыка в браузере, погода из Open-Meteo.
К брейншторму план добавляет только то, без чего перенос не заработает: правила хранения для нескольких вкладок и устройств, запасной фон, демо для телефонов и базовую доступность.
В магазины расширение уходит только по команде автора.

### Problem Frame

Momentum — учебный проект RS School 2021 года, клон расширения Momentum.
Вся логика лежит в одном файле `momentum/#src/js/files/script.js` на 1655 строк с глобальным состоянием, а сборка — стартовый шаблон на Gulp 4, где все devDependencies указаны как `"latest"`.
Работодателю такой проект показывает, с чего автор начинал, а не что он умеет сейчас.

Выпустить код как есть нельзя:

- ключи OpenWeather, Unsplash и Flickr лежат в публичном репозитории (`script.js` строки 382–384, 919 и 934–940);
- пять MP3 в плеере (24,7 МБ) защищены авторским правом, среди них саундтрек Dark Souls II и ремикс темы «Гарри Поттера»;
- фоны загружаются с `raw.githubusercontent.com` из форка ассетов курса, и лицензия у них неизвестна;
- фото Unsplash показываются без обязательной подписи автора и Unsplash;
- фавиконки закладок запрашиваются у Google S2 (`script.js` строка 1547), так что Google узнаёт каждый домен из закладок.

Заменить стоки свежими ключами тоже не выйдет.
Правила Unsplash и Pexels прямо запрещают приложения-обои, Pexels сейчас не выдаёт новые ключи, а Pixabay запрещает постоянный хотлинк и просит хранить картинки на своём сервере.

Главные читатели проекта — работодатель и техлид, вторые — студенты, которых автор менторит.
Техлид не станет ставить расширение ради портфолио, поэтому проект должен открываться по ссылке; сейчас сайт 2021 года живёт на Netlify.

### Key Decisions

**Цель и объём**

- **Главный читатель — работодатель и техлид, студенты — вторая аудитория.** Проект оценивается тем, что техлид увидит за несколько минут. Governs R29, R30, R31, R32. (session-settled: user-directed — chosen over a public product for many users and a teaching example first: the project exists to present the author as a future hire, and students come second.)
- **Сначала переносим всё, что есть, новые идеи — после.** Governs R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12, R13, R14, R15, R16, R17, R18. (session-settled: user-directed — chosen over adding new features during the rewrite: the author wants the complete port first and new ideas on top of it.)
- **Веб-демо из того же кода.** Governs R29. (session-settled: user-approved — chosen over an extension-only project and a web demo in a later stage: a tech lead opens a link but will not install an extension to look at a portfolio piece.)
- **Тот же макет, свежий визуал на дизайн-токенах.** Governs R27, R28. (session-settled: user-approved — chosen over a 1:1 visual port and a new Figma design first: the first version must not look like 2021, and the port must not wait for a design phase.)
- **Данные из localStorage версии 2021 года не переносим.** Задачи и закладки, сохранённые на старом сайте, в новую версию не попадают. (session-settled: user-approved — chosen over migrating the 2021 localStorage keys: the old site is a course demo, and its index-suffixed keys are not worth a migration.)
- **Монетизации нет.** (session-settled: user-approved — chosen over ads or a paid tier: Open-Meteo is free only for non-commercial use.)

**Архитектура и стек**

- **React и TypeScript.** (session-settled: user-directed — chosen over another framework, Vue or Angular, and a full-stack project with accounts: React with TypeScript is the most common stack in frontend openings and matches the author's current work stack.)
- **Монорепозиторий «ядро и оболочки» на npm:** ядро на чистом TypeScript, UI-кит на токенах, тонкие оболочки (расширение на WXT и веб на Vite) и конвейер фонов на той же схеме данных. Governs R8, R9, R19, R25, R29, R32. (session-settled: user-approved — chosen over option A, a single WXT app with a second web config, and option C, a widget platform with per-widget manifests: the boundaries are visible to a tech lead in minutes and the core is testable without a browser, while C delays the start.)
- **Общий стек:** WXT, React 19 и TypeScript в строгом режиме, Tailwind v4 и shadcn/ui, Zustand и TanStack Query, схемы на zod, IndexedDB для файлов, i18n-библиотека с переключением языка на лету, погода из Open-Meteo с иконками Meteocons, Vitest и Playwright, GitHub Actions, npm. Governs R6, R13, R17, R19, R24, R32, R33. (session-settled: user-approved — chosen over pnpm and over dropping Playwright: AMO rebuilds submitted sources with npm, and Playwright is the only layer that tests the built extension.)

Ядро не знает, где оно запущено; всё, что зависит от платформы, приходит через оболочку.

```mermaid
flowchart TB
  core["Ядро: настройки и миграции, модель фото с подписью, источники данных"]
  ui["UI-кит на дизайн-токенах"]
  ext["Оболочка-расширение: WXT, Chrome и Firefox MV3"]
  web["Оболочка-веб: веб-демо на Vite"]
  commons["Wikimedia Commons"]
  pipeline["Конвейер: GitHub Actions раз в сутки"]
  feed["Лента JSON на GitHub Pages"]
  core --> ext
  core --> web
  ui --> ext
  ui --> web
  core -->|схема ленты| pipeline
  commons --> pipeline
  pipeline --> feed
  feed --> ext
  feed --> web
```

**Контент и данные**

- **Фоны только из открытых источников через ежедневный конвейер; коммерческих стоков и своего сервера нет.** Governs R7, R8, R9, R10, R11, R12, R23. (session-settled: user-approved — chosen over keeping a Cloudflare Worker gateway and over asking Unsplash for written permission: Unsplash and Pexels rules forbid wallpaper apps, Pixabay wants its images served from the developer's own server, and a gateway would see users' IP addresses.)
- **Плеер по умолчанию предлагает добавить свою музыку с компьютера, а стартовый плейлист — 3–5 свободных треков.** Governs R13, R14, R16. (session-settled: user-directed — chosen over a bundled playlist as the main flow, own files only, no player until Spotify, and generated ambient sound: the five 2021 MP3 files cannot ship, and the author asked for local music as the default offer.)
- **Настройки синхронизируются, задачи и закладки хранятся локально.** Governs R24. (session-settled: user-approved — chosen over syncing everything: browser sync allows 8 KB per item, and a Tabliss user hit that limit at 86 todos.)
- **Фавиконки берутся с самого сайта во всех сборках: без Google и без разрешения `favicon` в Chrome.** Governs R5. (session-settled: user-approved — chosen over Google's S2 service and over Chrome's `_favicon` API: S2 received every bookmarked domain, and `_favicon` needs a permission with the install warning "Read the icons of the websites you visit" and likely returns a generic globe for unknown sites, so the letter fallback would never show.)
- **Веб-демо, лента и версия 2021 года живут на GitHub Pages этого репозитория.** Сайт собирает GitHub Actions, а ветка `gh-pages` не меняется. Governs R8, R29, R36. (session-settled: user-approved — chosen over a separate feed repository with the demo on Netlify: one address keeps the demo, the feed and the 2021 version together, while the `gh-pages` branch stays unchanged.)

**Поведение интерфейса**

- **Открытые вкладки работают как одна.** Governs R38, R39. (session-settled: user-approved — chosen over independent tabs: every Ctrl+T opens another copy of the app, and a stale tab would silently overwrite tasks or bookmarks added in another one.)
- **Город выбирается из подсказок с регионом и страной.** Governs R41. (session-settled: user-approved — chosen over taking the first geocoding match as the 2021 version did: Open-Meteo maps «Минск» to the village Minskoye and finds no «Москва» when searched in English.)
- **Базовая доступность входит в этап переноса.** Governs R42. (session-settled: user-approved — chosen over leaving accessibility out of this stage as the brainstorm did: the 2021 controls were clickable divs unreachable from the keyboard, and adding access later means reworking every widget.)

**Процесс и следующие этапы**

- **Каждый этап — своя ветка от main, и работа уходит через PR с описанием решений.** (session-settled: user-approved — chosen over working directly in main: the PR history explains decisions to a tech lead and doubles as teaching material.)
- **Коммит каждого этапа автор согласует заранее, пуш — только по его просьбе.** (session-settled: user-directed — chosen over committing and pushing at the agent's discretion: the author reviews every stage before it lands.)
- **Код 2021 года уходит из main под тег `legacy-2021`.** Governs R34, R36. (session-settled: user-approved — chosen over keeping the 2021 code next to the new code: the tag and the `gh-pages` build keep the before-and-after story available.)
- **План на русском, README и ADR на английском.** Governs R30, R31. (session-settled: user-approved — chosen over one language for all documents: the plan is the author's working document, while README and ADRs are written for tech leads.)
- **В магазины выходим только по команде автора.** (session-settled: user-directed — chosen over publishing right after the port, after the slider stage or after all stages: the author decides when the project goes to store review.)
- **Spotify — отдельный этап: полный вход для автора и до пяти аккаунтов, Embed и кнопка «Открыть в Spotify» для всех.** (session-settled: user-approved — chosen over adding a bring-your-own Client ID mode, Embed only, and deciding at the Spotify stage: since 2026-12-08 an individual developer gets only Spotify's Personal tier, the app owner plus up to five users, and the owner needs Premium.)
- **Старые ключи автор отзывает сразу, не дожидаясь переноса.** Governs R37. (session-settled: user-approved — chosen over revoking them after the port ships: the keys are public in the repository history, and the accepted cost is that the 2021 build loses weather and its Unsplash and Flickr backgrounds.)

### Requirements

**Функции версии 2021 года**

- R1. Часы, дата и приветствие по времени суток с именем, которое пользователь вводит и правит на месте, работают как в версии 2021 года.
- R2. Цитата берётся из встроенного набора на языке интерфейса (88 цитат на английском, 82 на русском), появляется с эффектом печати и меняется по кнопке.
- R3. Список задач разделяет активные и выполненные, показывает счётчики и очищает все задачи или только выполненные.
- R4. Закладка хранит название и адрес, и сохраняются только адреса со схемой `http:` или `https:`.
- R5. Фавиконка закладки во всех сборках берётся с самого сайта, а без иконки рисуется первая буква названия; внешние сервисы фавиконок и разрешение `favicon` не используются.
- R6. Панель настроек переключает язык EN/RU без перезагрузки, показывает и скрывает каждый из семи виджетов (Time, Date, Greeting, Quote, Weather, Audio, Todolist) и выбирает источник фона.

**Фоны**

- R7. Фон из ленты и встроенного набора соответствует времени суток (утро, день, вечер, ночь); свои фото и фото по тегам от него не зависят, а стрелки листают текущий набор вперёд и назад.
- R8. Основной источник фонов — лента пейзажей Wikimedia Commons, которую раз в сутки собирает GitHub Actions и публикует статическим JSON на GitHub Pages.
- R9. Каждое фото третьих лиц — из ленты, встроенного набора или Openverse — показывается с автором, лицензией со ссылкой и ссылкой на страницу источника; такое фото без этих данных не попадает ни в ленту, ни на экран.
- R10. Когда лента недоступна, фон берётся из последней загруженной ленты, а если её нет — из набора, встроенного в сборку.
- R11. Пользователь добавляет свои фото: они хранятся только в его браузере и подписаны «Ваше фото».
- R12. По тегам, которые задал пользователь, фон ищется в Openverse, и рядом с подписью по R9 стоит отметка, что фото найдено через Openverse.
- R43. Если фото не загрузилось, например нет сети или файл удалён, вкладка показывает другое фото, а в крайнем случае — фото из встроенного набора.

**Музыка**

- R13. Плеер по умолчанию предлагает добавить свою музыку с компьютера: файлы добавляются кнопкой или перетаскиванием, копируются в хранилище браузера и переживают перезапуск.
- R14. Сразу после установки в плеере есть стартовый плейлист из 3–5 треков под CC0 или CC BY, и плеер показывает автора и лицензию трека.
- R15. Плеер сохраняет возможности версии 2021 года: плейлист, перемотку, громкость, выключение звука и память позиции.
- R16. Плеер показывает, сколько места занимают свои треки, и даёт их удалить.
- R39. Музыка играет только в одной вкладке: запуск в другой вкладке ставит первую на паузу.

**Погода**

- R17. Погода для города, который ввёл пользователь, приходит из Open-Meteo без ключа: температура, описание, ветер и влажность на языке интерфейса.
- R18. Рядом с погодой стоит подпись «Weather data by Open-Meteo.com» со ссылкой на сайт.
- R41. Город выбирается из подсказок с регионом и страной, и ввод кириллицей находит город при любом языке интерфейса.

**Расширение для Chrome и Firefox**

- R19. Из одной кодовой базы собираются расширения Manifest V3 для Chrome и Firefox, которые заменяют страницу новой вкладки.
- R20. Сборка для Firefox выполняет требования AMO к новым MV3-расширениям: постоянный ID в `browser_specific_settings.gecko.id` и объявленные `data_collection_permissions`.
- R21. Расширение запрашивает только те разрешения, без которых не работает функция этого этапа.
- R22. Весь код, шрифты и иконки входят в пакет: удалённого кода нет, а Google Fonts больше не загружаются.
- R23. Секретов нет ни в репозитории, ни в пакете: все функции этого этапа работают без ключей API.

**Хранение данных**

- R24. Настройки хранятся в `storage.sync` и синхронизируются между устройствами одного браузера; задачи, закладки и кэш лежат в локальном хранилище расширения, а файлы — в IndexedDB.
- R25. У сохранённых данных есть номер версии схемы, и каждое изменение схемы приходит вместе с миграцией и тестом на прежний формат.
- R26. Если браузер не даёт IndexedDB, как Firefox в режиме постоянного приватного просмотра, свои фото и треки работают до закрытия вкладки, и интерфейс говорит об этом.
- R38. Открытые новые вкладки работают как одна: изменение в одной сразу видно в остальных, и вкладки не затирают задачи, закладки и настройки друг друга.
- R40. Старая версия расширения не перезаписывает данные, сохранённые более новой версией, а повреждённые данные не исчезают молча.

**Вид**

- R27. Раскладка повторяет версию 2021 года, а визуал новый: цвета, типографика, отступы, радиусы и тени берутся из дизайн-токенов.
- R28. Текст виджетов читается поверх любого фона.
- R42. Страницей можно пользоваться с клавиатуры: фокус всегда виден, Escape закрывает панели, а при включённом «уменьшении движения» анимации и печать цитаты выключены.

**Веб-демо**

- R29. Веб-демо собирается из того же кода и открывается по ссылке без установки; возможности, которых у веб-страницы нет (подмена новой вкладки, `storage.sync`), там отключены или заменены.
- R44. Веб-демо работает на экранах шириной от 360 px в свежих Chrome, Firefox и Safari.

**Репозиторий как витрина**

- R30. README на английском за пару минут объясняет проект техлиду: ссылка на веб-демо, схема архитектуры, команды сборки и тестов.
- R31. Ключевые решения записаны короткими ADR на английском: сборщик, архитектура, хранение данных, источники фонов и лицензии музыки.
- R32. CI на каждом PR проверяет типы, линтер и юнит-тесты и прогоняет E2E на Playwright на собранном расширении в Chromium и на веб-демо.
- R33. Обе сборки воспроизводятся из чистого клона: npm с lockfile, зафиксированные версии зависимостей, LF в текстовых файлах и никаких `.env` в исходниках.

**Репозиторий и история**

- R34. Код 2021 года остаётся доступен под тегом `legacy-2021`, а из main уходят папка `momentum/` и правило `momentum` в `.gitignore` (строка 107), которое скрывает любой новый файл в папке с таким именем.
- R35. До первого слияния в main автор проверяет, из какой ветки Netlify собирает сайт, чтобы слияние не заменило текущую страницу без его ведома.
- R36. Ветки `gh-pages` и `momentum` не меняются, и собранная версия 2021 года остаётся в `gh-pages` как «до».
- R37. Автор отзывает в кабинетах OpenWeather, Unsplash и Flickr ключи, которые остались в истории репозитория.

### Key Flows

- F1. Первая новая вкладка после установки
  - **Trigger:** пользователь установил расширение и открыл новую вкладку.
  - **Steps:** браузер один раз спрашивает, оставить ли подмену новой вкладки; вкладка сразу показывает часы, приветствие и фон из встроенного набора, а ленту и погоду загружает в фоне.
  - **Outcome:** все виджеты на месте, а следующие вкладки открываются без вопросов браузера.
  - **Covered by:** R1, R10, R17, R19
- F2. Ежедневная сборка ленты
  - **Trigger:** расписание GitHub Actions раз в сутки или ручной запуск.
  - **Steps:** конвейер отбирает пейзажи Wikimedia Commons по категориям и разрешению; берёт автора и лицензию из метаданных файла; отбрасывает фото без них; проверяет ленту схемой из ядра; публикует JSON на GitHub Pages.
  - **Outcome:** клиенты получают новую ленту, а при сбое конвейера остаётся вчерашняя.
  - **Covered by:** R7, R8, R9, R10
- F3. Своя музыка
  - **Trigger:** пользователь нажимает «Добавить музыку» или перетаскивает файлы на плеер.
  - **Steps:** файлы копируются в IndexedDB и появляются в плейлисте; плеер пересчитывает занятое место.
  - **Outcome:** треки играют и после перезапуска браузера.
  - **Covered by:** R13, R15, R16, R26

### Acceptance Examples

- AE1. Первый запуск без сети
  - **Covers:** R10
  - **Given:** лента ни разу не загружалась, сети нет.
  - **When:** пользователь открывает новую вкладку.
  - **Then:** фон берётся из встроенного набора, а остальные виджеты работают.
- AE2. Фото без подписи
  - **Covers:** R9
  - **Given:** у файла Wikimedia Commons в метаданных нет автора или лицензии.
  - **When:** конвейер собирает ленту.
  - **Then:** файл в ленту не попадает, а клиент, получивший такую запись, её не показывает.
- AE3. Теги без результата
  - **Covers:** R12
  - **Given:** пользователь задал теги.
  - **When:** Openverse ничего не нашёл или отказал по лимиту запросов.
  - **Then:** фон берётся из ленты, а в настройках видно, что поиск по тегам не дал результата.
- AE4. Опасный адрес закладки
  - **Covers:** R4
  - **Given:** пользователь вводит в закладку адрес `javascript:alert(1)`.
  - **When:** он сохраняет закладку.
  - **Then:** закладка не создаётся, а поле показывает ошибку.
- AE5. Приватный режим Firefox
  - **Covers:** R26
  - **Given:** Firefox работает в режиме постоянного приватного просмотра.
  - **When:** пользователь добавляет свои треки.
  - **Then:** треки играют до закрытия вкладки, а плеер объясняет, почему они не сохранятся.
- AE6. Закладки и настройки в веб-демо
  - **Covers:** R5, R24, R29
  - **Given:** веб-демо открыто в обычном браузере.
  - **When:** пользователь добавляет закладку и меняет настройки.
  - **Then:** фавиконка берётся с сайта или заменяется буквой, а настройки хранятся только в этом браузере.
- AE7. Лента в кэше, сети нет
  - **Covers:** R10, R43
  - **Given:** лента загружена вчера, а сегодня сети нет.
  - **When:** пользователь открывает новую вкладку.
  - **Then:** фото из ленты не загружается, и через несколько секунд вкладка показывает фото из встроенного набора с подписью; стрелки работают.
- AE8. Город кириллицей при английском интерфейсе
  - **Covers:** R41
  - **Given:** интерфейс на английском.
  - **When:** пользователь вводит «Минск».
  - **Then:** первая подсказка — «Минск, Беларусь», а не деревня Minskoye.
- AE9. Неоднозначное название города
  - **Covers:** R41
  - **Given:** пользователь меняет город.
  - **When:** он вводит `Brest`.
  - **Then:** подсказки показывают Брест в Беларуси и Брест во Франции с регионом, и погода приходит для выбранного места.
- AE10. Файл брошен мимо плеера
  - **Covers:** R13
  - **Given:** открыта новая вкладка.
  - **When:** пользователь бросает файл на фон, а не на плеер.
  - **Then:** страница остаётся на месте; аудиофайл добавляется в плеер, а файл другого типа отклоняется с сообщением.
- AE11. Адрес закладки без схемы
  - **Covers:** R4
  - **Given:** пользователь добавляет закладку.
  - **When:** он вводит адрес `google.com`.
  - **Then:** закладка сохраняется как `https://google.com/` и открывает сайт.
- AE12. Две вкладки правят задачи
  - **Covers:** R38
  - **Given:** открыты вкладки A и B.
  - **When:** в A пользователь добавляет задачу, а в B удаляет другую.
  - **Then:** обе правки видны в обеих вкладках и сохраняются после перезагрузки.
- AE13. Данные новой версии на старом устройстве
  - **Covers:** R40
  - **Given:** на одном устройстве расширение обновилось, и настройки синхронизировались в новой схеме.
  - **When:** второе устройство со старой версией открывает новую вкладку.
  - **Then:** оно не перезаписывает настройки и просит обновить расширение.

### Success Criteria

- Каждая функция из R1–R18, R38, R39 и R41–R44 проходит ручной чек-лист в Chrome, Firefox и веб-демо, и ни одна функция версии 2021 года не потеряна.
- `web-ext lint` проходит на сборке для Firefox без ошибок, а сборка для Chrome загружается на странице `chrome://extensions` без ошибок и предупреждений.
- Техлид, который впервые открыл репозиторий, находит по README демо, схему архитектуры и ADR и собирает обе сборки без вопросов к автору.
- Playwright проходит сценарий с двумя вкладками и проверку axe без нарушений на расширении в Chromium и на веб-демо.
- Веб-демо на экране 360 px и в Safari открывается без горизонтальной прокрутки, а все элементы управления достижимы клавишей Tab.

### Scope Boundaries

**Не входит в этот план**

- Слайдер, новые источники фонов, избранное и история — область «Фоны и слайдер».
- Публичное имя, иконки, политика конфиденциальности, листинги и отправка в Chrome Web Store, AMO и Edge — область «Готовность к магазинам».
- Вход в Spotify и Spotify Embed — область «Spotify».
- Установка веб-демо на телефон как приложения — область «Телефон».
- Погода по геолокации: в Chrome разрешение `geolocation` нельзя сделать необязательным, и оно добавляет предупреждение при установке.
- Музыка в фоне после ухода со страницы новой вкладки: в версии 2021 года её тоже не было.

**Рассмотрено и не строим**

- Повтор записи, которую отклонил `storage.sync`: поля ограничены по длине, а запись идёт только по действию пользователя, поэтому квоты недостижимы. Пересмотреть, если в консоли появятся ошибки квоты.
- Лимит числа задач и закладок: записи по одной в `storage.local` с `unlimitedStorage` в квоту не упираются. Пересмотреть, если список из сотен задач начнёт тормозить.
- Отмена «Очистить всё»: от случайного нажатия защищает двухшаговое меню 2021 года. Пересмотреть, если пользователи будут терять задачи.
- Поиск дубликатов среди своих файлов: дубликат виден в списке и удаляется вручную. Пересмотреть, если дубликаты станут частыми.
- Защита расписания ленты от выключения после 60 дней без активности: клиенты работают на последней ленте, а расписание включается одним кликом. Пересмотреть, если простой ленты останется незамеченным.
- Свои копии фото на Pages: мягкого лимита Pages в 100 GB трафика в месяц хватит лишь на очень маленькую аудиторию.
- Пример данных в веб-демо: демо начинается как после установки, с пометкой о демо. Пересмотреть, если техлиды будут видеть пустой экран и уходить.
- Плейсхолдеры BlurHash и LQIP: пока фон грузится, виден цвет из токенов, а мгновенная отрисовка из кэша относится к области «Фоны и слайдер».
- Запросы иконок без cookie сайта: атрибут `crossorigin` убрал бы cookie, но большинство сайтов не отдают CORS-заголовков, и иконки пропали бы. Поток записан в Data Flows. Пересмотреть, если появится способ загрузить иконку без cookie и без CORS.
- Скрытие UUID установки Firefox в заголовке `Origin`: расширение не может его изменить (bug 1405971), поэтому поток записан в Data Flows и README. Пересмотреть, когда Mozilla закроет баг.
- Многослойная проверка импортируемых фото и треков — сигнатуры байтов, предел пикселей, обязательное перекодирование: файл не покидает браузер, а сбой пользователь видит сразу. Пересмотреть, если импорт обычных фото начнёт ронять вкладку.
- Повторная публикация прежней ленты при сбое конвейера: установленные копии держат последнюю валидную ленту, а упавший запуск сообщает автору. Пересмотреть, если лента начнёт пропадать с сайта на несколько дней.

**Вне идентичности проекта**

- Монетизация: реклама и платные функции.
- Коммерческие стоки (Unsplash, Pexels, Pixabay, Flickr) и свой сервер-прокси.
- Safari: нужна подписка Apple Developer Program за $99 в год.
- Opera: она блокирует подмену новой вкладки.
- Firefox для Android: он не поддерживает подмену новой вкладки.

<!-- ce-section: work-relationships -->
### How This Work Fits Together

Этот план покрывает перенос: фундамент репозитория и паритет функций версии 2021 года.
Разбивка ниже — текущее понимание, а не утверждённая дорожная карта; каждую область планируем отдельно, когда до неё дойдёт очередь.

- Фоны и слайдер: музейные коллекции (The Met, Cleveland Museum of Art, Rijksmuseum), NASA, избранное и история, автосмена, переходы на View Transitions, эффект Кена Бёрнса, предзагрузка следующего фото, мгновенная первая отрисовка из кэша.
  - Depends on: лента, модель фото с подписью и схема данных из этого плана.
- Готовность к магазинам: публичное имя (название «Momentum» занято оригиналом), иконки и скриншоты, политика конфиденциальности, вкладка Privacy practices в Chrome Web Store и `data_collection_permissions` в AMO, сборка, которую ревьюер AMO повторит из исходников, автоматические E2E для сборки Firefox через WebDriver BiDi, релиз по тегу. Отправка в магазины — только по команде автора.
  - Depends on: перенос из этого плана.
  - Can proceed independently of: фоны и слайдер.
- Spotify: вход по OAuth PKCE для автора и до пяти аккаунтов, Embed и кнопка «Открыть в Spotify» для всех.
  - Depends on: спайк о том, примет ли Spotify redirect URI расширения в Chrome (`https://<id>.chromiumapp.org/`) и в Firefox, и о том, пропустят ли ревьюеры AMO удалённый iframe Embed.
  - Still to decide: идёт ли этап до первой публикации или после неё, ведь вход в Spotify сам по себе требует политики конфиденциальности в Chrome Web Store.
- Телефон: веб-демо ставится на главный экран Android и iPhone как приложение. Для этого нужны описание приложения (web app manifest) и своя иконка. Расширением на телефоне Momentum не станет: Chrome там расширений не поддерживает, а Firefox для Android не подменяет новую вкладку. Задачи и настройки на телефоне будут свои, без синхронизации с компьютером.
  - Depends on: все четыре PR этого плана; раньше автор решил не начинать.
  - Can proceed independently of: фоны и слайдер, Spotify.
  - Still to decide: нужна ли работа без сети; рисовать иконку здесь или взять её из области «Готовность к магазинам».
- Новые идеи: список автора и кандидаты — платформа виджетов (вариант C), веб-поиск через `search` API браузера, часто посещаемые сайты, музыка в фоне, синхронизация между браузерами.
  - Depends on: перенос из этого плана.

### Dependencies / Assumptions

- Open-Meteo бесплатен только для некоммерческого использования: меньше 10 000 запросов в день, 5 000 в час и 600 в минуту. Прямые запросы из браузера считаются по IP, так что у каждого пользователя свой лимит. То, что бесплатное расширение без рекламы считается некоммерческим, — вывод из примеров в условиях Open-Meteo: прямо там это не сказано.
- Wikimedia допускает такой конвейер, если он соблюдает Robot policy и API Usage Guidelines. Миниатюры отдаются только стандартной ширины, например 1280, 1920 или 3840: на другие ширины сервер отвечает 400.
- Условия GitHub разрешают Actions собирать и публиковать ленту, но не работать CDN или бэкендом. GitHub Pages отдаёт файлы с `Access-Control-Allow-Origin: *`, поэтому ленте не нужны host permissions.
- Openverse без ключа даёт 100 запросов в минуту и 1 000 в день (цифры из заголовков ответа, не из документации) и не больше 240 результатов на запрос. Выдача шумная: попадаются картины, птицы и превью шириной 960 px. Поэтому основной источник — лента по R8, а теги дополняют её.
- Chrome при первом показе подменённой вкладки спрашивает «Change back to Google?» или «Did you mean to change this page?», и ответ «Change it back» отключает расширение; на Linux этого диалога нет.
- С Chrome 138 внизу подменённой вкладки стоит футер Chrome. Расширение не может его убрать, поэтому важные элементы не ставим вплотную к нижнему краю.
- `storage.sync` вмещает 102 400 байт, не больше 8 192 байт на запись и 512 записей. В Firefox синхронизация требует `gecko.id` и включённых дополнений в Firefox Sync, а на Android не работает.
- В Firefox в режиме постоянного приватного просмотра IndexedDB на страницах расширения не работает (bug 1893821), а `storage.local` работает.
- WXT 0.21 — версия 0.x, и между минорными релизами бывают ломающие изменения; Firefox он по умолчанию собирает как MV2.
- Playwright запускает расширения только в Chromium, поэтому сборку для Firefox проверяют `web-ext` и ручной чек-лист.
- Ревьюер AMO по умолчанию пересобирает исходники на Ubuntu 24.04 ARM64 с Node 24.14.0 и npm 11.9.0 и сравнивает результат с пакетом. Найдёт ли автосборщик AMO результат WXT в скрытой папке `.output/`, не проверено.
- Музыка играет, пока открыта страница новой вкладки: переход на сайт в той же вкладке её останавливает.

### Outstanding Questions

**Resolve Before Planning**

- Нет.

**Deferred to Planning**

Все вопросы решены в Planning Contract:

- i18n-библиотека — KTD8.
- Стартовые треки и их место в плейлисте — KTD19; конкретные треки выбирает U20.
- Где живёт веб-демо — Key Decision о хостинге и KTD12.
- Состав ленты и плейсхолдеры — KTD13 и KTD15. Производных от фото под CC BY-SA нет, потому что плейсхолдеров на этом этапе нет.
- Миниатюры напрямую или свои копии — напрямую, KTD14.
- Фильтры Openverse — KTD17.
- Когда отзывать старые ключи — сразу, Key Decision о ключах.
- Лимиты задач и закладок — число не ограничено, длина ограничена: KTD5 и «Рассмотрено и не строим».
- Город по умолчанию — Минск, KTD20.
- Проверка Firefox в CI — KTD22.

### Sources

**Код 2021 года**

- `momentum/#src/js/files/script.js` — вся логика; ключи API на строках 382–384, 919 и 934–940, фавиконки Google S2 на строке 1547.
- `momentum/#src/_header.html` и `momentum/#src/_footer.html` — раскладка виджетов и панель настроек, семь переключателей на строках 25–31 файла `_footer.html`.
- `momentum/#src/js/libs/playList.js` — пять треков плеера.
- `momentum/#src/json/data.json` и `momentum/#src/json/dataru.json` — цитаты.
- `momentum/package.json` и `momentum/gulpfile.js` — сборка на Gulp 4.
- `.gitignore` строка 107 — правило `momentum`.

**Браузеры и сборка**

- WXT: https://wxt.dev — выбран вместо Plasmo (заброшен с мая 2025), CRXJS (ориентирован на Chrome) и Extension.js (телеметрия включена по умолчанию).
- Chrome storage API: https://developer.chrome.com/docs/extensions/reference/api/storage
- Chrome permissions, таблица разрешений, которые не могут быть необязательными: https://developer.chrome.com/docs/extensions/reference/api/permissions
- Диалог Chrome о подмене новой вкладки, исходник стабильной версии M160: https://chromium.googlesource.com/chromium/src/+/refs/branch-heads/8195/chrome/browser/ui/extensions/extension_settings_overridden_dialog.cc
- Футер Chrome на подменённой вкладке: https://groups.google.com/a/chromium.org/g/chromium-extensions/c/DNj1B3vywr0
- Firefox `browser_specific_settings`: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings
- Firefox built-in data consent: https://extensionworkshop.com/documentation/develop/firefox-builtin-data-consent/
- AMO source code submission: https://extensionworkshop.com/documentation/publish/source-code-submission/
- Firefox desktop и Android: https://extensionworkshop.com/documentation/develop/differences-between-desktop-and-android-extensions/
- IndexedDB в постоянном приватном режиме Firefox: https://bugzilla.mozilla.org/show_bug.cgi?id=1893821
- Chrome на телефоне без расширений, ответ команды Chrome от 2026-10-08: https://groups.google.com/a/chromium.org/g/chromium-extensions/c/tCUm3kceybk
- Установка веб-приложения на телефон: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable

**Фоны**

- Unsplash API Guidelines, запрет приложений-обоев: https://help.unsplash.com/en/articles/2511245-unsplash-api-guidelines
- Pexels API: https://www.pexels.com/api/
- Pixabay API: https://pixabay.com/api/docs/
- Wikimedia Robot policy: https://wikitech.wikimedia.org/wiki/Robot_policy
- Wikimedia Foundation API Usage Guidelines: https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_API_Usage_Guidelines
- Стандартные ширины миниатюр: https://www.mediawiki.org/wiki/Common_thumbnail_sizes
- Повторное использование файлов Commons: https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia/technical
- Openverse Terms of Service: https://docs.openverse.org/terms_of_service.html
- GitHub Terms for Additional Products and Features: https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features

**Погода**

- Условия и лицензия Open-Meteo: https://open-meteo.com/en/terms и https://open-meteo.com/en/licence
- Meteocons (MIT): https://github.com/basmilius/meteocons

**Spotify и магазины**

- Изменения Spotify for Developers от 2026-12-08: https://developer.spotify.com/blog/2026-12-08-updates-to-spotify-for-developers
- Уровни доступа Spotify: https://developer.spotify.com/personal/documentation/web-api/concepts/access-tiers
- Chrome Web Store, политика по данным пользователей: https://developer.chrome.com/docs/webstore/program-policies/user-data-faq
- Chrome Web Store, публикация и лимит расширений: https://developer.chrome.com/docs/webstore/publish

**Аналоги**

- Bonjourr (https://github.com/victrme/Bonjourr), Tabliss (https://github.com/joelshepherd/tabliss, лимит синхронизации в issue #749), Mue (https://github.com/mue/mue) и WindoM (https://github.com/WindoM-app/windom) — опыт хранения данных, публикации и интеграции со Spotify.

---

## Planning Contract

### Key Technical Decisions

**Репозиторий и сборка**

- KTD1. **Рабочая область npm из шести пакетов: `packages/core`, `packages/ui`, `packages/app`, `packages/feed-pipeline`, `apps/extension` и `apps/web`.** Реализует Key Decision о монорепозитории (R8, R9, R19, R25, R29, R32). (session-settled: user-approved — chosen over a single WXT app with a second web config and over a widget platform with per-widget manifests: the boundaries are visible to a tech lead in minutes and the core is testable without a browser.)
  - Ядро — чистый TypeScript без React, DOM и API браузера, поэтому его тесты идут в Node. `packages/app` хранит React-виджеты и раскладку, общие для обеих оболочек, а оболочки подключают адаптеры платформы, точку входа и свои вставки в раскладку.
  - Пакеты экспортируют исходники TypeScript напрямую, без своей сборки, и открывают подпути `@momentum/core/testing` и `@momentum/core/feed`.
  - Внутри пакетов импорты относительные. Алиас `@` есть только у оболочек: WXT и Vite применяют его глобально, и импорт `@/...` из пакета ушёл бы в папку оболочки.
  - Слои охраняют три правила, и каждое один раз доказано на подложенном нарушении:
    - tsconfig ядра без библиотеки DOM;
    - `no-restricted-imports` в каждом пакете: ядро не импортирует React и другие пакеты, `ui` не импортирует `app`, `app` не импортирует оболочки;
    - `no-restricted-globals` в ядре для `window`, `document`, `localStorage`, `browser` и `chrome`.
  - Схему проверяет U24 до того, как в пакетах появится код. Если WXT не примет исходники TypeScript, запасной путь — условие `development` в `exports` или сборка пакетов через `tsc`.
- KTD2. **Сборка воспроизводится из чистого клона на Windows и в Ubuntu.** (R33)
  - Node 24 записан в `.nvmrc` и `engines`, npm 11 — в `packageManager`, версии зависимостей точные, lockfile лежит в репозитории, `.gitattributes` держит LF, а файлов `.env` нет.
  - Скрипты npm не используют синтаксис конкретной оболочки, потому что на Windows, где работает автор, npm запускает их через `cmd.exe`. Всё, что сложнее одной команды, — скрипты на Node в `scripts/`.
  - Install-скрипты зависимостей выключены везде (`ignore-scripts=true` в `.npmrc`): машина автора хранит доступ к main, а main публикует ленту и демо для всех установок. Пакет, которому без своего скрипта не работать, U24 записывает вместе с явной командой.
  - CI ставит зависимости с нуля через `npm ci` на чистом checkout и собирает обе цели; это и есть проверка R33. Повтор сборки в окружении ревьюера AMO — ARM64, Node 24.14.0, npm 11.9.0 — вместе с архивом исходников и скриптом `build-for-amo` относится к области «Готовность к магазинам».
- KTD3. **Манифест MV3 для обоих браузеров: разрешения `storage` и `unlimitedStorage`, без host permissions и со строгой CSP.** (R19, R20, R21, R22)
  - WXT по умолчанию собирает Firefox как MV2, поэтому `manifestVersion: 3` задан явно.
  - Firefox: `gecko.id` — `momentum@constantinetu.github.io`; до первой отправки в AMO его можно сменить без последствий. `strict_min_version` — `140.0`: с этой версии Firefox поддерживает `data_collection_permissions`, и это же текущий ESR.
  - Категории данных выводятся из таблицы Data Flows: в `required` стоят `locationInfo` и `searchTerms`. Они обязательные, потому что первая вкладка сразу загружает погоду (F1). Вариант с `optional` и запросом при первом вводе города решает область «Готовность к магазинам».
  - `unlimitedStorage` нужен R13: без него IndexedDB работает в режиме best-effort, и браузер может удалить треки при нехватке места. Chrome не показывает для него предупреждения. Firefox, возможно, показывает при установке строку «Store unlimited amount of client-side data» (Bug 1630413 предлагает её убрать); U6 это проверяет, а README объясняет, зачем нужно разрешение.
  - CSP страницы новой вкладки задана явно: скрипты только свои, `object-src 'none'`, `base-uri 'none'`, а `connect-src` перечисляет хосты из Data Flows. Веб-демо получает ту же политику через `<meta http-equiv>`, потому что GitHub Pages не отдаёт своих заголовков. Обе оболочки ставят `<meta name="referrer" content="no-referrer">`.
  - Строгая политика действует в релизных сборках без изменений. Режимы разработки добавляют в `connect-src` только свои локальные адреса: режим `serve` в WXT — адрес dev-сервера по `http://` и `ws://`, сборка `e2e` — локальный сервер ленты, если он понадобится по KTD22. Мета-тег CSP веб-демо добавляет в production-сборку плагин Vite с `apply: 'build'`, поэтому горячая перезагрузка в dev работает.
  - В манифесте нет `web_accessible_resources`, `externally_connectable`, `content_scripts` и фонового скрипта.
  - Zod подключается только через `packages/core/src/zod.ts`, который включает режим `jitless`, а прямой импорт `zod` запрещён линтером. Без этого первый `z.object()` вызывает `new Function`, и CSP расширения записывает ошибку на `chrome://extensions`.
  - WXT только предупреждает об отсутствии `gecko.id` и `data_collection_permissions`, поэтому манифесты проверяет отдельный скрипт (U26).

**Хранение и вкладки**

- KTD4. **Ядро описывает порт хранилища с одним контрактом для всех адаптеров.** (R24, R29, R38)
  - Порт: чтение нескольких ключей, перечисление по префиксу, запись, удаление и событие изменений с пачкой ключей. В расширении перечисление идёт через `get(null)`, потому что `getKeys()` в Firefox есть только с версии 143.
  - Событие идемпотентно: стор применяет пришедшее значение как есть, поэтому эхо собственной записи ничего не меняет. Это сглаживает разницу оболочек: `storage.onChanged` приходит и во вкладку, которая пишет, а событие `storage` — нет.
  - Удаление ключа означает значение по умолчанию. Событие `storage` с `key === null` (кто-то на том же адресе вызвал `localStorage.clear()`) означает полное перечитывание.
  - Расширение реализует порт через `browser.storage` и `storage.onChanged`. Веб-демо кладёт обе области в `localStorage` как JSON под префиксом `momentum:v1:`, поэтому не видит ключи версии 2021 года на том же адресе.
  - Контрактные тесты лежат в `@momentum/core/testing`, и их проходят адаптер в памяти, адаптер расширения и адаптер веба.
  - Порты файлов и канала между вкладками появляются вместе с первым потребителем в U18. Часов и сети как портов нет: функции ядра получают `fetch` параметром, а тесты управляют временем фейковыми таймерами.
  - `@wxt-dev/storage` не используется: он есть только у расширения, а версии схемы нужны обеим оболочкам.
- KTD5. **Данные распределены по областям так, чтобы ни одна запись `sync` не приближалась к квотам, а в хранилище пишет только действие пользователя.** (R24, R38)
  - Значения по умолчанию и производные значения — язык из браузера, место погоды по умолчанию, запасные варианты — живут в памяти. Иначе первый запуск на втором устройстве записал бы свой язык, и по правилу «последняя запись побеждает» он затёр бы выбор пользователя на всех устройствах.
  - Поля ограничены по длине: имя — 40 символов, теги — 200, название закладки — 50, задача — 200.
  - Отложенная запись не отменяется: на blur, при размонтировании и на `pagehide` она выполняется сразу. Если хранилище отклонило запись, стор возвращает прежнее значение и показывает «не сохранено»; повтора нет (Scope Boundaries).
  - Номер фона, цитата и mute не сохраняются, как в 2021 году.

| Данные | Область | Когда пишется |
|---|---|---|
| язык, источник фона, теги Openverse | `sync`, ключ на поле | по действию пользователя, с задержкой 500 мс |
| видимость каждого из семи виджетов | `sync`, ключ на виджет | по переключению |
| имя | `sync` | по blur и Enter |
| место погоды: `id`, координаты, имя на двух языках | `sync` | при выборе подсказки |
| задачи и закладки | `local`, ключ на каждую запись с ID | по действию пользователя |
| текущий трек, позиция, громкость | `local` | позицию пишет только играющая вкладка, не чаще раза в 5 с и на `pagehide` |
| кэши ленты, погоды и Openverse, время последней проверки | `local` | после ответа сети |
| свои фото и треки с метаданными | IndexedDB | при добавлении и удалении |

- KTD6. **Каждая запись хранится как `{schema, data}`, и ядро никогда не удаляет и не переписывает запись, которую не может прочитать.** (R25, R40)
  - Записи нет — берётся значение по умолчанию из кода.
  - Схема старше текущей — чистые миграции, без часов и случайности, применяются при чтении, а новая схема записывается только со следующим изменением пользователя. Тесты проводят каждую прежнюю схему до текущей.
  - Схема новее текущей — режим «только чтение» для этой области: запись в неё отключена, а баннер просит обновить расширение. Это защищает записи, которые устройство уже получило; до их прихода действует правило «последняя запись побеждает».
  - Запись не проходит zod или её миграция упала — карантин: копия один раз уходит в `backup/<ключ>` в `local`, а значение по умолчанию живёт в памяти. Уведомление показывает только вкладка, которая записала копию; следующие чтения находят копию на месте и молчат, поэтому скрытая задача или закладка не напоминает о себе в каждой новой вкладке. Сама запись остаётся на месте, и заменяет её только следующее изменение пользователя, поэтому устаревшая вкладка не разошлёт удаление чужих данных через синхронизацию.
  - Любое изменение того, что принимает схема ключа, повышает `schema`. Это охраняет снимок JSON Schema каждого ключа вместе с его номером: тест падает, если схема изменилась, а номер остался прежним.
  - Имена ключей постоянны: переименованный ключ читает старое имя как запасное.
  - Кэши (KTD14, KTD17, KTD20) под это правило не подпадают: невалидный или чужой кэш — просто промах.
- KTD7. **Вкладки работают как одна: каждая подписана на изменения хранилища и пишет данные по одной записи.** Изменения хранилища приходят через порт (KTD4), а изменения своих файлов вкладки передают через `BroadcastChannel`; сообщения канала проверяются схемой. Задачи и закладки пишутся отдельными ключами, поэтому старая вкладка не перезаписывает чужой список своим снимком. Пришедшее значение не трогает поле, в котором пользователь сейчас печатает: оно применяется после blur, если пользователь не изменил его сам. Канал плеера оставляет играющей одну вкладку: запуск в другой ставит первую на паузу, и позицию пишет только играющая. Реализует Key Decision о вкладках (R38, R39). (session-settled: user-approved — chosen over independent tabs: every Ctrl+T opens another copy of the app, and a stale tab would silently overwrite tasks or bookmarks added in another one.)
- KTD8. **Интерфейс переводят i18next и react-i18next, а `_locales` содержит только имя и описание расширения.** Строки лежат в `packages/app/src/i18n/en.json` и `ru.json`, цитаты — в `packages/core/src/quotes/`. Кириллица в репозитории встречается только в данных: в переводах, цитатах, `_locales`, метаданных фото и треков и в тестовых данных. При первом запуске язык берётся из браузера: `ru` для любого `ru-*`, иначе `en`. `<html lang>` следует языку интерфейса. Дата и время форматируются через `Intl`: время всегда в 24-часовом формате, а дата пишется с заглавной буквы только в начале. Подпись R18 остаётся на английском в обоих языках, как её задаёт требование. (R2, R6)

**Интерфейс**

- KTD9. **Стили `packages/ui` идут слоями `tokens.css` → `theme.css` → `base.css` и `utilities.css` → `globals.css`, а примитивы используют только токены.** (R22, R27, R28)
  - В примитивах нет hex-цветов, произвольных радиусов, теней и отступов вне сетки, селекторов `data-open:` (Radix выдаёт `data-[state=open]`) и `transition-all`.
  - Вход Tailwind один и лежит в `packages/app/src/styles.css`: он подключает слои `ui` и задаёт `@source` для `packages/ui` и `packages/app`. Так `ui` ничего не знает о приложении, а обе оболочки импортируют один и тот же вход через `@tailwindcss/vite`.
  - Шрифт — один вариативный шрифт под OFL с кириллицей из пакета `@fontsource-variable`, например Inter, поэтому Google Fonts не нужны. Шрифты 2021 года не переносятся: Arial MT проприетарный, а owfont нужен только иконкам OpenWeather.
  - Текст поверх фото лежит на подложке из токенов, и тест проверяет контраст не ниже 4,5:1 для этой подложки поверх чисто белого и чисто чёрного фона.
  - ESLint запрещает `dangerouslySetInnerHTML` (`react/no-danger`).
- KTD10. **Доступность обеспечивают семантические элементы и примитивы Radix, а проверяет axe.** Кнопки и переключатели — настоящие `<button>`, `<input>` и Radix Switch, а не кликабельные `div`. Панели — Radix Dialog или Sheet: Escape закрывает их и возвращает фокус на кнопку, которая их открыла. Кольцо фокуса — токен из `base.css`, видимый на любом фоне. `prefers-reduced-motion` выключает переходы и печать цитаты. Playwright прогоняет axe на обеих сборках. Реализует Key Decision о доступности (R42). (session-settled: user-approved — chosen over leaving accessibility out of this stage as the brainstorm did: the 2021 controls were clickable divs unreachable from the keyboard, and adding access later means reworking every widget.)
- KTD11. **Различия оболочек задаёт оболочка, а не виджет.** Тип возможностей оболочки — цель ссылок, нижний отступ и слот для вставки в раскладку — описан в `packages/app`, а оболочки его заполняют. Сборка для Chrome оставляет снизу отступ под футер Chrome 138+: его высоту измеряет U6, а подпись фото и нижний ряд стоят выше него. Веб-демо вставляет через слот закрываемую пометку о том, что данные хранятся только в этом браузере, поэтому `packages/app` не импортирует `apps/web`. Закладки в веб-демо открываются в новой вкладке, чтобы клик не уводил из демо. Таблица различий — в High-Level Technical Design. (R9, R29, R44)

**Фоны**

- KTD12. **Pages этого репозитория публикуется из GitHub Actions с минимальными правами, а ветка `gh-pages` только читается.** Реализует Key Decision о хостинге (R8, R29, R36). (session-settled: user-approved — chosen over a separate feed repository with the demo on Netlify: one address keeps the demo, the feed and the 2021 version together, while the `gh-pages` branch stays unchanged.)
  - Workflow берёт ветку `gh-pages` на коммите `8fddeca`, и тест проверяет, что копия совпадает с этим коммитом. Пять MP3 2021 года под авторским правом и шрифт Arial MT от Monotype («All Rights Reserved») в копию не попадают: они остаются в ветке, но сайт их больше не раздаёт, а плеер версии 2021 года молчит.
  - До PR4 в корне остаётся сборка 2021 года, а лента лежит в `/feed/v1/feed.json`; с PR4 в корне веб-демо, а сборка 2021 года — в `/2021/`. Адрес ленты `https://constantinetu.github.io/Momentum/feed/v1/feed.json` зашит в сборки и с PR3 не меняется.
  - Workflow делится на два задания. Сборка работает с `permissions: contents: read` и `persist-credentials: false` и ставит зависимости с `--ignore-scripts`, а `wxt prepare` запускает явно: install-скрипт любого из сотен пакетов не получит токен с правом записи. Деплой содержит только `actions/deploy-pages` с правами `pages: write` и `id-token: write`, идёт в окружение `github-pages` и запускается только из main, не на PR. `pull_request_target` нет.
  - Сайт выкладывается всегда: если ленту не удалось собрать, он выходит без неё, а запуск помечается упавшим. Установленные копии в это время держат последнюю валидную ленту (KTD14).
  - Конфликт с решением о хостинге: демо делит origin `constantinetu.github.io` с другими сайтами Pages этого аккаунта, и префикс `momentum:v1:` разделяет ключи, но не доступ. Уязвимость на соседнем сайте открыла бы данные демо в браузере посетителя, включая свои фото и треки. Решение остаётся в силе, потому что демо — витрина, а не хранилище; если это станет важно, демо переезжает на свой домен.
  - Переключить источник Pages на GitHub Actions и ограничить окружение `github-pages` веткой main может только автор; это условия слияния PR3.
- KTD13. **Ленту собирает скрипт `packages/feed-pipeline` через MediaWiki API раз в сутки и по ручному запуску.** (R7, R8, R9)
  - Отбор: курированные категории пейзажей Commons на каждое время суток в пересечении с Quality images, Featured pictures или Valued images; горизонтальные фото с исходной шириной от 1 920 px.
  - Commons может править любой участник, поэтому файл, у которого последняя загрузка или правка описания моложе 14 дней, и файл в категории на удаление в ленту не попадают. Картинка, подменённая уже после сборки, выпадает из ленты на следующий день.
  - Лицензии: CC0, Public domain, CC BY и CC BY-SA. Ссылка на текст лицензии строится из её кода, а не берётся из метаданных; файл с другой лицензией или без автора в ленту не попадает.
  - Подпись автора берётся из поля `Attribution`, если лицензиар его задал, иначе из `Artist`; HTML вырезается. Подпись никогда не обрезается: файл, чья подпись длиннее предела, в ленту не попадает. Ссылка на автора берётся из `Artist` и сохраняется, только если ведёт на сайт Wikimedia, а ссылка на страницу файла строится из его названия.
  - Состав: 20 фото на каждое время суток, как в 2021 году. Выбор из пула меняется по дате, но для одной даты одинаков, поэтому лента обновляется каждый день и воспроизводима.
  - Схема ленты лежит в ядре. Конвейер проверяет ею результат и не публикует ленту, если в каком-то времени суток меньше 20 фото.
  - Миниатюры — только стандартной ширины Wikimedia (1 280, 1 920, 3 840) и не шире оригинала.
  - Запросы идут последовательно, с описательным User-Agent и параметром `maxlag`, как требуют Robot policy и API Usage Guidelines.
  - Ломающие изменения формата уходят в `/feed/v2/`, а `/v1/` продолжает обновляться для установленных копий.
- KTD14. **Клиент проверяет ленту не чаще раза в 6 часов, хранит последнюю валидную и не доверяет её строкам и ссылкам.** (R8, R9, R10)
  - Время проверки лежит в `local`, а HTTP-кэш экономит повторную загрузку. Кэш помнит адрес ленты, из которой собран; другой адрес — промах.
  - Схема ядра проверяет каждую запись и ленту целиком при каждом чтении: из сети и из кэша. Запись без полной подписи отбрасывается, а лента с неизвестной версией или без фото в каком-то времени суток не заменяет кэш.
  - Ссылки в ленте — только абсолютные `https:`: миниатюры с поддоменов `wikimedia.org`, страницы файлов с `commons.wikimedia.org`. Запись с подписью длиннее предела отбрасывается, а управляющие символы и символы направления текста из подписи вырезаются. Внешние ссылки выводит один компонент с `rel="noopener noreferrer"`.
  - Фото подключаются ссылками на `thumb.wikimedia.org`: туда Wikimedia с сентября 2026 года переводит миниатюры, а старые адреса на `upload.wikimedia.org` пока работают; ширина выбирается из стандартных 1 280, 1 920 и 3 840 по размеру окна и `devicePixelRatio`. Фото накрывает окно целиком, поэтому у телефона в руке решает высота; растяжение до пятой части не видно и допускается. Своих копий нет: мягкий лимит Pages — 100 GB трафика в месяц.
  - Первая вкладка после установки держит встроенный фон и не меняет его на глазах у пользователя, когда лента приходит.
- KTD15. **Каждая картинка фона грузится с запасным путём, а встроенный набор лежит в пакете.** Фото предзагружается и декодируется до показа, поэтому старый фон держится до готовности нового. Если за 4 с картинка не скачалась или пришла ошибка (декодирование в этот срок не входит: в скрытой вкладке Chrome откладывает его до показа; опоздавшая загрузка не прерывается, чтобы следующая вкладка взяла фото из кэша браузера), берётся следующее фото того же времени суток, а после второй неудачи — встроенное фото того же времени суток. Стрелки выключены только на время одной загрузки. Пока первый фон не готов, виден цвет фона из токенов. Встроенный набор — по 4 фото CC0 или Public domain из Commons на каждое время суток, WebP шириной 1 920 px, с полной подписью в `backgrounds.json`. (R9, R10, R43)
- KTD16. **Свои фото не зависят от времени суток и уменьшаются при импорте.** Импорт проверяет размер файла, отклоняет SVG по типу и декодирует остальное через `createImageBitmap`: JPEG, PNG, WebP и AVIF проходят, а HEIC и всё, что не декодируется, отклоняется с сообщением. Фото больше 2 560 px по длинной стороне уменьшается и перекодируется, меньшее сохраняется как есть. Стрелки ходят по всем своим фото. Если источник «Свои фото» пришёл через синхронизацию на устройство без своих фото, показывается лента и подсказка в настройках. (R11, R26)
- KTD17. **Теги ищутся в Openverse без времени суток, а результат кэшируется на 24 часа по нормализованным тегам.** (R12)
  - Запрос ограничен широким кадром, большим размером и лицензиями CC0, PDM, CC BY и CC BY-SA. Сначала поиск идёт среди фотографий (`category=photograph`): у них точные теги. У снимков Wikimedia Commons категории нет, поэтому, если среди фотографий пусто, второй запрос идёт без неё.
  - Без ключа Openverse отвечает на 10 поисков в сутки с одного адреса (декабрь 2026 года). Поэтому теги уходят в поиск, только когда поле оставили, ищет одна видимая вкладка, а ответ, даже пустой, действует сутки. Провайдеры StockSnap и rawpixel исключены: по ссылке они отдают превью около 1 000 px, хотя в метаданных стоит размер оригинала.
  - Клиент отбрасывает результаты не шире 1 920 px, квадраты и панорамы (правило ленты), без автора, лицензии или ссылки на источник и с адресами не `https:`; хосты провайдеров разные, поэтому списка разрешённых хостов здесь нет. Для снимков Wikimedia Openverse знает только оригиналы, до 60 MB, поэтому клиент берёт готовые копии с `thumb.wikimedia.org`. Загрузчик фона ещё раз сверяет ширину декодированной картинки Openverse с порогом 1 920 px, и картинка меньше считается неудачной загрузкой (KTD15).
  - Другие теги — промах кэша и новый запрос. Пустой ответ, 429, 5xx и таймаут возвращают фон из ленты и сообщение в настройках; если для этих тегов уже были фото, они остаются. Ошибка кэшируется на час, чтобы каждая новая вкладка не повторяла запрос; без сети запроса нет. Поиск считается неудачным, пока не пришёл ответ: Openverse уже посчитал запрос, поэтому вкладка, закрытая раньше ответа, не заставит следующую тратить ещё один.
  - Рядом с полем тегов и в README сказано, что поиск работает через API Openverse и что Openverse проект не одобряет и не сертифицирует: этого требуют условия Openverse.
  - Названия параметров U19 сверяет с документацией API.

**Файлы и музыка**

- KTD18. **Хранилище файлов — одна база IndexedDB с файлами и метаданными, с пределами 50 MB на файл и 1 GB на всё.** (R11, R13, R16, R26)
  - Подготовка файла — проверка, декодирование, уменьшение — заканчивается до транзакции: `await` внутри неё закрыл бы транзакцию раньше времени. Файл и его метаданные добавляются и удаляются одной транзакцией. Содержимое лежит байтами (`ArrayBuffer`), а не `Blob`: в приватном окне Safari база после `Blob` больше не отвечает.
  - ID — `crypto.randomUUID()`, а запись идёт через `add`, поэтому два файла одной пачки не затирают друг друга.
  - Перед копированием приложение сверяется с `navigator.storage.estimate()`; если запись всё равно упала с `QuotaExceededError`, в базе не остаётся ни файла, ни метаданных.
  - Если IndexedDB недоступна, как в постоянном приватном режиме Firefox, или страница открыта в приватном окне (`browser.extension.inIncognitoContext`), хранилище работает в памяти до закрытия вкладки, и интерфейс говорит об этом.
  - Когда другая вкладка открывает базу новой версии, эта вкладка закрывает соединение по `versionchange` и просит обновить страницу. `VersionError` в старой вкладке — тоже просьба обновить, а не режим R26.
  - Хранилище и порт канала создаёт U18 для фото, а U21 использует их для треков.
- KTD19. **Стартовый плейлист лежит в пакете, а свои треки идут в плейлисте перед ним.** (R13, R14, R15, R16)
  - Стартовые треки: 3–5 треков под CC0 или CC BY 4.0, MP3 128 kbps, вместе не больше 15 MB, с автором, лицензией и ссылкой на источник в `tracks.json`. Конкретные треки выбирает U20.
  - Аудио грузится только при запуске (`preload="none"`), поэтому веб-демо не качает треки заранее.
  - Свой файл проверяется до копирования загрузкой метаданных в `<audio>`: файл, который браузер не может открыть, отклоняется. Название трека берётся из имени файла.
  - Обработчики `dragover` и `drop` на всю страницу никогда не уводят вкладку: аудио уходит в плеер, остальное отклоняется с сообщением.
  - Скрытие виджета Audio ставит музыку на паузу. Пропавший сохранённый трек заменяется первым доступным с позиции 0.

**Погода и закладки**

- KTD20. **Погода приходит из Open-Meteo для места, которое пользователь выбрал из подсказок.** Реализует Key Decision о городе (R17, R18, R41). (session-settled: user-approved — chosen over taking the first geocoding match as the 2021 version did: Open-Meteo maps «Минск» to the village Minskoye and finds no «Москва» when searched in English.)
  - Геокодинг ищет на языке интерфейса, а ввод кириллицей — всегда с `language=ru`. Подсказок не больше пяти, в виде «Город, Страна, регион».
  - Сохраняется место `{id, lat, lon}` с именем на обоих языках. Второе имя приходит запросом `/v1/get?id=`, поэтому смена языка обходится без сети.
  - Прогноз: `current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code,is_day` и `wind_speed_unit=ms`. Ядро переводит код WMO в ключ перевода и иконку Meteocons (MIT) с дневным и ночным вариантом, а текст подставляет приложение.
  - Прогноз кэшируется в `local` на 30 минут для всех вкладок и привязан к `id` места: другое место — промах. Устаревший прогноз обновляется на `visibilitychange`, а без сети виден последний прогноз с пометкой «обновлено N мин назад».
  - «Город не найден» (ответ 200 без поля `results`) и «нет связи» — разные сообщения. Пустое поле даёт «Enter city name», как в 2021 году.
  - Место по умолчанию — Минск (`id` 625144); оно живёт в коде.
  - Скрытый виджет запросов не делает.
- KTD21. **Адрес закладки нормализуется по одному правилу, а иконка берётся с самого сайта.** Реализует Key Decision о фавиконках (R4, R5). (session-settled: user-approved — chosen over Google's S2 service and over Chrome's `_favicon` API: S2 received every bookmarked domain, and `_favicon` needs a permission with an install warning and likely returns a globe for unknown sites.)
  - Строка без схемы получает `https://`, и запись вида `хост:порт` тоже считается строкой без схемы. Затем адрес разбирается через `URL`, и проходят только `http:` и `https:`.
  - Схема закладки проверяется и при каждом чтении, так что `javascript:`, попавший в хранилище в обход формы, уходит в карантин (KTD6).
  - Домен показывается в читаемом виде, а не в punycode, а пустое название заменяется доменом.
  - Иконка — `<img>` с `https://<хост>/favicon.ico` и ленивой загрузкой; при ошибке рисуется первая буква названия. Для `localhost`, частных адресов, имён в зоне `.local` и IP-адресов иконка не запрашивается: сразу рисуется буква, а Chrome не показывает запрос доступа к локальной сети.
  - Закладки Google по умолчанию нет: пустой список показывает «+». Ссылка — обычный `<a>`, а в веб-демо — тот же компонент внешней ссылки, что у подписей (KTD14).

**Тесты**

- KTD22. **Тесты идут в три слоя, а сборку для Firefox проверяют без Playwright.** Реализует Key Decision о стеке (R32). (session-settled: user-approved — chosen over dropping Playwright: it is the only layer that tests the built extension.)
  - Vitest: юнит-тесты ядра и конвейера в Node, тесты компонентов `packages/app` с Testing Library и happy-dom, IndexedDB через `fake-indexeddb`.
  - Playwright: расширение в bundled Chromium с постоянным контекстом (`channel: 'chromium'`) и веб-демо в Chromium, Firefox и WebKit, плюс экран 360 px.
  - У расширения нет service worker, поэтому сборка в режиме `e2e` закрепляет ID полем `key` в манифесте и пишет результат в свою папку. В репозитории лежит только публичный ключ, без `.pem`, а проверка манифестов смотрит релизные папки и архивы.
  - Внешние запросы (лента, Open-Meteo, Openverse, миниатюры) подменяются фикстурами через `context.route`. Если перехват не ловит запросы страницы расширения, сборка `e2e` получает адрес ленты на локальном сервере.
  - Есть сценарий с двумя вкладками и проверка axe на каждой странице.
  - Firefox: `web-ext lint`, скрипт проверки манифеста и ручной чек-лист `docs/qa/manual-checklist.md`. Автоматизация через WebDriver BiDi относится к области «Готовность к магазинам».

### Data Flows

Таблица — единственный источник для категорий `data_collection_permissions`, `connect-src` в релизной CSP, проверки манифестов (U26) и раздела о данных в README (U23). Новый внешний хост появляется в коде только вместе со строкой здесь.

| Куда | Что уходит | Когда | Категория Firefox |
|---|---|---|---|
| `geocoding-api.open-meteo.com`, `api.open-meteo.com` | введённое название города или координаты места, язык | при вводе города и раз в 30 минут, пока виджет показан | `locationInfo` |
| `api.openverse.org` | теги пользователя | при смене тегов и не чаще раза в 24 часа | `searchTerms` |
| серверы фото из Openverse | запрос картинки | при показе фото по тегам | нет: запрос самой картинки |
| `constantinetu.github.io` | запрос ленты | не чаще раза в 6 часов | нет |
| `thumb.wikimedia.org` | запрос миниатюры | при показе фото из ленты | нет |
| сайты из закладок | запрос `/favicon.ico`; браузер может приложить cookie сайта | при показе закладок | нет: запрос уходит сайту, который добавил пользователь; область «Готовность к магазинам» сверяет это с правилами AMO |
| сервер синхронизации браузера | настройки из `storage.sync`, включая имя и место погоды | при изменении настроек, если синхронизация включена | нет: хранилище самого браузера |

Firefox кладёт в заголовок `Origin` каждого CORS-запроса со страницы расширения UUID установки (bug 1405971), так что Open-Meteo, Openverse и GitHub Pages видят постоянный идентификатор. Расширение не может это изменить, поэтому README об этом говорит. Заголовка `Referer` нет ни у одного запроса (KTD3).

### Parity Baseline

«Как в версии 2021 года» означает паритет функций, а не ошибок. Код 2021 года читается из тега `legacy-2021`, потому что U1 удаляет папку `momentum/` из main.

| Функция | Переносим | Не переносим |
|---|---|---|
| Часы и дата | время в 24-часовом формате, пересчёт раз в секунду, дата на языке интерфейса | `<html lang="ru">` при английском интерфейсе; новый таймер на каждую проверку языка |
| Приветствие | границы суток через `hours / 6`: 0–5 ночь, 6–11 утро, 12–17 день, 18–23 вечер; приветствие меняется само на границе | имя сохраняется только на `beforeunload` |
| Фон | 20 фото на время суток, случайный старт, стрелки по кругу внутри времени суток, фон сам не меняется на границе, ничего не сохраняется | стрелки выключены до перезагрузки после сбоя картинки; запросы к Unsplash и Flickr при любом источнике |
| Погода | город по умолчанию Минск, «Enter city name», неудачный город не сохраняется, ветер в м/с | ошибка сети без обработки; новый обработчик `resize` на каждый запрос |
| Цитата | печать по 50–70 мс на символ, кнопка не работает во время печати, автор под цитатой | смена языка во время печати не меняет цитату |
| Плеер | плейлист, переход по кругу, автопереход, громкость 25 % по умолчанию, перемотка, память трека и позиции; mute не сохраняется, автозапуска нет | «1:00» вместо длительности до начала воспроизведения; запись позиции 4 раза в секунду |
| Задачи | вкладки Active и Done со счётчиками, Enter добавляет, Clear → All или Done | 31-я задача сверх лимита; задачи из пробелов; корзина переносит задачу в Done вместо удаления; потеря выполненных сверх 50 |
| Закладки | название до 50 символов, удаление без подтверждения | неудаляемая закладка Google; адрес без проверки схемы; лимит 29 |
| Настройки и панели | панели Settings, Todo и Links взаимоисключающие, клик по затемнению закрывает, скрытый Todolist прячет иконку | скрытый Audio не ставит музыку на паузу; переключатели-`div` без клавиатуры |
| Шрифты и иконки | — | Arial MT (проприетарный) и owfont |

### High-Level Technical Design

**Пакеты и порты.** Стрелки показывают зависимости; пунктир — адаптеры, которые оболочки дают портам ядра.

```mermaid
flowchart TB
  ext["apps/extension: WXT, точка входа newtab, адаптер browser.storage"]
  web["apps/web: Vite, адаптер localStorage с префиксом momentum:v1:"]
  app["packages/app: раскладка, виджеты, панели, стор, хранилище файлов, канал вкладок"]
  ui["packages/ui: токены и примитивы"]
  core["packages/core: порты, контракт хранения, схемы, источники данных"]
  pipe["packages/feed-pipeline: сборка ленты"]
  ext --> app
  web --> app
  app --> ui
  app --> core
  pipe --> core
  ext -.->|адаптеры портов| core
  web -.->|адаптеры портов| core
```

**Чтение записи (KTD6).** То же правило работает при первом чтении и на событии изменения из другой вкладки.

```mermaid
flowchart TD
  read["Чтение ключа или событие изменения"]
  exists{"Запись есть?"}
  def["Значение по умолчанию в памяти, в хранилище ничего не пишется"]
  ver{"Версия схемы"}
  migrate{"Миграции прошли?"}
  valid{"Проходит проверку zod?"}
  use["Значение уходит в стор"]
  ro["Режим только чтения для области, баннер просит обновить расширение"]
  quarantine["Карантин: копия в backup в local, значение по умолчанию в памяти, одно уведомление; запись не меняется"]
  read --> exists
  exists -->|нет| def
  exists -->|да| ver
  ver -->|старше текущей| migrate
  ver -->|текущая| valid
  ver -->|новее текущей| ro
  migrate -->|да| valid
  migrate -->|нет| quarantine
  valid -->|да| use
  valid -->|нет| quarantine
```

**Две вкладки (KTD7).**

```mermaid
sequenceDiagram
  participant A as Вкладка A
  participant S as Хранилище
  participant B as Вкладка B
  A->>S: записать задачу todos/ID1
  S-->>A: эхо собственной записи, стор не меняется
  S-->>B: событие изменения ключа
  B->>B: обновить список, не трогая поле в фокусе
  B->>S: удалить задачу todos/ID2
  S-->>A: событие изменения ключа
  Note over A,B: обе правки на месте, потому что каждая задача хранится отдельным ключом
  A->>B: канал плеера: вкладка A играет
  B->>B: пауза, позицию больше не пишет
```

**Выбор фона и запасной путь (KTD14–KTD17).** Лента, которая пришла, пока вкладка открыта, ждёт следующей вкладки.

```mermaid
flowchart TD
  tab["Новая вкладка"]
  src{"Источник в настройках"}
  own{"Свои фото на этом устройстве?"}
  tags{"Свежий кэш Openverse для этих тегов?"}
  ov{"Ответ Openverse"}
  feed{"Валидная лента в кэше?"}
  pick["Фото источника; для ленты — текущего времени суток"]
  bundled["Встроенное фото текущего времени суток"]
  load{"Загрузилось за 4 с?"}
  retry{"Повторная попытка уже была?"}
  show["Фон и подпись"]
  tab --> src
  src -->|лента| feed
  src -->|свои фото| own
  src -->|теги| tags
  own -->|да| pick
  own -->|нет, подсказка в настройках| feed
  tags -->|да| pick
  tags -->|нет| ov
  ov -->|есть фото| pick
  ov -->|пусто, 429, 5xx или таймаут| feed
  feed -->|да| pick
  feed -->|нет| bundled
  pick --> load
  load -->|да| show
  load -->|нет| retry
  retry -->|нет, следующее фото| pick
  retry -->|да| bundled
  bundled --> show
```

**Сборка ленты и сайта (KTD12, KTD13).** Права на запись есть только у задания деплоя.

```mermaid
flowchart TB
  trigger["Расписание раз в сутки, ручной запуск, push в main"]
  commons["Commons: пейзажи из Quality, Featured и Valued images"]
  build["Задание сборки, только чтение: лента, с PR4 ещё веб-демо, затем сайт"]
  check{"Схема ядра и полнота"}
  ghp["gh-pages на коммите 8fddeca, без MP3"]
  site["Сайт: корень, /feed/v1/feed.json, с PR4 ещё /2021/"]
  deploy["Задание деплоя: deploy-pages, окружение github-pages, только из main"]
  trigger --> build
  commons --> build
  build --> check
  check -->|прошла| site
  check -->|не прошла: сайт без ленты, запуск помечен упавшим| site
  ghp --> site
  site --> deploy
```

**Различия оболочек (KTD11).**

| | Расширение | Веб-демо |
|---|---|---|
| Хранилище | `storage.sync` и `storage.local` | `localStorage` с префиксом `momentum:v1:` |
| Изменения из других вкладок | `storage.onChanged`, приходит и в пишущую вкладку | событие `storage`, только в другие вкладки |
| CSP | `content_security_policy.extension_pages` в манифесте | `<meta http-equiv>` в `index.html` |
| Нижний край | отступ под футер Chrome 138+, только в Chrome | без отступа, `safe-area-inset-bottom` |
| Клик по закладке | сайт открывается в той же вкладке | сайт открывается в новой вкладке |
| Первое открытие | браузер спрашивает о подмене новой вкладки | закрываемая пометка о демо через слот |
| Устройства | десктопные Chrome и Firefox | Chrome, Firefox и Safari от 360 px |

**Сайт Pages по ходу работы (KTD12).**

| После слияния | Корень сайта | `/feed/v1/feed.json` | `/2021/` |
|---|---|---|---|
| сейчас, PR1 и PR2 | сборка 2021 года, Pages из ветки `gh-pages` | нет | нет |
| PR3 и переключение источника Pages | сборка 2021 года без MP3, Pages из Actions | лента | нет |
| PR4 | веб-демо | лента | сборка 2021 года без MP3 |

### Output Structure

Дерево показывает форму результата; поля **Files** в юнитах остаются главными.

```text
.github/workflows/        ci.yml, pages.yml
apps/
  extension/              wxt.config.ts, src/entrypoints/newtab/, src/platform/, public/_locales/
  web/                    vite.config.ts, index.html, src/main.tsx, src/platform/
packages/
  core/src/               zod.ts, ports/, storage/, testing/, time/, quotes/, todos/, bookmarks/, photos/, feed/, openverse/, weather/
  ui/src/                 styles/, primitives/ui/
  app/src/                styles.css, layout/, platform/, i18n/, components/, widgets/, panels/, stores/, notices/, assets/backgrounds/, assets/tracks/
  feed-pipeline/src/      build-feed.ts, commons-client.ts, categories.ts, licenses.ts, select.ts
e2e/                      support/, fixtures/, extension/, web/
scripts/                  check-ui.mjs, check-manifest.mjs, assemble-site.mjs
docs/                     adr/, qa/manual-checklist.md, plans/
корень                    package.json, package-lock.json, .nvmrc, .npmrc, .gitattributes, tsconfig.base.json, eslint.config.js, vitest.config.ts, playwright.config.ts
```

### Risks and Dependencies

| Риск | Ответ плана |
|---|---|
| WXT не принимает исходники TypeScript из рабочей области, или `@source` Tailwind не видит пакеты | U24 проверяет схему до кода пакетов; запасной путь описан в KTD1 |
| WXT 0.x ломает API между минорными версиями | версии точные, а обновление WXT идёт отдельным PR |
| Install-скрипт зависимости на машине автора или в CI получает доступ к репозиторию и подменяет сайт или ленту для всех установок | install-скрипты выключены везде (KTD2); у сборки сайта только чтение, права деплоя — у отдельного задания из main (KTD12); настройки репозитория — условия слияния |
| Участник Commons подменяет фото или подпись файла из ленты | только Quality, Featured и Valued images, свежие правки исключены, ссылки строятся из кода (KTD13); клиент принимает только разрешённые хосты (KTD14) |
| Между переключением источника Pages и первым деплоем сайт может быть недоступен | автор переключает источник прямо перед слиянием PR3 и сразу проверяет деплой; сайт выходит даже без ленты (KTD12) |
| Категории Commons меняются, и пул фото сокращается | конвейер не публикует неполную ленту, а клиенты остаются на прежней (KTD13, KTD14) |
| Openverse отвечает 504 и 429 | фон берётся из ленты, ошибка кэшируется на час (KTD17) |
| Скрипты npm ведут себя по-разному на Windows и в Ubuntu | скрипты без синтаксиса оболочки, сложное — на Node (KTD2) |
| Firefox показывает предупреждение для `unlimitedStorage` | U6 проверяет, README объясняет причину (KTD3) |
| Firefox отдаёт UUID установки в `Origin` каждого CORS-запроса | изменить нельзя; записано в Data Flows и README |
| Другие сайты Pages этого аккаунта делят origin с веб-демо | данные демо живут только в браузере посетителя, и пометка о демо об этом говорит; при необходимости демо переезжает на свой домен (KTD12) |
| Safari удаляет данные сайта после 7 дней без посещений | пометка в демо говорит, что данные живут только в этом браузере (KTD11) |
| GitHub выключает расписание после 60 дней без активности | клиенты работают на последней ленте; защиту не строим (Scope Boundaries) |
| Некоммерческий характер бесплатного расширения — вывод, а не формулировка условий Open-Meteo | монетизации нет, подпись R18 стоит рядом с погодой |

### Open Questions

**Условия слияния, которые выполняет автор**

- До первого слияния в main, будь то PR с этим планом или PR1, проверить, из какой ветки Netlify собирает сайт (R35).
- До слияния PR1:
  - разрешить пуш тега `legacy-2021`;
  - отозвать ключи OpenWeather, Unsplash и Flickr (R37);
  - в настройках Actions сделать права `GITHUB_TOKEN` по умолчанию «только чтение»;
  - включить правила репозитория, которые запрещают менять и удалять ветки `gh-pages` и `momentum` и тег `legacy-2021`.
- Прямо перед слиянием PR3 переключить источник Pages на GitHub Actions и разрешить окружению `github-pages` деплой только из main. После слияния проверить, что корень показывает сборку 2021 года, а `/feed/v1/feed.json` отдаёт ленту.
- После слияния PR4 проверить демо в корне и сборку 2021 года на `/2021/`. Ссылку Website в описании репозитория можно сменить с Netlify на Pages.

**Deferred to Implementation**

- Категории Commons для каждого времени суток: U15 подбирает их по критериям KTD13 и фиксирует в коде.
- Стартовые треки: U20 выбирает их по критериям KTD19.
- Фото встроенного набора: U28 выбирает по 4 фото CC0 или Public domain на каждое время суток.
- Высота футера Chrome 138+ и предупреждение Firefox для `unlimitedStorage`: спайк в U6.
- Какие пакеты не работают без своих install-скриптов: U24 записывает их вместе с явной командой.
- Перехватывает ли `context.route` запросы страницы расширения: U25.
- Точные названия параметров Openverse: U19.
- Не отрезает ли фильтр «только фотографии» слишком много результатов Openverse: у Wikimedia категория пустая, а Flickr с этими фильтрами ничего не возвращает. U19 проверяет это на живом API на двух-трёх наборах тегов; если теги часто дают пустой результат, фильтр снимается, а шум отсекают широкий кадр и размер.
- Источник наборов цитат: первые английские цитаты совпадают с подборкой Kevin Kruse; U23 проверяет и записывает источник в README.

### Planning Sources

- WXT, публикация и архив исходников (`zip.sourcesRoot`), для области «Готовность к магазинам»: https://wxt.dev/guide/essentials/publishing.html
- WXT, манифест: https://wxt.dev/guide/essentials/config/manifest.html
- WXT, юнит-тесты и E2E: https://wxt.dev/guide/essentials/unit-testing.html и https://wxt.dev/guide/essentials/e2e-testing.html
- Playwright и расширения Chrome: https://playwright.dev/docs/chrome-extensions
- Скрипт `build-for-amo` для автосборщика AMO, для той же области: https://discourse.mozilla.org/t/help-our-source-code-review-process-add-a-build-for-amo-script/148822
- Firefox и `unlimitedStorage` при установке: https://bugzilla.mozilla.org/show_bug.cgi?id=1630413
- Firefox и UUID установки в заголовке `Origin`: https://bugzilla.mozilla.org/show_bug.cgi?id=1405971
- Firefox WebDriver BiDi и расширения, для будущей автоматизации: https://firefox-source-docs.mozilla.org/remote/webdriver-bidi/Extensions.html
- GitHub Pages из собственного workflow: https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages
- Open-Meteo, прогноз и коды WMO: https://open-meteo.com/en/docs ; геокодинг: https://open-meteo.com/en/docs/geocoding-api
- MediaWiki API, `imageinfo` и `extmetadata`: https://www.mediawiki.org/wiki/API:Imageinfo
- Openverse API: https://api.openverse.org/v1/

---

## Implementation Units

Общие файлы дополняет почти каждый юнит: реестр виджетов, `en.json` и `ru.json`, `App.tsx`, `packages/core/src/index.ts`, `e2e/support/external-routes.ts` и корневой `package.json`. Их создают U5, U24, U25 и U2, а следующие юниты только добавляют свои записи.

| U-ID | Юнит | Основные файлы | Зависит от |
|---|---|---|---|
| U1 | Legacy tag and repository cleanup | `momentum/`, `.gitignore`, `.gitattributes`, `README.md` | — |
| U2 | npm workspaces and tooling | `package.json`, `tsconfig.base.json`, `eslint.config.js`, `vitest.config.ts` | U1 |
| U24 | Walking skeleton | заглушки `packages/*` и `apps/*` | U2 |
| U8 | CI workflow | `.github/workflows/ci.yml` | U24 |
| U3 | Core storage port and contract | `packages/core/src/ports/`, `packages/core/src/storage/`, `packages/core/src/testing/` | U24 |
| U4 | UI kit | `packages/ui/src/styles/`, `packages/ui/src/primitives/ui/`, `scripts/check-ui.mjs` | U24 |
| U5 | App shell | `packages/app/src/layout/`, `packages/app/src/panels/`, `packages/app/src/i18n/` | U3, U4 |
| U27 | Settings store and cross-tab sync | `packages/app/src/stores/`, `packages/app/src/notices/` | U3, U5 |
| U6 | Extension shell | `apps/extension/` | U5 |
| U7 | Web shell | `apps/web/` | U5 |
| U25 | Playwright harness and smoke | `playwright.config.ts`, `e2e/` | U6, U7, U8 |
| U26 | Build checks | `scripts/check-manifest.mjs`, `docs/qa/manual-checklist.md` | U6, U8 |
| U9 | Clock, date, greeting and name | `packages/core/src/time/`, `packages/app/src/widgets/clock/`, `packages/app/src/widgets/greeting/` | U25, U27 |
| U10 | Quotes | `packages/core/src/quotes/`, `packages/app/src/widgets/quote/` | U5 |
| U11 | Todos | `packages/core/src/todos/`, `packages/app/src/widgets/todos/` | U25, U27 |
| U12 | Bookmarks and favicons | `packages/core/src/bookmarks/`, `packages/app/src/widgets/bookmarks/`, `packages/app/src/components/ExternalLink.tsx` | U25, U27 |
| U13 | Settings panel: language and widgets | `packages/app/src/panels/settings/` | U25, U27 |
| U14 | Weather | `packages/core/src/weather/`, `packages/app/src/widgets/weather/` | U13 |
| U15 | Feed schema and pipeline | `packages/core/src/photos/`, `packages/core/src/feed/`, `packages/feed-pipeline/` | U3, U9 |
| U28 | Bundled background set | `packages/app/src/assets/backgrounds/` | U15 |
| U16 | Pages workflow: feed and 2021 build | `.github/workflows/pages.yml`, `scripts/assemble-site.mjs` | U15 |
| U17 | Background engine | `packages/core/src/feed/feed-client.ts`, `packages/app/src/widgets/background/` | U9, U15, U25, U28 |
| U18 | File store and own photos | `packages/core/src/ports/`, `packages/app/src/platform/`, `packages/app/src/panels/settings/ImagesSection.tsx` | U13, U17 |
| U19 | Openverse tags | `packages/core/src/openverse/`, `packages/app/src/panels/settings/ImagesSection.tsx` | U17, U18 |
| U20 | Player and starter tracks | `packages/app/src/widgets/player/`, `packages/app/src/assets/tracks/` | U13, U18 |
| U21 | Own music | `packages/app/src/widgets/player/import/`, `packages/app/src/platform/page-drop-guard.ts` | U18, U20 |
| U22 | Public web demo | `apps/web/src/`, `.github/workflows/pages.yml`, `scripts/assemble-site.mjs` | U7, U12, U14, U16, U17, U21 |
| U23 | README and ADRs | `README.md`, `docs/adr/` | U22 |

### PR1: Foundation

Waits on: ничего из этого плана; ветка PR1 начинается от main после слияния PR с этим планом.

### U1. Legacy tag and repository cleanup

- **Goal:** код 2021 года остаётся доступен под тегом `legacy-2021`, а main освобождается для новой структуры.
- **Requirements:** R34, R36.
- **Dependencies:** нет.
- **Files:** удалить `momentum/`; изменить `.gitignore` и `README.md`; создать `.gitattributes`.
- **Approach:**
  1. Поставить аннотированный тег `legacy-2021` на последний коммит main, где ещё есть `momentum/`. Тег пушится вместе с PR1 и только по просьбе автора.
  2. Удалить папку `momentum/` целиком, вместе с её `package-lock.json`.
  3. В `.gitignore` удалить правило `momentum` (строка 107) и добавить выходы новой сборки: `.output/`, `.wxt/`, `playwright-report/`, `test-results/`. Правило `dist` (строка 83) уже покрывает `apps/web/dist`.
  4. Создать `.gitattributes`: LF для текста и бинарный режим для `webp`, `jpg`, `png`, `mp3`, `woff2` и `zip`. `README.md` и `.gitignore` уже хранятся с LF, поэтому перенормализации не будет.
  5. Заменить README короткой английской заглушкой: проект переписывается, версия 2021 года лежит под тегом `legacy-2021`. Полный README пишет U23.
- **Execution note:** тег ставится до удаления папки.
- **Test expectation:** none -- удаление файлов и настройка репозитория без поведения.
- **Verification:** в main нет `momentum/`; тег указывает на последний коммит со старым кодом; ни один путь новой структуры не попадает под `.gitignore`.

### U2. npm workspaces and tooling

- **Goal:** одна установка ставит зависимости всех пакетов, а общие команды и правила линтера одинаково работают на Windows и в Ubuntu.
- **Requirements:** R32, R33; KTD1, KTD2.
- **Dependencies:** U1.
- **Files:** создать `package.json`, `package-lock.json`, `.nvmrc`, `.npmrc`, `tsconfig.base.json`, `eslint.config.js`, `vitest.config.ts`.
- **Approach:**
  - Рабочая область npm: `packages/*` и `apps/*`. `engines.node` — `24.x`, `.nvmrc` — 24, `packageManager` — npm 11. `.npmrc`: `save-exact=true`, `engine-strict=true` и `ignore-scripts=true` (KTD2).
  - TypeScript в строгом режиме с `noUncheckedIndexedAccess` и `verbatimModuleSyntax`, как в конфиге, который генерирует WXT.
  - ESLint flat config: typescript-eslint, react-hooks, jsx-a11y, `react/no-danger`, `id-length` с минимумом 3 и исключениями `_`, `x`, `y`, правила слоёв KTD1 и запрет прямого импорта `zod` (KTD3). Prettier с настройками в `package.json`.
  - Корневой Vitest с проектом на каждый пакет и на `scripts/`; спецификации Playwright в `e2e/` он не подхватывает.
  - Скрипты npm без синтаксиса конкретной оболочки (KTD2); `typecheck`, `build` и `e2e` первым шагом явно запускают `wxt prepare`, потому что install-скрипты выключены.
- **Test expectation:** none -- конфигурация; её правила U24 проверяет на подложенных нарушениях.
- **Verification:** `npm ci` на Node 24 проходит с чистого клона в Windows и в Ubuntu, а `npm run lint` загружает конфиг без ошибок.

### U24. Walking skeleton

- **Goal:** пустые пакеты и обе оболочки собираются, запускаются и проходят типы, линтер и тесты, так что схема KTD1 проверена до первой строки кода.
- **Requirements:** R19, R29, R32; KTD1, KTD2, KTD3, KTD9.
- **Dependencies:** U2.
- **Files:** создать `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/src/index.ts`, `packages/core/src/zod.ts`, `packages/ui/package.json`, `packages/ui/src/index.ts`, `packages/app/package.json`, `packages/app/src/index.ts`, `packages/app/src/App.tsx`, `packages/app/src/styles.css`, `packages/feed-pipeline/package.json`, `packages/feed-pipeline/src/build-feed.ts`, `apps/extension/package.json`, `apps/extension/wxt.config.ts`, `apps/extension/tsconfig.json`, `apps/extension/src/entrypoints/newtab/index.html`, `apps/extension/src/entrypoints/newtab/main.tsx`, `apps/web/package.json`, `apps/web/vite.config.ts`, `apps/web/index.html`, `apps/web/src/main.tsx`; тесты `packages/core/src/zod.test.ts` и `packages/app/src/App.test.tsx`.
- **Approach:**
  - Заглушки: ядро экспортирует одну схему через `zod.ts`, `ui` — один примитив, `app` рендерит заглушку оболочки, а конвейер импортирует схему ядра.
  - Обе оболочки запускаются в dev и собираются. `wxt.config.ts` не импортирует пакеты рабочей области, потому что WXT загружает его без трансформации.
  - У WXT, `apps/web`, Vitest и `@tailwindcss/vite` одна версия Vite.
  - Вход Tailwind — `packages/app/src/styles.css` (KTD9): классы из `packages/ui` и из `packages/app` попадают в CSS обеих оболочек.
  - Конвейер запускает TypeScript ядра в Node 24 без сборки: импорты с расширением `.ts`, JSON — через `with { type: 'json' }`, в tsconfig `erasableSyntaxOnly`. Если так не выйдет, U24 переводит конвейер на `tsx` и записывает причину.
  - Vitest: среда Node для ядра, конвейера и `scripts/`, happy-dom для `app`.
  - Установка, сборки и тесты проходят без install-скриптов зависимостей (KTD2); пакет, которому нужна явная команда, записывается в описание PR вместе с этой командой.
- **Execution note:** это спайк, результат которого остаётся в репозитории. Если пункт не сработал, U24 применяет запасной путь KTD1 и записывает его в описание PR до начала U3.
- **Test scenarios:**
  - Схема, созданная через `packages/core/src/zod.ts`, проверяет данные, даже когда конструктор `Function` подменён на бросающий ошибку: режим `jitless` включён.
  - Заглушка `App` рендерится в happy-dom.
  - Подложенные нарушения дают ошибку typecheck или линтера: импорт `react` в ядре, `window` в ядре, импорт `app` из `ui`, прямой импорт `zod`.
- **Verification:** `typecheck`, `lint`, `test` и сборки обеих оболочек проходят у автора на Windows и в CI на Ubuntu (U8), а dev-серверы расширения и веба показывают заглушку со стилями Tailwind.

### U8. CI workflow

- **Goal:** каждый PR автоматически проверяет установку, типы, стиль, тесты и сборки, а код зависимостей в CI не получает права записи.
- **Requirements:** R32; KTD2, KTD12.
- **Dependencies:** U24.
- **Files:** создать `.github/workflows/ci.yml`.
- **Approach:**
  - Запуск на `pull_request` и push в main, Node из `.nvmrc`.
  - `permissions: contents: read`, `actions/checkout` с `persist-credentials: false`, никакого `pull_request_target`.
  - Шаги: `npm ci`, `typecheck`, `lint`, `test`, `build`. Задания E2E и проверки сборок добавляют U25 и U26.
- **Test expectation:** none -- конфигурация CI; её проверяет первый зелёный прогон и один прогон, упавший на подложенной ошибке типов.
- **Verification:** CI зелёный на ветке PR1 и один раз красный на подложенной ошибке типов.

### U3. Core storage port and contract

- **Goal:** ядро даёт приложению хранилище с версиями схемы, карантином вместо удаления и одним контрактом для всех адаптеров.
- **Requirements:** R24, R25, R40; AE13; KTD4, KTD5, KTD6.
- **Dependencies:** U24.
- **Files:** создать `packages/core/src/ports/storage.ts`, `packages/core/src/storage/record.ts`, `packages/core/src/storage/store.ts`, `packages/core/src/storage/settings.ts`, `packages/core/src/testing/memory-storage.ts`, `packages/core/src/testing/storage-contract.ts`, `packages/core/src/testing/index.ts`; изменить `packages/core/src/index.ts` и `packages/core/package.json` (подпуть `./testing`); тесты `packages/core/src/storage/record.test.ts`, `packages/core/src/storage/store.test.ts`, `packages/core/src/storage/schema-snapshot.test.ts` и `packages/core/src/testing/memory-storage.test.ts`.
- **Approach:**
  - Порт и его контракт по KTD4; адаптер в памяти первым проходит контрактный набор.
  - Ключи настроек и их схемы с ограничениями длины по KTD5.
  - Чтение по схеме из High-Level Technical Design (KTD6). Режим «только чтение», карантин и отклонённые записи ядро отдаёт состоянием, а показывает их U27.
- **Execution note:** каждый исход чтения сначала описать тестом, потом реализовать.
- **Test scenarios:**
  - Ключа нет → значение по умолчанию, в область ничего не записано.
  - Запись со схемой 1 при текущей 2 → мигрированное значение, хранилище не меняется; следующая запись пользователя сохраняет схему 2.
  - Covers AE13. В `sync` лежит запись со схемой 3 при текущей 2 → запись не перезаписана, область `sync` в режиме «только чтение», попытка записи отклонена.
  - Запись не проходит zod → копия в `backup/<ключ>` в `local`, значение по умолчанию, одно уведомление; сама запись на месте, повторное чтение не создаёт вторую копию и не поднимает уведомление снова, а следующая запись пользователя её заменяет.
  - Миграция бросает ошибку → тот же карантин, исходная запись не тронута.
  - Каждый из этих исходов срабатывает и на событии изменения из другого контекста, а не только при первом чтении.
  - Имя из 41 символа или теги из 201 символа → запись отклонена схемой.
  - Схема ключа изменилась, а `schema` нет → снимок JSON Schema падает.
  - Контрактный набор: запись видна и в чтении, и в перечислении по префиксу.
  - Контрактный набор: эхо собственной записи не меняет стор, а удаление ключа даёт значение по умолчанию.
  - Контрактный набор: событие с несколькими ключами применяется целиком.
- **Verification:** тесты ядра идут в Node без DOM, и каждая ветка схемы чтения покрыта и на чтении, и на событии.

### U4. UI kit: tokens, fonts and primitives

- **Goal:** свежий визуал на дизайн-токенах и набор примитивов, из которых собираются виджеты.
- **Requirements:** R22, R27, R28; KTD9.
- **Dependencies:** U24.
- **Files:** создать `packages/ui/components.json`, `packages/ui/src/styles/tokens.css`, `packages/ui/src/styles/theme.css`, `packages/ui/src/styles/base.css`, `packages/ui/src/styles/utilities.css`, `packages/ui/src/styles/globals.css`, `packages/ui/src/primitives/ui/*.tsx`, `scripts/check-ui.mjs`; изменить `packages/ui/package.json`, `packages/ui/src/index.ts`, `packages/app/src/styles.css` и `package.json` (скрипт `check:ui`); тесты `packages/ui/src/styles/contrast.test.ts` и `packages/ui/src/primitives/ui/primitives.test.tsx`.
- **Approach:**
  - Слои стилей и правила примитивов по KTD9.
  - Примитивы из CLI shadcn: Button, Input, Switch, Sheet, Dialog, Tabs, Slider, Popover и Command для подсказок города, Tooltip, Toast. Алиасы `components.json` ведут внутрь пакета, а после CLI убирается всё, что запрещает KTD9.
  - Токены подложки для текста поверх фото, кольца фокуса и цвета фона во время загрузки.
  - Шрифт подключается из пакета `@fontsource-variable`.
- **Test scenarios:**
  - Текст на подложке из токенов, наложенной на чисто белый и на чисто чёрный фон, даёт контраст не ниже 4,5:1.
  - Каждый экспорт `packages/ui/src/index.ts` рендерится без ошибок.
  - `check:ui` падает на подложенном hex-цвете в примитиве, на `data-open:` и на кириллице в строке кода.
- **Verification:** `check:ui` чист на настоящих примитивах, а собранный CSS не обращается к Google Fonts.

### U5. App shell: layout, panels, i18n and widget registry

- **Goal:** общая React-оболочка с раскладкой 2021 года, панелями, переключением языка на лету и реестром виджетов.
- **Requirements:** R6, R27, R42, R44; KTD8, KTD10, KTD11.
- **Dependencies:** U3, U4.
- **Files:** создать `packages/app/src/layout/*.tsx`, `packages/app/src/platform/PlatformProvider.tsx`, `packages/app/src/platform/shell-capabilities.ts`, `packages/app/src/i18n/i18n.ts`, `packages/app/src/i18n/en.json`, `packages/app/src/i18n/ru.json`, `packages/app/src/widgets/registry.ts`, `packages/app/src/panels/PanelHost.tsx`; изменить `packages/app/src/App.tsx` и `packages/app/src/index.ts`; тесты `packages/app/src/App.test.tsx` и `packages/app/src/panels/PanelHost.test.tsx`.
- **Approach:**
  - Раскладка 2021 года: в шапке плеер, закладки и погода; в центре стрелки фона, время, дата и приветствие; в подвале настройки, цитата, строка со ссылкой на репозиторий и происхождением из RS School, задачи.
  - Реестр виджетов: у каждого виджета id, место в раскладке, ключ переключателя и компонент. Скрытый виджет не монтируется, поэтому ничего не запрашивает.
  - Панели Settings, Todo и Links взаимоисключающие, а закрываются по KTD10.
  - Тип возможностей оболочки по KTD11: цель ссылок, нижний отступ и слот для вставки.
  - Раскладка с самого начала работает от 360 px (R44): ниже точки перелома шапка складывается в колонку, панели раскрываются на всю ширину, а кнопки и переключатели не меньше 44 px. Так виджеты следующих PR сразу строятся под телефон.
- **Patterns to follow:** `momentum/#src/index.html`, `_header.html` и `_footer.html` в теге `legacy-2021` — расположение регионов.
- **Test scenarios:**
  - Первый запуск с языком браузера `ru-RU` → интерфейс на русском и `<html lang="ru">`; с `de-DE` → английский.
  - Смена языка → все строки меняются, поле в фокусе не перемонтируется, `<html lang>` обновлён.
  - Открыта Todo, пользователь открывает Settings → Todo закрыта; Escape закрывает Settings, и фокус возвращается на кнопку настроек; клик по затемнению закрывает панель.
  - Виджет выключен → его компонент не смонтирован.
  - Оболочка передаёт в слот свой элемент → он виден в раскладке, а `packages/app` его не импортирует.
- **Verification:** `App.test` на адаптерах в памяти показывает раскладку, панели и смену языка, а smoke U25 на экране 360 px — раскладку без горизонтальной прокрутки.

### U27. Settings store and cross-tab sync

- **Goal:** стор держит экран в согласии с хранилищем во всех вкладках, не теряет отложенных записей и показывает режим «только чтение» и проблемы с данными.
- **Requirements:** R38, R40; KTD5, KTD6, KTD7.
- **Dependencies:** U3, U5.
- **Files:** создать `packages/app/src/stores/settings-store.ts`, `packages/app/src/stores/write-queue.ts`, `packages/app/src/notices/ReadOnlyBanner.tsx`, `packages/app/src/notices/DataNotice.tsx`; изменить `packages/app/src/App.tsx`; тесты `packages/app/src/stores/settings-store.test.ts`, `packages/app/src/stores/write-queue.test.ts` и `packages/app/src/notices/notices.test.tsx`.
- **Approach:**
  - Стор на Zustand зеркалит ключи `sync` и применяет события порта по KTD4 и KTD7.
  - Очередь записей с задержкой 500 мс выполняется сразу на blur, размонтировании и `pagehide` (KTD5).
  - Баннер режима «только чтение» и уведомления о карантине и о несохранённой записи.
  - Все уведомления приложения выводит одна полоса над виджетами: и эти, и сообщение о недоступной IndexedDB (U18), и пометку о демо (U22). Несколько сообщений идут списком по важности, а уведомление о карантине называет, какие данные отложены и что их копия сохранена.
- **Test scenarios:**
  - Пользователь печатает теги и жмёт Escape раньше чем через 500 мс → ключ записан.
  - Адаптер отклоняет запись → на экране прежнее значение и «не сохранено».
  - Первый запуск с `en-US` и полной загрузкой страницы → в `sync` нет ни одного ключа.
  - Настройка изменилась в другой вкладке, пока поле в фокусе → значение поля не меняется; после blur показано пришедшее значение.
  - Эхо собственной записи → стор не меняется и поле не перерисовывается.
  - Ядро сообщает о режиме «только чтение» → виден баннер, переключатели ничего не пишут.
  - Ядро сообщает о карантине → уведомление одно на запись: его показывает вкладка, которая сохранила копию, а следующие вкладки и повторные чтения молчат.
  - Одновременно активны режим «только чтение» и карантин → оба сообщения в одной полосе над виджетами, баннер режима первым.
- **Verification:** тесты стора проходят на адаптере в памяти, включая контрактные сценарии.

### U6. Extension shell (WXT)

- **Goal:** собираются расширения MV3 для Chrome и Firefox, которые заменяют новую вкладку общей оболочкой.
- **Requirements:** R19, R20, R21, R22, R23; KTD2, KTD3, KTD4, KTD11, KTD22.
- **Dependencies:** U5.
- **Files:** создать `apps/extension/src/platform/extension-storage.ts`, `apps/extension/public/_locales/en/messages.json`, `apps/extension/public/_locales/ru/messages.json`; изменить `apps/extension/wxt.config.ts`, `apps/extension/src/entrypoints/newtab/index.html`, `apps/extension/src/entrypoints/newtab/main.tsx` и `package.json`; тест `apps/extension/src/platform/extension-storage.test.ts`.
- **Approach:**
  - Манифест как функция от браузера по KTD3: разрешения, `gecko`, категории данных из Data Flows, CSP. Скрипты сборки — в корневом `package.json`.
  - Адаптер хранилища поверх `browser.storage` и `storage.onChanged` проходит контрактный набор из `@momentum/core/testing`.
  - Режим `e2e` добавляет `key` и собирает в свою папку (KTD22).
  - В режиме `serve` манифест добавляет в `connect-src` адрес dev-сервера WXT (KTD3), а релизный манифест остаётся строгим.
  - `index.html` ставит `<meta name="referrer" content="no-referrer">`.
  - Только сборка для Chrome задаёт нижний отступ под футер (KTD11).
- **Execution note:** начать с короткого спайка и записать результаты в описание PR: высота футера Chrome 138+ на странице новой вкладки расширения; нет ли ошибок CSP на `chrome://extensions`; показывает ли Firefox предупреждение для `unlimitedStorage` при установке.
- **Patterns to follow:** страницы WXT о манифесте и публикации (Planning Sources).
- **Test scenarios:**
  - Контрактный набор хранилища проходит на fake-browser WXT.
  - Изменение в области `local` не доходит до подписчиков `sync`.
- **Verification:** `chrome-mv3` загружается распакованным на `chrome://extensions` без ошибок и предупреждений, `firefox-mv3` открывается на новой вкладке через `about:debugging`, а в релизной папке нет `key`.

### U7. Web shell (Vite)

- **Goal:** веб-демо собирается из той же оболочки, хранит данные под своим префиксом и закрыто той же CSP.
- **Requirements:** R29; KTD3, KTD4, KTD11.
- **Dependencies:** U5.
- **Files:** создать `apps/web/src/platform/web-storage.ts`; изменить `apps/web/vite.config.ts`, `apps/web/index.html` и `apps/web/src/main.tsx`; тест `apps/web/src/platform/web-storage.test.ts`.
- **Approach:**
  - `base: '/Momentum/'` под адрес GitHub Pages.
  - Адаптер `localStorage` по KTD4 проходит контрактный набор.
  - `index.html` ставит `<meta name="referrer" content="no-referrer">`, а мета-тег CSP добавляет в production-сборку плагин Vite с `apply: 'build'` (KTD3), так что dev-сервер с горячей перезагрузкой работает.
  - Платформа веба открывает закладки в новой вкладке (KTD11).
- **Test scenarios:**
  - Контрактный набор хранилища проходит на адаптере веба.
  - Ключи 2021 года (`name`, `isRussian`, `todoItems0`) не читаются и не меняются.
  - Событие `storage` для чужого ключа → ничего не происходит; с `key === null` → стор перечитывает всё.
  - Значение под префиксом с испорченным JSON → карантин по KTD6, а не исключение.
- **Verification:** сборка кладёт файлы в `apps/web/dist` с путями под `/Momentum/`, собранный `index.html` содержит мета-тег CSP, предпросмотр открывает оболочку без ошибок CSP в консоли, а dev-сервер работает с горячей перезагрузкой.

### U25. Playwright harness and smoke

- **Goal:** E2E на собранном расширении и на веб-демо запускается локально и в CI, а внешние запросы подменяются фикстурами.
- **Requirements:** R32, R42; KTD10, KTD22.
- **Dependencies:** U6, U7, U8.
- **Files:** создать `playwright.config.ts`, `e2e/support/extension-context.ts`, `e2e/support/external-routes.ts`, `e2e/support/axe.ts`, `e2e/extension/smoke.spec.ts`, `e2e/web/smoke.spec.ts`, `e2e/fixtures/`; изменить `.github/workflows/ci.yml` (задание E2E) и `package.json` (скрипт `e2e`).
- **Approach:**
  - Проекты Playwright и сборка в режиме `e2e` по KTD22. `external-routes.ts` — единственное место, где подменяются внешние хосты; следующие юниты добавляют туда свои фикстуры.
  - Перехват проверяется сразу: страница расширения делает `fetch` на подменённый хост и получает фикстуру. Если перехват не работает, сборка `e2e` получает адрес ленты на локальном сервере.
- **Patterns to follow:** руководство Playwright по расширениям Chrome и страница WXT о E2E (Planning Sources).
- **Test scenarios:**
  - Smoke расширения: `chrome-extension://<id>/newtab.html` показывает оболочку, в консоли нет ошибок, axe без нарушений.
  - Smoke веб-демо в Chromium, Firefox, WebKit и на экране 360 px: оболочка на месте, консоль чистая, axe без нарушений.
  - `fetch` со страницы расширения на подменённый хост возвращает фикстуру.
- **Verification:** `npm run e2e` зелёный у автора и в CI.

### U26. Build checks: manifest and Firefox lint

- **Goal:** CI ловит лишнее разрешение, тестовый `key` в релизе, ослабленную CSP и ошибку `web-ext lint`.
- **Requirements:** R20, R21, R22, R23; KTD3, KTD22.
- **Dependencies:** U6, U8.
- **Files:** создать `scripts/check-manifest.mjs`, `docs/qa/manual-checklist.md`; изменить `.github/workflows/ci.yml` и `package.json`; тест `scripts/check-manifest.test.ts`.
- **Approach:**
  - Проверка манифестов по KTD3 смотрит релизные папки и архивы обеих сборок: разрешения, `gecko`, категории данных, CSP и хосты `connect-src` по Data Flows, отсутствие `key`, `web_accessible_resources`, `externally_connectable` и `content_scripts`.
  - `web-ext lint` на `firefox-mv3`.
  - Ручной чек-лист: строка на каждое пользовательское требование и столбцы Chrome, Firefox и веб-демо.
- **Test scenarios:**
  - Подложенный манифест Firefox без `gecko.id` → проверка падает.
  - Лишнее разрешение `tabs` → падает.
  - Релизная папка или архив с `key` → падает.
  - CSP с `'unsafe-eval'` или с хостом в `connect-src`, которого нет в Data Flows → падает.
- **Verification:** обе проверки зелёные в CI, и каждая один раз упала на подложенном нарушении; это записано в описании PR.

### PR2: Widgets from 2021 and weather

Waits on: PR1 — нужен до старта: ветка PR2 начинается от main после слияния PR1.

Отдельный PR, потому что автор ревьюит каждый этап перед слиянием, а вместе с фундаментом дифф слишком велик для одного внимательного чтения.

### U9. Clock, date, greeting and name

- **Goal:** часы, дата и приветствие с именем работают как в 2021 году, но без его ошибок.
- **Requirements:** R1, R38; Parity Baseline; KTD5, KTD7, KTD8.
- **Dependencies:** U25, U27.
- **Files:** создать `packages/core/src/time/time-of-day.ts`, `packages/core/src/time/format.ts`, `packages/app/src/widgets/clock/Clock.tsx`, `packages/app/src/widgets/greeting/Greeting.tsx`; тесты `packages/core/src/time/time-of-day.test.ts`, `packages/core/src/time/format.test.ts` и `packages/app/src/widgets/greeting/Greeting.test.tsx`.
- **Approach:**
  - Границы времени суток задаются в ядре один раз; их используют приветствие, лента (U15) и фон (U17).
  - На вкладку работает один таймер, выровненный по секунде; тесты управляют временем фейковыми таймерами.
  - Имя правится на месте, сохраняется по blur и Enter, без пробелов по краям и не длиннее 40 символов; пустое имя показывает плейсхолдер и удаляет ключ.
- **Patterns to follow:** строки «Часы и дата» и «Приветствие» в Parity Baseline.
- **Test scenarios:**
  - Часы 0, 5, 6, 11, 12, 17, 18 и 23 → ночь, ночь, утро, утро, день, день, вечер, вечер.
  - Дата 2026-12-14 на русском → «Понедельник, 14 декабря»; на английском → «Monday, December 14».
  - 13:05:09 показывается в 24-часовом формате на обоих языках.
  - Вкладка открыта в 11:59:59 → в 12:00:00 приветствие само становится дневным.
  - Ввод «  Анна  » и Enter → сохранено «Анна», приветствие «Добрый день, Анна».
  - 41-й символ имени не вводится.
  - Пустое имя → плейсхолдер на месте, ключа в хранилище нет.
  - Имя изменилось в другой вкладке → эта вкладка показывает новое; если поле имени в фокусе, введённый текст остаётся.
  - После трёх смен языка активен ровно один таймер часов.
- **Verification:** тесты проходят, а E2E-smoke показывает время, дату и приветствие.

### U10. Quotes

- **Goal:** цитата печатается, меняется по кнопке и следует языку интерфейса.
- **Requirements:** R2, R42; KTD8, KTD10.
- **Dependencies:** U5.
- **Files:** создать `packages/core/src/quotes/quotes.ts`, `packages/core/src/quotes/en.json`, `packages/core/src/quotes/ru.json`, `packages/app/src/widgets/quote/Quote.tsx`; тесты `packages/core/src/quotes/quotes.test.ts` и `packages/app/src/widgets/quote/Quote.test.tsx`.
- **Approach:**
  - Наборы цитат берутся из тега `legacy-2021` (`momentum/#src/json/data.json` и `dataru.json`, формат `{quotes: [{quote, author}]}`) без изменения текста.
  - Цитата выбирается случайно и не повторяется дважды подряд.
  - Печать идёт по 50–70 мс на символ, а кнопка не работает во время печати, как в 2021 году. Смена языка прерывает печать и начинает новую цитату на новом языке.
  - Полный текст цитаты и автора доступен вспомогательным технологиям сразу: печатаемый текст скрыт от них (`aria-hidden`), область цитаты не озвучивается по мере печати, а у кнопки смены есть доступное имя.
- **Test scenarios:**
  - В английском наборе 88 цитат, в русском 82, у каждой есть текст и автор.
  - 1 000 выборов подряд → ни одна цитата не выпала два раза подряд.
  - Смена языка во время печати → печать остановлена, началась цитата на новом языке.
  - `prefers-reduced-motion: reduce` → цитата появляется целиком сразу.
  - Нажатие кнопки во время печати → ничего не меняется.
  - В момент начала печати доступный текст цитаты уже полный.
- **Verification:** тесты проходят, а кириллица есть только в `ru.json`.

### U11. Todos

- **Goal:** список задач 2021 года без его ошибок, который пишет каждую задачу отдельно.
- **Requirements:** R3, R38, R40; AE12; KTD5, KTD6, KTD7.
- **Dependencies:** U25, U27.
- **Files:** создать `packages/core/src/todos/todos.ts`, `packages/app/src/widgets/todos/TodoPanel.tsx`, `packages/app/src/widgets/todos/TodoIcon.tsx`; тесты `packages/core/src/todos/todos.test.ts`, `packages/app/src/widgets/todos/TodoPanel.test.tsx`, `e2e/extension/two-tabs.spec.ts` и `e2e/web/two-tabs.spec.ts`.
- **Approach:**
  - Каждая задача — отдельный ключ в `local` с ID и временем создания (KTD5).
  - Вкладки Active и Done со счётчиками, пустыми при нуле; Enter добавляет задачу; клик переносит её между вкладками с анимацией 500 мс, которую выключает `prefers-reduced-motion`.
  - Удаление одной задачи и меню Clear → All или Done в два шага, как в 2021 году.
  - Текст без пробелов по краям, не пустой и не длиннее 200 символов; число задач не ограничено.
- **Patterns to follow:** строка «Задачи» в Parity Baseline.
- **Test scenarios:**
  - «Buy milk» и Enter → задача в Active, счётчик 1.
  - «   » и Enter → ничего не сохранено.
  - Клик по задаче → она в Done, счётчики обновились.
  - Корзина у активной задачи → задача удалена, а не перенесена в Done.
  - Clear → Done удаляет только выполненные; Clear → All удаляет все.
  - 120 задач → все на месте после перезагрузки.
  - Covers AE12. Вкладка A добавляет задачу X, а вкладка B, открытая раньше, удаляет задачу Y → в обеих вкладках есть X и нет Y, и так же после перезагрузки (E2E с двумя страницами в расширении и в веб-демо).
  - Запись задачи не проходит схему → она в карантине, видно уведомление, остальные задачи на месте.
- **Verification:** тесты и E2E с двумя вкладками проходят в расширении и в веб-демо.

### U12. Bookmarks and favicons

- **Goal:** закладки принимают обычные адреса, отвергают опасные и показывают иконку сайта или букву.
- **Requirements:** R4, R5, R38; AE4, AE11; KTD5, KTD6, KTD7, KTD21.
- **Dependencies:** U25, U27.
- **Files:** создать `packages/core/src/bookmarks/url.ts`, `packages/app/src/widgets/bookmarks/LinksPanel.tsx`, `packages/app/src/widgets/bookmarks/BookmarkTile.tsx`, `packages/app/src/components/ExternalLink.tsx`; тесты `packages/core/src/bookmarks/url.test.ts` и `packages/app/src/widgets/bookmarks/LinksPanel.test.tsx`.
- **Approach:**
  - Правила адреса, проверки при чтении и иконки по KTD21; домен из punycode в читаемый вид переводит пакет `punycode`.
  - Каждая закладка — отдельный ключ в `local`; название не длиннее 50 символов.
  - Цель ссылки берётся из возможностей оболочки: в расширении та же вкладка, в веб-демо новая (KTD11). `ExternalLink` здесь появляется впервые, а потом его используют подписи фото, погоды и треков.
  - Кнопка удаления — соседний со ссылкой элемент, а не вложенный в неё; она видна при фокусе внутри плитки и всегда видна на сенсорных экранах. Форма добавления живёт в панели Links: поле названия, поле адреса с ошибкой под ним, Enter сохраняет.
- **Test scenarios:**
  - Covers AE11. `google.com` → сохранено `https://google.com/`, на плитке `google.com`.
  - Covers AE4. `javascript:alert(1)` → ошибка в поле, ничего не сохранено.
  - `localhost:3000` → сохранено `https://localhost:3000/`, на плитке буква, и запроса иконки нет.
  - `192.168.1.1` и `nas.local` → на плитке буква, запроса иконки нет.
  - `HTTPS://Example.COM/path` → принято, хост в нижнем регистре.
  - `ftp://files.example` и `data:text/html,hi` → отклонены.
  - « почта.рф » → принято; плитка показывает `почта.рф`, а хранится `xn--80a1acny.xn--p1ai`.
  - Пустое название → на плитке домен.
  - Ошибка загрузки иконки → заглавная первая буква названия.
  - Запись закладки с `javascript:` попала в хранилище в обход формы → она в карантине, плитки нет.
  - Закладка добавлена во вкладке A, другая удалена во вкладке B → обе правки видны в обеих вкладках.
  - Клавиатура: Tab доходит до ссылки и до кнопки удаления по отдельности, а Enter в форме сохраняет закладку.
- **Verification:** тесты проходят, а в сетевом журнале E2E иконки запрашиваются только у сайтов из закладок.

### U13. Settings panel: language and widgets

- **Goal:** панель настроек переключает язык и показывает или скрывает каждый виджет.
- **Requirements:** R6, R38, R42; KTD5, KTD8, KTD10.
- **Dependencies:** U25, U27.
- **Files:** создать `packages/app/src/panels/settings/SettingsPanel.tsx`, `packages/app/src/panels/settings/LanguageSection.tsx`, `packages/app/src/panels/settings/WidgetsSection.tsx`; тест `packages/app/src/panels/settings/SettingsPanel.test.tsx`.
- **Approach:**
  - Две вкладки, как в 2021 году: Main (язык и переключатели) и Images, которую добавляет U18.
  - Переключатели строятся из реестра виджетов: Weather и Audio появятся вместе с U14 и U20.
  - Скрытый Todolist прячет и свою иконку.
- **Test scenarios:**
  - Quote выключена → цитата не смонтирована, в `sync` записан ключ видимости, и другая вкладка тоже её прячет.
  - Todolist выключен → иконка задач скрыта.
  - EN → RU → подписи панели сразу на русском.
  - Клавиатура: Tab доходит до каждого переключателя, Space переключает, Escape закрывает панель и возвращает фокус.
- **Verification:** тесты проходят, а настройки переживают перезагрузку в обеих оболочках (E2E).

### U14. Weather

- **Goal:** погода для места, выбранного из подсказок, приходит из Open-Meteo и обновляется без лишних запросов.
- **Requirements:** R17, R18, R41; AE8, AE9; KTD5, KTD20.
- **Dependencies:** U13.
- **Files:** создать `packages/core/src/weather/geocoding.ts`, `packages/core/src/weather/forecast.ts`, `packages/core/src/weather/wmo.ts`, `packages/app/src/widgets/weather/Weather.tsx`, `packages/app/src/widgets/weather/CityPicker.tsx`, `packages/app/src/widgets/weather/icons/` (нужные SVG Meteocons и их `LICENSE`), `e2e/fixtures/open-meteo/`; изменить `packages/app/src/App.tsx` (провайдер TanStack Query) и `e2e/support/external-routes.ts`; тесты `packages/core/src/weather/geocoding.test.ts`, `packages/core/src/weather/forecast.test.ts` и `packages/app/src/widgets/weather/Weather.test.tsx`.
- **Approach:**
  - Запросы, кэш и сообщения по KTD20. TanStack Query держит состояние загрузки и ошибки, а свежесть определяет кэш в `local`.
  - Функции ядра получают `fetch` параметром (KTD4).
  - Фикстуры записываются с настоящих ответов Open-Meteo для запросов из тест-сценариев.
- **Test scenarios:**
  - Covers AE8. Интерфейс EN, ввод «Минск» → геокодинг вызван с `language=ru`, первая подсказка «Минск, Беларусь».
  - Covers AE9. Ввод `Brest` → подсказки «Brest, Belarus, Brest Region» и «Brest, France, Brittany»; выбор французского сохраняет его `id` и координаты.
  - Пустое поле и Enter → «Enter city name» на английском и его перевод на русском; место не изменилось.
  - Ответ 200 без `results` → сообщение «город не найден», прежнее место осталось.
  - Ошибка сети → сообщение «нет связи», которое отличается от «город не найден», и последний прогноз с пометкой «обновлено N мин назад».
  - Прогнозу меньше 30 минут → вторая вкладка не делает запросов; прогнозу больше 30 минут и вкладка стала видимой → один запрос.
  - Место изменилось в другой вкладке → эта вкладка делает один запрос для нового места и не показывает старый прогноз под новым именем.
  - Код WMO 61 → «Slight rain» и «Небольшой дождь» с иконкой дождя; код 0 при `is_day=0` → ночная иконка ясного неба.
  - Запрос прогноза содержит `wind_speed_unit=ms`.
  - Смена языка → имя города меняется без сетевого запроса.
  - Виджет скрыт → при загрузке страницы к Open-Meteo нет запросов.
  - Первый запуск без сохранённого места → погода для Минска (`id` 625144), а в `sync` ничего не записано.
  - Подпись «Weather data by Open-Meteo.com» со ссылкой есть на обоих языках.
- **Verification:** тесты на фикстурах проходят, а ручная проверка с живым API показывает погоду для Минска, Бреста во Франции и города, введённого кириллицей.

### PR3: Backgrounds and feed

Waits on: PR2 — нужен до старта: ветка PR3 начинается от main после слияния PR2.

Отдельный PR по той же причине: автор ревьюит каждый этап, а фоны вместе с конвейером и сайтом — самостоятельный большой дифф.

### U15. Feed schema and pipeline

- **Goal:** конвейер собирает проверенную ленту пейзажей Commons, где у каждого фото полная подпись и безопасные ссылки.
- **Requirements:** R7, R8, R9; F2; AE2; KTD13, KTD14.
- **Dependencies:** U3, U9.
- **Files:** создать `packages/core/src/photos/photo.ts`, `packages/core/src/feed/feed-schema.ts`, `packages/feed-pipeline/src/commons-client.ts`, `packages/feed-pipeline/src/categories.ts`, `packages/feed-pipeline/src/licenses.ts`, `packages/feed-pipeline/src/select.ts`, `packages/feed-pipeline/fixtures/`; изменить `packages/feed-pipeline/src/build-feed.ts`, `packages/core/package.json` (подпуть `./feed`) и `package.json` (скрипт `feed:build`); тесты `packages/core/src/photos/photo.test.ts`, `packages/core/src/feed/feed-schema.test.ts`, `packages/feed-pipeline/src/licenses.test.ts`, `packages/feed-pipeline/src/select.test.ts` и `packages/feed-pipeline/src/build-feed.test.ts`.
- **Approach:**
  - Модель фото с подписью общая для ленты, встроенного набора и Openverse: автор, ссылка на автора, код лицензии и её ссылка, страница источника, размеры, миниатюры по ширинам. В ней же тип «абсолютный URL `https:`» со списками разрешённых хостов и очистка подписи (KTD14).
  - Отбор, лицензии, состав и запросы по KTD13; время суток берётся из U9.
  - Команда `npm run feed:build -- --out <папка> --date <YYYY-MM-DD>` выходит с ошибкой и ничего не пишет, если какое-то время суток не набрало 20 фото.
- **Execution note:** сначала записать настоящие ответы MediaWiki API в фикстуры, потом писать отбор на них.
- **Test scenarios:**
  - Covers AE2. Файл без `Artist` или без лицензии → не попадает в ленту.
  - Файл из пейзажной категории, но не из Quality, Featured или Valued images → отброшен.
  - Файл, загруженный или исправленный 10 дней назад, и файл в категории на удаление → отброшены.
  - `Artist` со ссылкой на страницу участника Commons → в ленте имя текстом и эта ссылка; со ссылкой на внешний сайт → только имя.
  - Ссылка лицензии в метаданных ведёт на чужой сайт → в ленте ссылка, построенная из кода лицензии.
  - «CC BY-SA 4.0» → принят, а «CC BY-NC 2.0» → отброшен.
  - «Public domain» без ссылки → получает известную ссылку, а неизвестная строка лицензии → файл отброшен.
  - Портретное фото 3000×4000 и фото 1600×900 → отброшены.
  - Подпись с управляющими символами и символами направления текста → в ленте без них.
  - У файла есть и `Artist`, и отличный от него `Attribution` → в ленте подпись из `Attribution`, а ссылка на автора — из `Artist`.
  - Подпись длиннее предела → файл отброшен, а не обрезан.
  - Одна и та же дата дважды → одинаковая лента; следующая дата → другой выбор.
  - Время суток с 19 валидными фото → код выхода не ноль, файл не записан.
  - Результат проходит схему ядра, а миниатюры только с `thumb.wikimedia.org`, стандартной ширины и не шире оригинала.
  - Запросы идут последовательно, с User-Agent и `maxlag` (проверка на подменённом клиенте).
- **Verification:** запуск с живым Commons даёт 80 фото с подписями, а размер ленты разумен для загрузки на каждой проверке.

### U28. Bundled background set

- **Goal:** в пакете лежат по 4 фото CC0 или Public domain на каждое время суток с полной подписью: это фон первой вкладки и последний запасной путь.
- **Requirements:** R9, R10, R43; AE1; KTD15.
- **Dependencies:** U15.
- **Files:** создать `packages/app/src/assets/backgrounds/*.webp` и `packages/app/src/assets/backgrounds/backgrounds.json`; тест `packages/app/src/assets/backgrounds/backgrounds.test.ts`.
- **Approach:**
  - Фото выбираются из Commons по правилам KTD13, но только с лицензиями CC0 и Public domain.
  - Формат — WebP шириной 1 920 px, а весь набор весит не больше 4 MB.
  - Подписи лежат в `backgrounds.json` по модели фото из ядра.
- **Test scenarios:**
  - `backgrounds.json` проходит схему фото ядра, и у каждого времени суток ровно 4 фото.
  - Каждый файл из `backgrounds.json` существует, а лишних файлов в папке нет.
  - Лицензия каждого фото — CC0 или Public domain.
- **Verification:** набор весит не больше 4 MB, и каждое фото видно в предпросмотре со своей подписью.

### U16. Pages workflow: feed and 2021 build

- **Goal:** Pages этого репозитория публикуется из Actions с минимальными правами: в корне по-прежнему сборка 2021 года без MP3, а рядом лента.
- **Requirements:** R8, R36; F2; KTD12.
- **Dependencies:** U15.
- **Files:** создать `.github/workflows/pages.yml`, `scripts/assemble-site.mjs`; тест `scripts/assemble-site.test.ts`.
- **Approach:**
  - Запуск по расписанию раз в сутки, вручную и на push в main, если изменились файлы сайта, `packages/**` или `apps/web/**`.
  - Задание сборки по KTD12:
    1. Checkout main и отдельно ветки `gh-pages` на коммите `8fddeca`, оба с `persist-credentials: false`.
    2. `npm ci --ignore-scripts` и явный `wxt prepare`, затем сборка ленты.
    3. Сборка сайта скриптом `scripts/assemble-site.mjs` и `actions/upload-pages-artifact`.
  - Задание деплоя: только `actions/deploy-pages`, права `pages: write` и `id-token: write`, окружение `github-pages`, условие «main и не PR», группа `concurrency` `pages`.
  - Если лента не собралась, сайт выходит без неё, а запуск помечается упавшим (KTD12).
  - На PR тот же workflow выполняет только сборку и выкладывает сайт обычным артефактом.
- **Execution note:** сначала прогнать сборку сайта на PR как артефакт и проверить его содержимое.
- **Test scenarios:**
  - Ветка `gh-pages` и свежая лента → в корне `index.html` из 2021 года, лента в `feed/v1/feed.json`, а других файлов из main нет.
  - В собранном сайте нет ни одного `.mp3`.
  - Копия `gh-pages` не совпадает с коммитом `8fddeca` → сборка сайта падает.
  - Лента не собралась → сайт собран без ленты, флаг сбоя поднят.
- **Verification:** после переключения источника Pages ручной запуск публикует сайт: корень показывает сборку 2021 года, `/feed/v1/feed.json` отдаёт ленту с `access-control-allow-origin: *`, а в логе прогона у задания сборки нет прав на запись.

### U17. Background engine

- **Goal:** фон соответствует времени суток, листается стрелками, всегда подписан и не пропадает без сети.
- **Requirements:** R7, R9, R10, R43; F1; AE1, AE2, AE7; KTD14, KTD15.
- **Dependencies:** U9, U15, U25, U28.
- **Files:** создать `packages/core/src/feed/feed-client.ts`, `packages/app/src/widgets/background/Background.tsx`, `packages/app/src/widgets/background/Attribution.tsx`, `packages/app/src/widgets/background/image-loader.ts`, `e2e/fixtures/feed/`; изменить `e2e/support/external-routes.ts`; тесты `packages/core/src/feed/feed-client.test.ts`, `packages/app/src/widgets/background/image-loader.test.ts`, `packages/app/src/widgets/background/Background.test.tsx` и `e2e/extension/background.spec.ts`.
- **Approach:**
  - Клиент ленты и запасной путь картинки по KTD14 и KTD15; выбор источника по схеме из High-Level Technical Design.
  - Стрелки, случайный старт и поведение на границе суток — как в Parity Baseline.
  - Подпись выводится через `ExternalLink` в нижнем левом углу над строкой подвала и выше отступа оболочки (KTD11). Её ширина ограничена, длинный текст обрезается многоточием, а полный текст доступен по фокусу и наведению. Пока фон грузится, стрелки помечены `aria-busy`. В окне от 1 024 px подпись стоит в самой строке подвала рядом с кнопкой настроек, чтобы часы остались посередине, а в более узком — строкой выше. Стрелки стоят по бокам окна от 1 024 × 512 px, а в меньшем окне — перед подписью: по бокам они закрыли бы погоду или имя.
- **Test scenarios:**
  - Covers AE1. Ленты в кэше нет, сети нет → встроенное фото текущего времени суток с подписью.
  - Covers AE7. Лента в кэше, картинка падает с ошибкой → одна попытка со следующим фото ленты, затем встроенное фото; стрелки снова работают.
  - Covers AE2. Запись ленты без ссылки на лицензию → отброшена, остальные показываются.
  - Запись в кэше с миниатюрой не с поддомена `wikimedia.org` → отброшена при чтении.
  - Ленту проверяли меньше 6 часов назад → сетевого запроса нет; больше 6 часов назад → один запрос.
  - Лента с `version: 2` → не принята, кэш остался прежним.
  - Стрелка вперёд на последнем фото → первое, назад на первом → последнее.
  - Во время загрузки стрелки выключены, а по таймауту включаются.
  - Граница суток прошла при открытой вкладке → фон не сменился, а следующая стрелка листает фото нового времени суток.
  - Экран 1440 px при `devicePixelRatio` 2 → миниатюра 3840; 1280 px при 1 → миниатюра 1280.
  - Первая вкладка без ленты получила ленту в фоне → фон не сменился, а лента сохранена для следующей вкладки.
  - У каждого показанного фото третьих лиц, включая встроенные, есть автор, лицензия со ссылкой и ссылка на источник.
  - Самая длинная допустимая подпись на экранах 360 px и 1440 px → не налезает на цитату и строку подвала, а полный текст доступен по фокусу.
- **Verification:** тесты проходят, а E2E с фикстурной лентой и заблокированными картинками показывает встроенный фон с подписью.

### U18. File store and own photos

- **Goal:** пользователь добавляет свои фото, они хранятся только в его браузере и подписаны «Ваше фото».
- **Requirements:** R6, R11, R26; KTD7, KTD16, KTD18.
- **Dependencies:** U13, U17.
- **Files:** создать `packages/core/src/ports/files.ts`, `packages/core/src/ports/channel.ts`, `packages/app/src/platform/file-store.ts`, `packages/app/src/platform/indexeddb-files.ts`, `packages/app/src/platform/memory-files.ts`, `packages/app/src/platform/broadcast-channel.ts`, `packages/app/src/notices/StorageUnavailableNotice.tsx`, `packages/app/src/widgets/background/own-photos.ts`, `packages/app/src/panels/settings/ImagesSection.tsx`; тесты `packages/app/src/platform/file-store.test.ts`, `packages/app/src/widgets/background/own-photos.test.ts` и `packages/app/src/panels/settings/ImagesSection.test.tsx`.
- **Approach:**
  - Порты файлов и канала, хранилище по KTD18 и канал по KTD7; их же использует U21.
  - Импорт фото по KTD16.
  - Вкладка Images в настройках: выбор источника (лента, свои фото, теги), список своих фото с размером и удалением, добавление кнопкой или перетаскиванием.
- **Test scenarios:**
  - JPEG 6000×4000 → сохранён не больше 2 560 px по длинной стороне и показан с подписью «Ваше фото» без строки лицензии.
  - HEIC → сообщение со списком поддерживаемых форматов, ничего не сохранено.
  - SVG → отклонён с сообщением.
  - JPEG 1600×1200 → сохранён как есть, без перекодирования.
  - Пачка из пяти фото → пять записей с разными ID.
  - `QuotaExceededError` при записи после положительной оценки места → в базе нет ни файла, ни метаданных.
  - Источник «Свои фото», а своих фото на устройстве нет → фон из ленты и подсказка в настройках.
  - IndexedDB не открывается → фото хранятся в памяти, видно сообщение, что они пропадут при закрытии вкладки; после перезагрузки их нет, а фон берётся из ленты.
  - Вторая вкладка открывает базу новой версии → первая закрывает соединение и просит обновить страницу.
  - Удаление фото → его нет в базе и в списке, размер пересчитан, а другая вкладка обновила список через канал.
  - Сообщение канала, которое не проходит схему, → вкладка его игнорирует.
  - Стрелки при своих фото → ходят по всем своим фото независимо от времени суток.
- **Verification:** тесты на `fake-indexeddb` проходят, а ручная проверка в Firefox показывает сообщение R26 в постоянном приватном режиме и в приватном окне.

### U19. Openverse tags

- **Goal:** фон ищется в Openverse по тегам пользователя, с подписью и отметкой Openverse.
- **Requirements:** R9, R12; AE3; KTD17.
- **Dependencies:** U17, U18.
- **Files:** создать `packages/core/src/openverse/openverse.ts`, `e2e/fixtures/openverse/`; изменить `packages/app/src/panels/settings/ImagesSection.tsx`, `packages/app/src/widgets/background/Background.tsx` и `e2e/support/external-routes.ts`; тесты `packages/core/src/openverse/openverse.test.ts` и `packages/app/src/panels/settings/ImagesSection.test.tsx`.
- **Approach:**
  - Запрос, фильтры, кэш и ошибки по KTD17.
  - Поле тегов в Images видно, только когда выбран источник «Теги»; оно принимает теги через запятую и не длиннее 200 символов. Пока поле пустое, запроса к Openverse нет: фон берётся из ленты, а под полем видна подсказка ввести теги. Сообщения «ничего не найдено» и «Openverse недоступен» стоят там же, под полем.
  - Рядом с полем стоит строка о том, что поиск работает через API Openverse и Openverse проект не одобряет (KTD17).
  - Подпись фото дополняется отметкой «найдено через Openverse».
- **Test scenarios:**
  - Теги «mountains, lake» → запрос с этими словами и фильтрами KTD17; результат в кэше на 24 часа, вторая вкладка не делает запроса.
  - Теги изменились → новый запрос, хотя кэш старых тегов свежий.
  - Результат шириной 1600 px, без `creator` или с адресом `http:` → отброшен.
  - Результат StockSnap с `width: 5184` и ссылкой на превью 960 px → не показывается: провайдер исключён в запросе, а картинка уже 1 920 px после декодирования считается неудачной загрузкой.
  - Источник «Теги», поле пустое → запроса к Openverse нет, фон из ленты, под полем подсказка.
  - Covers AE3. Пустой ответ → фон из ленты, в настройках «по тегам ничего не найдено».
  - Covers AE3. 429, 5xx или таймаут → фон из ленты, в настройках «Openverse недоступен»; следующий запрос не раньше чем через час.
  - Показанное фото имеет автора, лицензию со ссылкой, ссылку на источник и отметку Openverse.
- **Verification:** тесты на фикстурах проходят, а ручная проверка с живым API показывает подходящие фото для двух-трёх наборов тегов.

### PR4: Music, public demo and docs

Waits on: PR3 — нужен до старта: ветка PR4 начинается от main после слияния PR3. До слияния PR4 должен работать деплой Pages из Actions, который автор включает при слиянии PR3.

Отдельный PR по той же причине: автор ревьюит каждый этап, а музыка, публичное демо и документация — последний самостоятельный дифф.

### U20. Player and starter tracks

- **Goal:** плеер с возможностями 2021 года и стартовым плейлистом свободных треков, который играет только в одной вкладке.
- **Requirements:** R14, R15, R39; KTD5, KTD7, KTD19.
- **Dependencies:** U13, U18.
- **Files:** создать `packages/app/src/widgets/player/Player.tsx`, `packages/app/src/widgets/player/Playlist.tsx`, `packages/app/src/widgets/player/use-player.ts`, `packages/app/src/assets/tracks/*.mp3`, `packages/app/src/assets/tracks/tracks.json`; тесты `packages/app/src/widgets/player/use-player.test.ts`, `packages/app/src/widgets/player/Player.test.tsx` и `e2e/extension/player-tabs.spec.ts`.
- **Approach:**
  - Стартовые треки, загрузка и поведение по KTD19; поведение плеера — как в Parity Baseline.
  - Длительность показывается только после загрузки метаданных.
  - Текущий трек, позиция и громкость лежат в `local` по KTD5; одну играющую вкладку обеспечивает канал из U18 (KTD7).
  - Лицензии треков выводятся через `ExternalLink`.
  - Трек не загрузился или не играет → короткое сообщение и переход к следующему треку. Если подряд не сыграл ни один трек, плеер останавливается с сообщением, а не идёт по кругу.
  - Каждая вкладка держит свой трек, а устройство хранит трек, место и громкость той вкладки, что играла или выбирала последней: «вперёд» в одной вкладке не обрывает музыку в другой. Пока музыка играет, устройство держит трек и место играющей вкладки, даже если в другой выбрали другой трек: новая вкладка открывает то, что звучит, а выбор без запуска остаётся в своей вкладке до Play. Вкладка, которую остановила музыка в другой, своё место не пишет.
  - Свой трек читается из браузера, только когда нужен звук. Трек, который не прочитался, ведёт себя как трек, который не играет: сообщение и следующий трек, а следующее нажатие Play читает его заново.
  - Место пишется ещё на паузе и когда отпущен ползунок позиции. Выключенный звук не хранится, как в 2021 году.
  - Отдельный `use-player.test.ts` не понадобился: хук проверяется через `Player.test.tsx`, где `<audio>` заменён тестовой подменой (`packages/app/src/testing/fake-media.ts`), потому что happy-dom звук не играет.
  - Плеер заметно предлагает «Добавить музыку»; саму функцию даёт U21.
- **Test scenarios:**
  - Первый запуск → стартовый плейлист из 3–5 треков, у каждого видны автор и ссылка на лицензию.
  - Play, затем «вперёд» на последнем треке → первый трек; конец трека → следующий начинается сам.
  - Громкость по умолчанию 25 %; mute при нулевой громкости и снятие mute → 30 %, если сохранённой громкости нет.
  - До загрузки метаданных вместо длительности плейсхолдер, а не «1:00».
  - Позиция пишется не чаще раза в 5 с и на `pagehide`; новая вкладка открывает тот же трек на той же позиции без автозапуска.
  - Вкладка A играет, во вкладке B нажат play → A на паузе, и позицию пишет только B (E2E с двумя страницами).
  - Виджет Audio скрыт во время воспроизведения → музыка на паузе.
  - Сохранённого трека больше нет → выбран первый доступный с позиции 0, ошибки нет.
  - Трек не загружается, например офлайн в веб-демо или файл повреждён, → видно сообщение, и играет следующий трек.
- **Verification:** тесты проходят, а ручная проверка звука в Chrome и Firefox подтверждает переходы и громкость.

### U21. Own music

- **Goal:** пользователь добавляет свою музыку кнопкой или перетаскиванием, видит занятое место и удаляет треки.
- **Requirements:** R13, R16, R26; F3; AE5, AE10; KTD18, KTD19.
- **Dependencies:** U18, U20.
- **Files:** создать `packages/app/src/widgets/player/import/import-tracks.ts`, `packages/app/src/widgets/player/import/AddMusic.tsx`, `packages/app/src/platform/page-drop-guard.ts`, `e2e/fixtures/audio/`; тесты `packages/app/src/widgets/player/import/import-tracks.test.ts`, `packages/app/src/platform/page-drop-guard.test.ts`, `e2e/extension/own-music.spec.ts` и `e2e/web/own-music.spec.ts`.
- **Approach:**
  - Проверка файла, пределы и запись по KTD18 и KTD19; свои треки стоят в плейлисте перед стартовыми.
  - После пачки файлов виден итог, например «Добавлено 3 из 5: два файла не поддерживаются».
  - Плеер показывает, сколько места занимают свои треки, и даёт удалить каждый.
  - Защита от перетаскивания действует на всю страницу (KTD19). Пока плеер скрыт, брошенный файл отклоняется курсором и ничего не открывает; ссылка или текст, брошенные на фон, тоже не уводят вкладку, а поля ввода принимают их как обычно.
  - Свои треки лежат в том же хранилище, что и фото, с пометкой вида файла; предел 1 GB считает фото и музыку вместе. Итог пачки и подсказка про перетаскивание видны прямо в карточке плеера.
  - Веб-тест своей музыки берёт WAV и пропускается только в WebKit от Playwright для Windows: эта сборка не открывает ни одного аудиофайла. Расширение проверяется на MP3.
- **Test scenarios:**
  - Три MP3 через кнопку → треки скопированы и стоят в плейлисте перед стартовыми.
  - Пачка из пяти файлов, где один FLAC не играет в этом браузере, а один PDF → итог «Добавлено 3 из 5».
  - Файл 60 MB → отклонён; файл, с которым сумма превысит 1 GB, → отклонён.
  - Covers AE10. PDF брошен на фон → страница на месте, видно сообщение; MP3 брошен на фон → трек добавлен в плеер.
  - Удалён играющий трек → воспроизведение остановлено, выбран следующий, занятое место уменьшилось.
  - Covers AE5. IndexedDB недоступна → треки играют до закрытия вкладки, а плеер объясняет, почему они не сохранятся.
  - Перезапуск контекста браузера → треки в списке и играют (E2E в Chromium).
- **Verification:** тесты и E2E с добавлением фикстурного MP3 проходят в расширении и в веб-демо.

### U22. Public web demo

- **Goal:** техлид открывает демо по ссылке с телефона или компьютера, а сборка 2021 года переезжает на `/2021/`.
- **Requirements:** R29, R36, R44; AE6; KTD11, KTD12.
- **Dependencies:** U7, U12, U14, U16, U17, U21.
- **Files:** создать `apps/web/src/DemoNote.tsx`, `e2e/web/mobile.spec.ts`, `e2e/web/demo.spec.ts`; изменить `apps/web/src/main.tsx`, `packages/app/src/layout/*.tsx`, `.github/workflows/pages.yml`, `scripts/assemble-site.mjs` и `scripts/assemble-site.test.ts`.
- **Approach:**
  - Закрываемая пометка о демо приходит в раскладку через слот оболочки (KTD11); закрытие запоминается в `local`.
  - Раскладку от 360 px задаёт U5; здесь она проверяется на реальном содержимом всех виджетов в трёх движках, и найденные проблемы правятся в `packages/app/src/layout/`.
  - Workflow собирает `apps/web` в корень сайта, а сборку 2021 года без MP3 кладёт в `/2021/`; лента остаётся на прежнем адресе.
  - Сделано так: пометка рисует свою рамку и стоит после уведомлений хранилища, а закрытая не оставляет пустой полосы. `@momentum/app` отдаёт оболочкам `useTranslation`, `useLocalData` и `useLocalValue`, а Tailwind собирает классы и из `apps/web/src`. Сборка сайта отказывается работать без собранного демо и со страницей 2021 года, которая просит что-то от корня: под `/2021/` такой путь сломался бы. Клик по закладке уже проверяет `e2e/web/bookmarks.spec.ts`, поэтому `demo.spec.ts` его не повторяет.
- **Test scenarios:**
  - Экран 360×740 в Chromium, Firefox и WebKit → нет горизонтальной прокрутки, все виджеты и панели доступны.
  - Пометка о демо закрыта → после перезагрузки её нет.
  - Клик по закладке в веб-демо → сайт открылся в новой вкладке, демо осталось открытым.
  - Covers AE6. В веб-демо добавлена закладка и изменены настройки → настройки лежат в `localStorage` под `momentum:v1:`, а у закладки иконка сайта или буква.
  - Сборка сайта → в корне `index.html` демо, в `/2021/` сборка 2021 года с рабочими относительными путями и без `.mp3`, а `/feed/v1/feed.json` на месте.
- **Verification:** после слияния и деплоя корень открывает демо на телефоне, `/2021/` показывает сайт 2021 года, а лента отдаётся по прежнему адресу.

### U23. README and ADRs

- **Goal:** техлид за пару минут понимает проект по README и находит ключевые решения в ADR.
- **Requirements:** R30, R31.
- **Dependencies:** U22.
- **Files:** изменить `README.md`; создать `docs/adr/0001-build-tool.md`, `docs/adr/0002-core-and-shells.md`, `docs/adr/0003-data-storage.md`, `docs/adr/0004-background-sources.md`, `docs/adr/0005-music-licensing.md`.
- **Approach:**
  - README на английском:
    - ссылки на демо и на версию 2021 года: `/2021/` и тег `legacy-2021`;
    - схема архитектуры на mermaid, команды сборки и тестов;
    - что делать после ответа «Change it back» и зачем нужно `unlimitedStorage`;
    - какие данные уходят из браузера — таблица Data Flows вместе с UUID в `Origin` у Firefox и cookie при запросе иконок;
    - благодарности: Commons, Openverse с оговоркой, что Openverse проект не одобряет, Open-Meteo, Meteocons, шрифт, стартовые треки и источник цитат.
  - ADR коротко описывают контекст, решение и последствия:
    - сборщик — KTD1–KTD3;
    - архитектура — KTD1 и KTD4;
    - хранение — KTD5–KTD7;
    - фоны — Key Decision о фонах и KTD12–KTD17;
    - музыка — KTD18 и KTD19.
- **Test expectation:** none -- документация.
- **Verification:** читатель с чистого клона собирает обе сборки командами из README, и все ссылки открываются.

---

## Verification Contract

Команды создают юниты, указанные в таблице; до этого в репозитории их нет. Каждая автоматическая проверка один раз доказывается на подложенном нарушении, и это записывается в описании PR.

| Проверка | Команда | Создаёт | С какого PR |
|---|---|---|---|
| Установка | `npm ci` | U2 | PR1 |
| Типы | `npm run typecheck` (сначала `wxt prepare`) | U24 | PR1 |
| Линтер, слои и форматирование | `npm run lint` | U2, U24 | PR1 |
| Юнит- и компонентные тесты | `npm test` | U24 | PR1 |
| Сборки | `npm run build` → `apps/extension/.output/chrome-mv3`, `apps/extension/.output/firefox-mv3`, `apps/web/dist` | U24, U6, U7 | PR1 |
| Правила UI и кириллица | `npm run check:ui`: скрипт на Node ищет нарушения KTD9 в `packages/ui` и кириллицу в коде вне данных (KTD8) | U4 | PR1 |
| E2E | `npm run e2e` (нужны браузеры Playwright) | U25 | PR1 |
| Манифесты | `npm run check:manifest` | U26 | PR1 |
| Firefox | `npm run lint:firefox` (`web-ext lint`) | U26 | PR1 |
| Лента | `npm run feed:build -- --out <папка>` | U15 | PR3 |
| Ручной чек-лист | `docs/qa/manual-checklist.md` в Chrome, Firefox и веб-демо | U26 | перед каждым слиянием, для требований этого PR |

---

## Definition of Done

**Весь план**

- Все требования R1–R44, кроме R35 и R37, выполнены, и каждое прослеживается до юнита и его проверок; R35 и R37 автор выполнил как условия слияния.
- Все проверки Verification Contract зелёные на последнем PR, и Success Criteria выполнены.
- Ветка `gh-pages` по-прежнему указывает на `8fddeca`, а ветка `momentum` — на `9bd2b2b`, и ни один архив не отправлен в магазины.
- Настройки репозитория из условий слияния выполнены: права `GITHUB_TOKEN` по умолчанию только на чтение, правила защищают `gh-pages`, `momentum` и `legacy-2021`, окружение `github-pages` деплоит только из main.
- Каждый внешний хост в коде есть в таблице Data Flows, а таблица совпадает с манифестом и README.
- В диффе нет следов брошенных попыток: закомментированных блоков, неиспользуемых экспортов, зависимостей и вариантов.
- Код следует соглашениям автора: LF, имена от трёх символов (кроме `_`, `x` и `y`), `const` по умолчанию, никаких паттернов до второго вызова; кириллица только в данных (KTD8).
- README и ADR описывают итоговое состояние, а не план.

**Каждый PR**

| PR | Готово, когда |
|---|---|
| PR1 | обе сборки и веб-демо открывают пустую оболочку без ошибок; R19–R23, R24 для настроек и локальных данных, R25, R33, R34 и R40 закрыты тестами и проверками; все проверки CI зелёные и каждая доказана на подложенном нарушении |
| PR2 | R1–R5, R6 для языка и виджетов этого PR, R17, R18, R38, R41 и R42 для элементов этого PR проходят ручной чек-лист в Chrome, Firefox и веб-демо; сценарий с двумя вкладками зелёный |
| PR3 | R6 для источника фона, R7–R12, R24 и R26 для фото, R42 для новых элементов и R43 проходят чек-лист; лента опубликована по адресу из KTD12, а корень сайта по-прежнему показывает сборку 2021 года без MP3 |
| PR4 | R6 для переключателя Audio, R13–R16, R24 и R26 для треков, R39, R42 для новых элементов и R44 проходят чек-лист; демо открывается в корне на телефоне, сборка 2021 года — на `/2021/`; R30 и R31 выполнены |

**Каждый юнит**

- Тест-сценарии юнита написаны и проходят, а результат из поля **Verification** наблюдался.
