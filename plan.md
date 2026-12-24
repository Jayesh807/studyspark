# StudySparks Admin Panel

**Status** — Proposed implementation plan. No migration, deployment or configuration change is part of this document.

**Goal** — Give the site owner one place to update the logo, favicon, social links, banners and announcements. After the initial deployment, the owner can publish these changes without rebuilding or redeploying the website.

## 1. Scope and data boundaries

| Area | Decision |
| --- | --- |
| Website | Host `https://studysparks.cloud/admin` in the existing Next.js project and Netlify site |
| Admin database | Use a separate Neon project, Prisma schema, generated client and migration history |
| Images | Store files in Cloudinary and their IDs, URLs and metadata in the admin database |
| Admin identity | Verify the owner's existing Google account separately and allow only the address configured in `ADMIN_EMAIL` |
| Existing database | The admin feature must never connect to, query, migrate, seed or reset the existing database |
| Out of scope | Users, payments, lifetime access, AI limits, revenue, student records and statistics derived from them |

Keep the existing student login and database behavior unchanged. Admin pages, scripts and APIs must never import the main Prisma client or `src/lib/db.ts`. Admin verification must work independently of the student database.

## 2. Preflight checklist

- [ ] Check that the following variables exist locally and in Netlify Production. Keep values out of logs, Git, screenshots and browser bundles.

| Variable | Purpose |
| --- | --- |
| `ADMIN_DATABASE_URL` | PostgreSQL connection for the new Neon project only |
| `ADMIN_EMAIL` | Email address of the authorized Google account |
| `CLOUDINARY_CLOUD_NAME` | Selected Cloudinary environment |
| `CLOUDINARY_API_KEY` | Server-side uploads |
| `CLOUDINARY_API_SECRET` | Server-side request signing |

- [ ] Confirm the admin origin works with the existing Google client configuration. Leave the student login callback and credentials unchanged.
- [ ] Match the new project's endpoint, branch, database and schema against the Neon console. Account for pooled and direct hostnames. The name `neondb` alone cannot identify the project. Verify the target without opening the existing database.
- [ ] Stop before writing if the target is ambiguous, matches the old endpoint or contains unexpected user or payment tables. Never fall back to another database URL.
- [ ] Test migrations against an isolated test database first. Back up the new production admin database if it already contains data. Do not run backup commands against the existing student database.

## 3. Admin sign-in and permissions

1. The owner visits `/admin`. Show **Continue with Google** when there is no valid admin session.
2. Use the existing Google client and verify identity on the server. Check the token signature, audience, issuer, expiry, nonce and verified email. Require an exact match with the authorized address. A student account ID, typed email or browser flag cannot grant admin access.
3. Create a separate, time-limited admin session. Store only the hash of a random session token in the admin database. Use a Secure, HttpOnly, SameSite cookie. Revoke the session on logout.
4. Run a shared `requireAdmin()` check on every protected page, server action and API. Recheck expiry, revocation and the current `ADMIN_EMAIL`. Return 401 for unauthenticated API requests and 403 for unauthorized accounts. Block changes if the admin database is unavailable.
5. Validate input on the server, check the request origin, protect writes against CSRF and apply rate limits. Keep admin responses out of shared caches. Exclude admin URLs from the sitemap and search indexing.

Hide admin controls from regular users. The owner can open the admin URL directly. Signing out of the admin panel leaves the student session unchanged.

## 4. Screens and navigation

Use a desktop sidebar and a top bar with the page title, **View website** and an account menu. On mobile, use a collapsible menu and compact forms. Follow the existing StudySparks typography and light and dark themes. Use subtle borders and small outline icons without glows or bouncing animations.

| URL | Screen | Main actions |
| --- | --- | --- |
| `/admin` | Overview | View live counts, recent changes and quick actions |
| `/admin/brand` | Brand Settings | Edit the name, logo and favicon or restore the original branding |
| `/admin/links` | Social Links | Manage platforms, icons, URLs, placements and order |
| `/admin/banners` | Banners | Create, preview, schedule, publish and pause banners |
| `/admin/announcements` | Announcements | Publish short notices with optional links |
| `/admin/media` | Media Library | Upload, search, reuse and check where assets appear |
| `/admin/activity` | Activity Logs | Review who changed what and when |

Show field errors, warn about unsaved changes, prevent duplicate submissions and confirm successful saves. Preserve form input after a failed save. Test keyboard navigation, visible focus and screen reader labels.

### 4.1 Overview and live statistics

| Card | Counting rule |
| --- | --- |
| Social Links | Count all non-archived links and show how many are enabled |
| Active Banners | Count distinct published banners currently eligible for display |
| Scheduled Banners | Count published banners with a future start time |
| Announcements | Count currently active announcements |
| Media Library | Count successfully saved, available assets |
| Last Updated | Show the time of the last successful content change |

- Count a banner displayed in two locations once. Show the five latest changes and shortcuts for **Add Link**, **New Banner** and **Upload Image**.
- Show skeletons on first load. Refresh affected lists and cards immediately after a successful change. Refresh on tab focus and every 30 seconds while visible to pick up changes from other tabs.
- On failure, show the last successful update and **Retry**. Show zero only for a confirmed empty result. Use six cards in one row on wide desktops, then three, two or one column as space decreases.

### 4.2 Brand Settings

- Preview the current and proposed website name, header and sidebar logo, favicon and logo alt text side by side.
- Choose an existing asset or upload a new one. Accept transparent PNG or WebP logos and square PNG favicons. Preview several display sizes.
- Allow independent logo and favicon changes. **Restore original** selects the original StudySparks Orbit assets while retaining previous uploads.
- Check `src/components/brand-mark.tsx`, `src/components/landing/logo.tsx`, the dashboard sidebar and footer. Resolve duplicate favicon declarations between `src/app/layout.tsx` and file-based icons. Serve the selected favicon from a stable endpoint with the original icon as a fallback.
- Explain that search engines and installed apps may refresh their icons later. Avoid promising an immediate Google update.

### 4.3 Social Links

1. When the owner pastes a URL into **Add Link**, suggest a platform, display name, brand icon and color based on the hostname.
2. Map YouTube, Instagram, X/Twitter, Facebook, LinkedIn, GitHub, WhatsApp, Telegram and Discord to local SVG icons. Recognize aliases including `youtu.be`, `twitter.com`, `wa.me`, `t.me` and `discord.gg`.
3. Offer **Custom** for unknown platforms. Let the owner edit the name, use a generic link icon or choose an image from the Media Library. Allow overrides for detected icons too.
4. Support one or more placements in the footer, header and dashboard. Include active status, open in new tab, ordering and preview. Provide keyboard-accessible move buttons alongside drag and drop.
5. Accept valid HTTPS links only. Match exact domains or real subdomains. Never identify `youtube.com.example.org` as YouTube. Avoid server-side icon downloads from arbitrary URLs.
6. Support editing, disabling, archiving and restoring links. Seed the four existing links from `src/components/landing/footer.tsx` in their current order. Repeated runs must preserve edits and avoid duplicates.

### 4.4 Banners and dashboard images

- Offer text, image and combined banners. Support full-width placement below homepage navigation, below the dashboard header or in both locations.
- Provide compact height presets of 32, 40 and 48 px, text and background colors, action label, destination URL, image crop, alt text and an optional dismiss button. Allow text to wrap on mobile. Provide a separate responsive placement for larger dashboard images.
- Show desktop and mobile previews together. **Save Draft** leaves the public site unchanged. Support publishing, scheduling, pausing, archiving and restoring.
- Display local time with the time zone and store UTC. Show a banner from its start time until its end time, excluding the end instant. Reject invalid ranges. Warn about overlapping schedules. For competing banners, prefer the highest priority, then the most recently published.
- Remember dismissals in the browser using the banner ID and version. A new version can appear again without changing student records.

### 4.5 Announcements

Support a title, short message, type, optional link, placement and dates. Reuse the draft, preview, publish and pause workflow. Show a compact dashboard notice. Give banners priority when both compete for one slot. Reject raw HTML and scripts.

### 4.6 Media Library and Activity Logs

- Preview uploads and validate file type, dimensions and size. Start with a proposed 5 MB limit per image. Decode PNG, JPEG and WebP files on the server. Reject uploaded SVGs and executable files.
- After admin verification, upload through the server to `studysparks/admin` in Cloudinary. Save the public ID, secure URL, dimensions, format, byte count and alt text after success.
- Offer search, filters, copy URL, asset selection and **Used in** details. Prevent removal of referenced assets. Create a new asset when replacing an image. Limit the first release to archiving and retain Cloudinary files.
- If the upload succeeds but the database write fails, keep the asset unpublished and support retrying the save against the same upload.
- Record the actor, action, entity, time and a limited history of changed fields. Keep the log read-only. Exclude passwords, tokens, cookies and connection strings.

## 5. Admin database design

Use `prisma/admin/schema.prisma`, `prisma/admin/migrations/` and a separate generated Prisma client. The proposal includes six content and activity tables plus one session table.

| Model | Key fields |
| --- | --- |
| SiteSettings | singleton ID, siteName, logoAssetId, faviconAssetId, logoAlt, version |
| SocialLink | platform, label, url, iconMode, iconAssetId, placements, position, enabled, openInNewTab |
| Banner | title, text, type, imageAssetId, placement, height, colors, action, priority, dismissible, status, startsAt, endsAt |
| Announcement | title, message, type, placement, action, priority, status, startsAt, endsAt |
| MediaAsset | unique publicId, secureUrl, width, height, format, bytes, altText, archivedAt |
| AdminActivityLog | actor, action, entityType, entityId, changedFields, createdAt |
| AdminSession | tokenHash, verifiedEmail, googleSubject, expiresAt, revokedAt |

Give editable records IDs, timestamps and versions. Reject stale saves when two tabs edit the same record. Keep asset references within the admin database. Index status, schedule times, positions and log timestamps as needed. Commit each content update and its audit entry in one transaction.

## 6. Website integration

| Area | Proposed implementation |
| --- | --- |
| Admin backend | Place the separate database client, authorization guard, validation and content services in `src/lib/admin/` |
| Protected routes | Use `/api/admin/` for sessions, overview, branding, links, banners, announcements, media and activity |
| Public content | Return only approved public fields and published content. Exclude drafts, logs, admin email and credentials |
| Homepage | Connect the existing header, footer, logo and navigation. Preserve page content and canonical URLs |
| Dashboard | Add placements to `src/components/dashboard/dashboard-shell.tsx` and `sidebar.tsx`. Preserve dashboard state and layout |
| Builds | Generate the admin client separately in local builds and `build:netlify`. Keep the two generated clients in distinct output directories |

**After publishing** — Invalidate the relevant public cache after the database commit. Refresh open pages on focus and through lightweight polling. Recheck content at schedule boundaries. Aim to show changes within one minute in an active, connected tab without a separate cron service.

**During outages** — Apply a short timeout to admin database reads. Use the last known good branding or original static assets. Hide expired banners and any whose eligibility cannot be confirmed. Respect a deliberately empty social link list. Fall back to the local logo if Cloudinary fails. Admin settings failures must leave login, payments and AI tools available.

## 7. Implementation and verification

| Phase | Work | Completion criteria |
| --- | --- | --- |
| 1 | Inventory assets, links and configuration. Prepare the isolated schema | Verify the target and confirm the migration SQL touches only new admin objects |
| 2 | Google verification, sessions and protected navigation | Block unauthorized accounts, expired sessions and unauthorized direct API calls |
| 3 | Media Library, Brand Settings and Social Links | Replace and restore a logo. Verify detection, custom icons and ordering |
| 4 | Banners and Announcements | Verify draft privacy, both placements, scheduling, expiry and dismissal |
| 5 | Overview, activity and public integration | Refresh cards automatically and expose published content only |
| 6 | Regression tests and preview | Pass mobile, desktop, theme, build and failure tests |
| 7 | Production rollout after approval | Publish settings without redeploying and preserve existing site behavior |

### Pre-release checklist

- [ ] Run admin-only tests without the main `DATABASE_URL`. Fail tests on any attempted import or connection to the main client.
- [ ] Test migration and seed steps twice on an isolated database. Confirm existing content survives and the original Prisma schemas and migrations have no changes.
- [ ] Test owner and unauthorized accounts on pages and APIs. Reject forged email claims, expired cookies, CSRF attempts, malformed URLs and invalid uploads.
- [ ] Publish from one tab and verify counts and public content in another. Test empty states, loading, timeouts, retries and conflicting edits.
- [ ] Check long text, keyboard access, image cropping, contrast and layout shifts at 320 px, tablet and desktop widths.
- [ ] Simulate admin database and Cloudinary failures. Verify the original logo, footer, homepage and dashboard remain available. Use mocks or isolated fixtures for student flows.
- [ ] Check the production build, lint, types, sitemap, favicon and public HTML. Confirm admin pages and private data stay out of public output.

### Rollout and rollback

Demonstrate the panel with isolated preview data and a Cloudinary test folder. After approval, run the reviewed migration only on the new admin database. Never run generic migration or reset commands against the original database. Start with the existing logo and footer links. Leave all banners and announcements unpublished until the owner chooses to publish them.

If problems occur, disable public integration and restore static defaults or the previous deployment. Retain admin data and uploaded assets. Git push and production deployment each require separate approval.
