# Медитации

Веб-приложение для прослушивания аудиопрактик. Работает в браузере и ставится на телефон как PWA (иконка на домашнем экране, работа без интернета). Живёт на https://calm-harbor.online.

## Стек

- **Vite + React + TypeScript**
- **vite-plugin-pwa** (Workbox): манифест и service worker
- Шрифт Outfit лежит в сборке (`@fontsource/outfit`, статические начертания 300, 400, 500), внешних запросов нет. Вариативный файл не использовать: в режиме блокировки айфон рисует его самым тонким начертанием

Нативных сборок (Capacitor) нет: их заменила PWA.

## Запуск

```bash
npm install
npm run dev        # http://localhost:5173, hot reload, без service worker
npm run build      # сборка в dist/
npm run preview    # http://localhost:4173, собранная версия с service worker
npm run test:e2e   # сборка + проверки в headless Chrome (плеер и офлайн)
```

Офлайн и установку проверять только через `build` + `preview`: в `dev` service worker выключен.

## Что умеет плеер

- **Режим воспроизведения**: правая кнопка плеера переключает по кругу три режима.
  1. Остановиться после трека (по умолчанию)
  2. Играть подряд (в конце списка останавливается)
  3. Повторять текущий
- **Скорость** 0.9-1.1×, кнопки − и + с шагом 0.01, нажатие на цифру сбрасывает на 1.00×.
- **Запоминает** последний трек, позицию в нём, режим и скорость (`localStorage`, ключ `meditation:state:v1`). После перезагрузки плеер открывается на паузе в том же месте.
- **Экран блокировки и гарнитура**: play/pause, перемотка, предыдущий и следующий трек (Media Session API).
- **Офлайн**: кнопка «Скачать для офлайна» под списком кладёт все записи в кеш браузера (около 160 МБ). Без неё офлайн открывается только оболочка приложения, записи нет.

## Айфон: известные ограничения

- **Режим блокировки (Lockdown Mode)** убирает из браузера Cache API и service worker. Офлайн в нём не работает совсем, под списком вместо кнопки стоит строка с причиной. Приложение с иконки исключить из режима нельзя (в Settings → Privacy & Security → Lockdown Mode → Customize Web Sites его нет в списке). Исключение для сайта в Safari: кнопка меню страницы в адресной строке → «⋯» → Website Settings.
- **Продолжение с экрана блокировки после паузы** идёт без звука при бегущем таймере. Паузу ставить из приложения: там она работает. Простая блокировка экрана воспроизведению не мешает. Проверено на айфоне с режимом блокировки 2026-12-02, без него не проверялось. Явный `mediaSession.playbackState` (0.1.2) и `navigator.audioSession.type = 'playback'` (0.1.3) не помогли, больше не чиним.

## Структура

- `src/App.tsx`: весь интерфейс и логика плеера
- `src/tracks.ts`: список треков, пути к файлам, длительности, обложки
- `src/offline.ts`: скачивание записей в кеш
- `vite.config.ts`: настройки PWA (манифест, что кешируется)
- `e2e/`: проверки в headless Chrome (`puppeteer-core`, нужен установленный Google Chrome)
- `NEXT_SESSION.md`: промт со следующими фичами
- `public/audio/`: MP3 и обложки, см. `public/audio/README.md`
- `public/icons/`: иконки приложения, исходник `icon.svg`
- `public/bg-app.webp`, `public/bg-player.webp`: фоны

Исходники картинок (PNG) и записей в оригинальном качестве лежат рядом с репозиторием: `../meditation images/` и `../meditation tracks/`.

## Как добавить или заменить трек

1. MP3 в 128 kbps положить в `public/audio/track-NN.mp3`:
   ```bash
   ffmpeg -i source.mp3 -vn -codec:a libmp3lame -b:a 128k public/audio/track-09.mp3
   ```
2. Добавить запись в `src/tracks.ts`: длительность в `duration` (`ffprobe` покажет секунды), цвет линии прогресса в `accent`.
3. Обновить `OFFLINE_SIZE_MB` в `src/offline.ts`, если общий объём заметно изменился.

Если заменить файл под тем же именем, у тех, кто уже скачал записи для офлайна, останется старая версия, пока они не нажмут «Удалить» и не скачают снова. Проще дать новому файлу новое имя.

Картинки конвертировать в WebP: `cwebp -q 82 -m 6 in.png -o out.webp`.

## Версии

Каждое изменение, которое уходит на сервер, это один коммит `version X.Y.Z: описание` с той же версией в `package.json` и тегом `vX.Y.Z`. Последняя цифра для правок, средняя для новых возможностей. Откат: `git checkout vX.Y.Z && npm ci && npm run build`, затем деплой.

## Деплой

Сайт раздаёт nginx на сервере `hetzner-eu` (запись в `~/.ssh/config`, на его IP смотрит домен). Сборка копируется вручную:

```bash
npm run build
scp -r dist/* hetzner-eu:/var/www/html/
```

Каталог `/var/www/html` взят из истории шелла за апрель 2026 (тогда деплой шёл на другой хост) и на текущем сервере не проверен: перед первым деплоем посмотреть `root` в конфиге nginx.

`scp` не удаляет старые файлы на сервере: прежние `bg-app.png`, `bg-player.png`, `audio/covers/*.png` и старые `assets/index-*.js|css` остаются лежать (около 20 МБ). Они не мешают, их можно удалить руками.

### Кеширование в nginx

Сейчас сервер не отдаёт заголовков кеширования. Рекомендуемый блок внутри `server { ... }`:

```nginx
# Hashed build files never change under the same name
location /assets/ {
    add_header Cache-Control "public, max-age=31536000, immutable";
}

location /audio/ {
    add_header Cache-Control "public, max-age=2592000";
}

location ~* \.(webp|png|svg)$ {
    add_header Cache-Control "public, max-age=604800";
}

# nginx 1.18 does not know this extension and serves it as octet-stream
location = /manifest.webmanifest {
    default_type application/manifest+json;
    add_header Cache-Control "no-cache";
}

# Must always be revalidated, otherwise app updates do not reach users
location ~* (sw\.js|registerSW\.js|workbox-.*\.js|manifest\.webmanifest|index\.html)$ {
    add_header Cache-Control "no-cache";
}
```

Обновление приложения доходит до пользователей само: service worker скачивает новую версию в фоне, она применяется при следующем открытии.
