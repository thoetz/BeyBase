# BeyBase

BeyBase is a React and Vite app for tracking Beyblade parts and saved builds.

## Local development

```sh
npm ci
npm run dev
```

## GitHub Pages

The site is configured for the `thoetz/BeyBase` repository and deploys to
GitHub Pages when changes are pushed to `main` or `thoetz-hello-beybase`.
The deployment workflow builds the app and publishes `dist/`.

Once Pages is enabled for the repository, the site is available at
https://thoetz.github.io/BeyBase/.

Collection data is currently stored in each browser's local storage, so it
does not automatically sync between devices.
