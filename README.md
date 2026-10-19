# Publish Nest In PG on Netlify

This version is prepared for Netlify. It keeps the original design and property content, replaces the Cloudflare Worker with a Vite/React build, and runs the visitor counter in a Netlify Function backed by Netlify Blobs. No separate database account, Cloudflare configuration, secret key, or SQL migration is needed.

## Easiest route: upload the complete project while logged in

1. Create a Netlify account, select its Free plan if offered, and sign in at <https://app.netlify.com/login>.
2. Extract `nest-in-pg-netlify.zip`. Open the extracted folder and locate **the `nest-in-pg-netlify` folder containing `package.json` and `netlify.toml`**.
3. While signed in, open <https://app.netlify.com/drop>.
4. Drag that complete `nest-in-pg-netlify` folder into the upload area. Netlify's logged-in project upload supports projects that require a build. Let it install dependencies, run the build, and deploy the function.
5. Open the resulting public `netlify.app` address. Use **Customize** under the preview URL to choose an available project name, such as `nest-in-pg-yeswanthpur`.
6. Scroll to the bottom. The visitor counter should display a number, rather than "temporarily unavailable". The first visit creates its storage automatically. Open another browser or private window and wait up to 30 seconds for the total to update.

**Upload the full source folder, not just `dist`, `public`, an old Sites archive, or the ZIP file without extracting it.** A static-only upload can show the page while omitting its server function. Confirm the deployed project's Functions page includes `visitors`. If your dashboard's upload flow publishes static files only or fails to build the function, use either route below; do not treat a visible homepage alone as proof the counter is deployed.

Official instructions: <https://docs.netlify.com/manage/projects/add-new-project/#use-drag-and-drop-to-publish>

## Alternative: import from GitHub

Upload the contents of this folder to a GitHub repository with `package.json` and `netlify.toml` at the repository root. On Netlify choose **Add new project → Import an existing project**, select GitHub, and select the repository. Netlify reads these settings from `netlify.toml`:

| Setting | Value |
| --- | --- |
| Build command | `npm run build` |
| Publish directory | `dist` |
| Functions directory | `netlify/functions` |
| Node version | `24` |

This route also redeploys when you push future edits.

## Alternative: publish from your computer without GitHub

Install Node.js 24 from <https://nodejs.org>, then open a terminal in this folder:

```sh
npm ci
npm run deploy
```

The pinned Netlify CLI will run the build, prompt you to log in and select/create a project, and deploy both static assets and the function. Complete the login in your own browser. You do not need to paste passwords or API tokens into chat. Select your existing Netlify project on future deployments to preserve its visitor data.

`npm run deploy:preview` creates a draft deployment instead of publishing production. This project uses a site-wide counter store; previews on the same Netlify project share that counter.

CLI reference: <https://cli.netlify.com/commands/deploy/>

## Local development and tests

```sh
npm ci
npm run dev
npm test
npm run build
```

Open the Local URL printed by Vite (normally <http://127.0.0.1:5180>). The official Netlify Vite plugin emulates the Function and Blobs locally without connecting to production data. `npm run preview` serves only the built frontend; use `npm run dev` when testing the counter.

## How the visitor count works

- Browser-session visits, not verified unique people. Automated traffic can be included.
- One session gets counted once while its identifier is retained. Closing the browser session or returning after 24 hours of inactivity may start another counted visit.
- The frontend sends a heartbeat every 30 seconds while visible. Active visitors are sessions seen in the preceding two minutes.
- A site-wide Netlify Blobs store named `nest-in-pg-visitors-v1` persists across deployments. The `counts` blob holds the aggregate and hashed session heartbeats.
- Strong reads and conditional ETag writes prevent simultaneous visits from overwriting each other's increments. On storage failure, the UI reports unavailable; it never invents numbers.
- Session hashes and timestamps are pruned after 24 hours of inactivity on the next counter request. The aggregate total is retained. This code does not store visitor names, IP addresses, emails, or raw session IDs.
- This single-document design is intended for modest traffic at a PG marketing site. Netlify's free usage allowances apply to requests, functions, and storage. It does not promise unlimited free hosting.
- New Netlify projects start at zero. The earlier local test counts and Cloudflare data are not imported.

Storage reference: <https://docs.netlify.com/build/data-and-storage/netlify-blobs/>

## Metadata and editing

The build uses Netlify's `URL` environment variable for canonical and social-image URLs. If you later add a custom domain, set the optional `SITE_URL` environment variable to your full HTTPS address and redeploy. No domain purchase is required to use the provided `netlify.app` address.

Edit content in `src/App.tsx`, styling in `src/styles.css`, and photos in `public/images`. The Google rating/review count remains a clearly dated snapshot, not a live Google API feed. Current rent and amenities should be confirmed by the owner before publishing new claims. Visit preferences are not submitted as a booking; visitors confirm by calling the property.

Prepared 19 October 2026. The project is not yet published to a Netlify account. Hosted storage and deployment must be confirmed after you deploy.
