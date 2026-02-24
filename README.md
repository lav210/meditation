# Медитации

Кроссплатформенное приложение для прослушивания медитаций: **браузер**, **Android**, **iOS**. Все аудиофайлы хранятся внутри приложения.

## Стек

- **Vite + React + TypeScript** — веб-приложение
- **Capacitor** — сборка нативных приложений для Android и iOS из того же кода

## Быстрый старт

### 1. Установка

```bash
npm install
```

### 2. Аудиофайлы

Положите 10 MP3-файлов в папку `public/audio/` с именами:

`meditation-01.mp3` … `meditation-10.mp3`

Названия треков настраиваются в `src/tracks.ts`.

### 3. Запуск в браузере

```bash
npm run dev
```

Откройте http://localhost:5173

### 4. Сборка для браузера

```bash
npm run build
npm run preview
```

### 5. Сборка под Android и iOS

После первой сборки веб-приложения добавьте платформы и откройте студии:

```bash
npm run build
npx cap add android
npx cap add ios
npx cap sync
npx cap open android   # Android Studio
npx cap open ios       # Xcode (только на macOS)
```

Дальше в Android Studio или Xcode соберите и запустите приложение на устройстве или эмуляторе.

Удобная команда после изменений: `npm run build:mobile` (сборка + `cap sync`).

## Как тестировать на MacBook

### 1. Сначала — веб (проще всего)

В терминале из папки проекта:

```bash
npm run dev
```

Открой в браузере **http://localhost:5173** — увидишь приложение, можно кликать треки и слушать. Меняешь код — страница обновляется сама (hot reload).

Проверить «продакшен»-сборку:

```bash
npm run build
npm run preview
```

Открой **http://localhost:4173** — это уже собранная версия, как будет в мобильных приложениях.

### 2. Потом — iOS (симулятор в Xcode)

Нужен установленный **Xcode** (из App Store). Один раз настраиваем проект:

```bash
npm run build
npx cap add ios
npx cap sync
npx cap open ios
```

В Xcode выбери симулятор (например iPhone 16) и нажми ▶ Run. После правок в коде:

```bash
npm run build:mobile
npx cap open ios
```

и снова Run в Xcode.

### 3. Android (эмулятор в Android Studio)

Нужны **Android Studio** и настроенный эмулятор. Один раз:

```bash
npm run build
npx cap add android
npx cap sync
npx cap open android
```

В Android Studio открой эмулятор и нажми Run. После правок:

```bash
npm run build:mobile
npx cap open android
```

и снова Run.

Итого: начинай с **веба** (`npm run dev`), вноси правки, потом подключай iOS и Android, когда будешь готов.

## Структура

- `src/` — исходный код приложения
- `src/tracks.ts` — список треков и пути к файлам
- `public/audio/` — папка для MP3 (файлы копируются в сборку как есть)
- `capacitor.config.ts` — настройки Capacitor (id приложения, имя, папка сборки)

## Требования для мобильной сборки

- **Android**: Android Studio, JDK 17+
- **iOS**: Xcode (только на macOS), CocoaPods
