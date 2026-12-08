<p align="center">
  <img src="src-tauri/icons/icon.png" alt="Iodine logo" width="128">
</p>

<h1 align="center">Iodine</h1>

<p align="center">Your personal PDF library.</p>

<p align="center">
  <img alt="Tauri 2" src="https://img.shields.io/badge/Tauri-2-24C8DB?logo=tauri&logoColor=white">
  <img alt="Svelte 5" src="https://img.shields.io/badge/Svelte-5-FF3E00?logo=svelte&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white">
  <a href="LICENSE"><img alt="MIT License" src="https://img.shields.io/badge/License-MIT-green.svg"></a>
</p>

Iodine is a desktop and mobile app for keeping, organizing, and reading your PDF books. Your library is stored locally on your device.

## Screenshots

<p align="center">
  <img src="static/Screenshot%202026-12-08%20153214.png" alt="Iodine library in the Mentaiko theme" width="48%">
  <img src="static/Screenshot%202026-12-08%20153234.png" alt="Iodine splash screen" width="48%">
</p>
<p align="center">
  <img src="static/Screenshot%202026-12-08%20153251.png" alt="Iodine library in the Indigo Sky light theme" width="48%">
  <img src="static/Screenshot%202026-12-08%20153301.png" alt="Iodine library in the Night Sky theme" width="48%">
</p>
<p align="center">
  <img src="static/Screenshot%202026-12-08%20153308.png" alt="Iodine library in the Black and Blue theme" width="48%">
  <img src="static/Screenshot%202026-12-08%20153317.png" alt="Iodine library in the Mentaiko theme" width="48%">
</p>

## Features

- Add books with a title, author, year, notes, and an attached PDF.
- Organize books into shelves and mark favorites with bookmarks.
- Search by title, author, all fields, or exact match.
- Read PDFs in the built-in viewer, with page navigation and zoom.
- Resume reading from the last page opened.
- Choose from multiple color themes.
- Export and import library data as JSON.
- Keep book records in a local SQLite database and PDF copies in app storage.

## Getting started

### Prerequisites

- Node.js and npm
- Rust and the platform prerequisites for [Tauri](https://v2.tauri.app/start/prerequisites/)
- For Android builds: Android Studio, Android SDK/NDK, and a compatible JDK

### Run locally

```sh
npm install
npm run tauri -- dev
```

To run only the frontend in a browser:

```sh
npm run dev
```

### Build

```sh
npm run check
npm run build
npm run tauri -- build
```

To create an Android APK:

```sh
npm run tauri -- android init
npm run tauri -- android build --apk --target aarch64
```

Android release builds need a signing keystore. Keep the keystore and its passwords private, back them up securely, and never commit them to the repository.

## Tech stack

- [Tauri 2](https://v2.tauri.app/) for native desktop and mobile app shells
- [Svelte 5](https://svelte.dev/) and [TypeScript](https://www.typescriptlang.org/) for the interface
- SQLite for the local library database
- [PDF.js](https://mozilla.github.io/pdf.js/) for PDF rendering

## License

Iodine is released under the [MIT License](LICENSE).
