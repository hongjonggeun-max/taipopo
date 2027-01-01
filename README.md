# TAIPOPO website

Static, dependency-free introduction, privacy and support site in 16 languages for GitHub Pages.

- English pages: `en/`. Edit `tools/english-text.json`, then run `node tools/build-english.cjs` after updating Korean pages or exporting the manual. The generator preserves shared layouts and produces static English HTML with no runtime translation service. Language selection uses URLs, not extra browser storage.
- `language.css` adds a responsive language link and header wrapping without changing the Glass design.
- Run `tools/check-english.cjs` with Playwright alongside the existing website/manual checks.

- Home: `index.html`
- The same static product demos and feature cards are rendered on every localized homepage by `tools/rich-home.cjs`. Edit localized copy in `tools/home-locales.cjs` and `tools/rich-home-copy.json`, then run `node tools/rich-home.cjs` and `node tools/check-rich-home.cjs`. Existing localized legal/backup notices and closed-test content are preserved.
- Image manual: `guide/` renders 110 feature instructions and four notices per language in six chapters. All 16 languages have a contents selector, four overview images and links to the original WebPs.
- `tools/manual-content-export.cjs` resolves the app feature catalogue and checks its ARBs against generated Dart. Production disables direct Google Drive backup, so three older Drive features are omitted. `tools/manual-copy.cjs` applies the reviewed website wording to both the interactive manifest and the HTML fallback.
- Manual export reads the current app's `manual_overview_catalog.dart`, `app_language_options.dart`, `pubspec.yaml`, per-language `assets/manual/*/manifest.json` and the explicit public UI strings. Run `node tools/sync-manual.cjs C:/TAIPOPO/development/app-current`, then `node tools/build-seo.cjs`. The exporter copies only 64 active WebPs byte-for-byte; 1,968 archived manifest entries are excluded. Existing app target rectangles remain a separate presentation layer; originals are never redrawn, recompressed, cropped or mirrored. Website-only previews remove verified blank rows and remap annotations as described below. Never copy full ARBs, archived captures or private app source here. Edit `tools/manual-template.html`, `guide/manual.css` and `guide/manual.js` for layout; generated HTML/JSON and copied images must come from the exporter.
- Run `node tools/check-manual-assets.cjs <app-source>` and `node tools/check-manual.cjs` for manifest, HTML fallback, image and browser checks. `PLAYWRIGHT_MODULE` can point to an external Playwright install. `MANUAL_BASE_URL` selects the site under test. Without JavaScript, visitors can open a language section with all six chapters and original-image links.
- Support / four-question email templates: `support/index.html`, `site.js`
- Privacy: `privacy/index.html` and `/{language}/privacy/`. The local review includes the full policy and common website/email/rights notices in 16 languages; production must be checked separately.
- Terms drafts: `terms/index.html` and `/{language}/terms/`. These remain clearly labeled review copies with an unconfirmed effective date and `noindex,follow`; publication does not establish an effective date.
- Theme, spacing, typography and responsive layout: `styles.css`
- Brand: existing TAIPOPO SVG symbol and wordmark, used without redesign.

Website layout changes use one centred 1,080px container for the main content, long notices and footer. The existing font, palette, card treatment, navigation targets and footer brand alignment remain in place.

The manual keeps all 64 app-original WebPs unchanged for original viewing. It additionally displays 32 lossless web-only previews for Settlement and Report: only a verified uniform background band between the last card and bottom navigation is removed; every retained pixel and the RTL direction remain unchanged. These previews are 945×1220 and 945×1000 respectively. Desktop display fits within the viewport height (up to 720px); mobile follows the available width. Clicking either a preview or its original-view link opens the unchanged full-resolution original.

For a layout-only refresh, preserve the already published guide text instead of importing an unverified app candidate:

```powershell
# Run using an external Python environment with Pillow available.
python tools/compact-manual-images.py
node tools/refresh-manual-layout.cjs
node tools/build-seo.cjs
node tools/check-manual-assets.cjs C:/TAIPOPO/development/app-current --images-only
node tools/check-manual.cjs
```

The preview generator rejects non-uniform cuts or a content/annotation overlap. `render-manual.cjs` is shared by a normal app export and the published-content layout refresh; stale preview source hashes fail explicitly. The `--images-only` check verifies original provenance and preview metadata; exact preservation of published text is checked separately against the pre-change manifest. The default asset check still compares text against the selected app source and must be used when intentionally exporting an approved new app manual.

## Editing the design

Change the CSS variables at the start of `styles.css`. App references: background `#F0F6FF`, primary `#1976F3`, teal `#16B8B8`, text `#3A3F4B`. Website text uses darker teal/amber for readability. Glass surfaces use soft gradients and shadows; dark mode is supported. No animation is required. The app-sized values are adapted for a website, not copied pixel-for-pixel.

Edit copy in the HTML files. The sample interface is illustrative, with no user or device data. The app is explicitly marked as preparing for launch; no nonfunctional store button is published.

## Preview

`node tools/serve.cjs` serves the site at `http://127.0.0.1:4173/taipopo/`.

## Free resource library

The Korean library is at `/downloads/`. Other languages use `/{language}/downloads/`. Both the pages and their file links work without JavaScript. Files are served by this site under `downloads/files/`.

To add a finished resource, place its audited file and preview images in `downloads/files/` and `downloads/media/`. Add a record with its format, version, size in bytes, SHA-256, update date, suggested filename and image dimensions to `tools/downloads-catalog.json`. Add the resource's title, description, image alt text and feature list to each language in `tools/downloads-copy.json`. Set the resource's `download` and `language` labels when it uses a different format or language from the Korean Excel workbook. Run `node tools/build-downloads.cjs` to verify the file fingerprint and regenerate the pages, home navigation and sitemap entries. The standard SEO generation also refreshes the library. Keep an existing versioned file available when older articles link to it.

## Deployment

Publish validated, authorized website changes from the root of `main` using the existing GitHub Pages deployment. Official URL: https://taipopo.app/ . The previous URL, https://hongjonggeun-max.github.io/taipopo/ , redirects to it. Preserve the domain configuration established in commit `1518133`. Confirm the Pages build commit and public HTTPS content separately from a successful push. Website publication does not publish the Android app or submit Play declarations.

The application source repository is separate and must not be copied here. Do not commit signing keys, account credentials, screenshots containing personal records, or test data.

## Privacy and release notes

The 2026-12-08 website review uses app source `C:/TAIPOPO/validation/20261207-c-avd-cleanup-note9-zip/settlement-fix-source` for the catalogue and legal imports. Build 21 in-app button labels were checked against its released AAB source. Run `sync-privacy.cjs <app-source>/lib/l10n`, `sync-manual.cjs <app-source>`, `build-legal.cjs`, `build-seo.cjs` and `build17-documents.cjs` in that order. `tools/firebase-web-text.json` holds the reviewed diagnostic disclosures. The 2026-12-08 web review date is separate from the app policy revision and the legal effective dates. The locale-specific Build 17 routes preserve both app and web originals with pinned hashes.

The 2026-11-07 local review uses the actual app working tree as its source. The policy effective date stays 2026-08-23; the body revision and new notice version are 2026-11-07. Neutral photo-record wording replaces evidence claims in the policy. The previous 2026-10-25 website release/account addendum is preserved separately. The new common notice explains GitHub Pages/IP processing, theme removal and refusal, received email versus website storage, conditional privacy rights and technical permissions versus legal grounds. Terms retain all 11 app clauses and the existing unconfirmed effective date, which the app also uses for its deletion guide. No legal compliance, final publication, SDK behavior change or store approval is implied.

Import only public legal text, using the current app checkout explicitly:

```powershell
node tools/play24-legal-pages.cjs
node tools/check-legal.cjs C:/TAIPOPO/validation/20261207-c-avd-cleanup-note9-zip/settlement-fix-source/lib/l10n
node tools/check-publication.cjs
node tools/check-play24-legal.cjs C:/TAIPOPO/validation/20261220-candidate24-gate-repair/work/source
```

`check-legal.cjs` checks the terms previously published from the 2026-12-08 website review against that review's ARBs. It also checks the current deletion, support and home routes. The published baseline is preserved in commit `1e2cb9ecd488197ecf12ee398debed0bf4c5a26a`. `check-publication.cjs` checks the Play 22 and 23 privacy baseline, the Play 24 privacy candidate and the Play 18–21 archive.

`check-play24-legal.cjs` compares the official Play 24 app documents with the approved fingerprints and checks the current terms, privacy and deletion routes. Add `--public` after deployment to check the live pages. `node tools/play24-legal-pages.cjs` regenerates the 51 current legal pages from the approved terms, the previously published site pages and the Play 24 website copy. The terms effective date is separate from the privacy effective date and the website privacy revision date.

To reconstruct the earlier legal review pages, use `sync-privacy.cjs`, `build-legal.cjs` and `build-seo.cjs` in a separate historical worktree with the original approved ARBs. Keep the current public Korean policy URL for site navigation and the earlier URLs for archived versions. `tools/website-disclosures.json` supplies reviewed website copy for the historical authentication scope, QR processing, Geocoder and deletion. The site has no analytics, remote fonts, login or server form. Browser storage contains only the theme choice.

The 2026-11-11 web review distinguishes versions that used ML Kit from those using on-device ZXing. The policy body describes the camera address-display condition and the potential automatic resumption of an eligible interrupted Drive upload. The deletion guide names the current Data Management route. The policy effective date and the separately versioned website and email notice are preserved.

`build-seo.cjs` preserves routes and design, adds the Korean brand name `TAIPOPO(타이포포)`, WebSite aliases, canonical/hreflang metadata, `robots.txt` and a 65-URL sitemap. Korean aliases have preferred canonical routes. Unconfirmed terms drafts are excluded from the sitemap and marked noindex. A sitemap or indexing request does not guarantee inclusion or ranking. Search Console verification and indexing requests require an authenticated authorized session.

The font is a subset of the app's Noto Sans KR. License: `assets/OFL.txt`. When adding new characters, regenerate the subset using the original font and fonttools, or use the system-font fallback. Domain ownership is confirmed; preserve the existing `CNAME` and DNS configuration.

## taipopo.app connection — completed 2026-10-25

The approved domain connection is complete: Spaceship DNS, GitHub Pages custom domain, HTTPS certificate, Enforce HTTPS and Search Console domain ownership were verified. This does not mean the pending website changes, OAuth brand verification or public-app transition are complete. Do not repeat the connection steps during policy review.

- Repository: `hongjonggeun-max/taipopo`; Pages source: `main`, `/`; deployed domain configuration: `1518133458a364af403c44ebee04da68ac470d01`.
- Live public URLs: `https://taipopo.app/`, `https://taipopo.app/ko/privacy/`, `https://taipopo.app/support/`. The deployed `/privacy/` is still a navigation page; only the local pending version contains the full policy there. Keep the existing directory/index.html structure and trailing-slash URLs.
- Relative asset/navigation URLs work at the domain root and the old `/taipopo/` base. The old project address and `www.taipopo.app` redirect to the HTTPS root. The separate `taipopo-privacy` repository and its published address remain available and unchanged.

These website routing records are already applied. The Google-issued Search Console TXT is also installed and must be retained; do not copy credentials or verification tokens into this repository. Consult the [GitHub instructions](https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site) only if an approved future DNS change is needed.

| Type | Host | Value |
| --- | --- | --- |
| A | @ | 185.199.108.153 |
| A | @ | 185.199.109.153 |
| A | @ | 185.199.110.153 |
| A | @ | 185.199.111.153 |
| CNAME | www | hongjonggeun-max.github.io |

IPv6 records were not added and are not needed for this website review. Do not put `/taipopo/` in a DNS value. Preserve existing website, mail and TXT records. Any future verification value must come from the service's actual verification screen, not an example token.

The certificate covers both `taipopo.app` and `www.taipopo.app`, and Enforce HTTPS is enabled. Public access, HTTP/HTTPS redirects, main assets and basic mobile layout passed the domain-connection checks. Preserve this completed state. The [.app registry requires HTTPS](https://www.registry.google/domains/app/) through HSTS preloading. See [HTTPS guidance](https://docs.github.com/en/pages/getting-started-with-github-pages/securing-your-github-pages-site-with-https) for future certificate problems.

## OAuth and Google Play handoff

- OAuth configuration in `taipopo-26591` is saved: homepage `https://taipopo.app/`, privacy `https://taipopo.app/ko/privacy/`, authorized domain `taipopo.app`. Search Console ownership is confirmed. The app remains External / Testing. Saved Branding fields are not verification approval or published Branding; the Verification Center currently says verification is not required while the app is in Testing. Follow [Google brand verification requirements](https://developers.google.com/identity/protocols/oauth2/production-readiness/brand-verification) before a separately approved verification/publication step.
- The product currently requests `https://www.googleapis.com/auth/drive.appdata` for appDataFolder backups, not access to all Drive files. [Google's scope reference](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) classifies it as non-sensitive; that does not establish that branding, project or consent-screen review is complete. Do not add Drive scopes or change Android package/signing OAuth clients as part of the website connection.
- The installed Android Google Sign-In implementation also uses `DEFAULT_SIGN_IN` with `requestEmail()`, so the review includes basic account identity/profile and email access, not only the explicit Drive scope. No additional sensitive/restricted API scopes were found in the reviewed app requests; do not extend that finding to future changes or treat it as a new device authorization test.
- Camera/photos, location, local records, original/derived images, Google Sign-In/Drive, Crashlytics, ML Kit, external copies and deletion are covered by the existing policy. The website addendum covers disabled advertisements/new purchases, the existing Google Play product/purchase queries and Google Sign-In account ID/basic profile/email processing. The app policy and separate published policy need matching purchase/account-processing clarifications before a final Play submission; this task does not modify them.
- Contact/support: `taipopo.app@gmail.com`, with existing mail templates. Opening a mail composer is tested; email delivery and mailbox operation are not verified by sending a message.
- There is no separate website terms page, sign-up or checkout. Google treats the OAuth terms link as optional. Final sales terms, prices and any additional terms require the release owner's decision; no permanent-purchase or ad-removal promise is added here.
- Future Play listing URL: `https://play.google.com/store/apps/details?id=com.workshield.app`. Add a live store link only after its public availability is verified. Until then retain the existing launch-preparation notice.
- Before submission, align the store's developer/contact information, Data safety and policy links with the actual release, including third-party SDK processing. A website update alone is not approval. See [Google Play User Data requirements](https://support.google.com/googleplay/android-developer/answer/10144311?hl=en).
- Keep three approvals separate: (1) website commit/push and production deployment, (2) OAuth brand verification request and Branding publication, and (3) OAuth app transition to In production. None is authorized by this policy-review task. No Play submission or advertising/purchase activation is included.


## 2026-11-07 privacy review draft

The legal-only generator now prepares `/deletion/` and all 16 locale deletion routes from the same app deletion body and device-choice notice. Support pages include the received-email processing notice. Terms/deletion effective dates remain unconfirmed; the privacy policy effective date remains 2026-08-23. These files are local review candidates; no production deployment has been performed. Run `sync-privacy.cjs` with the actual release worktree ARB path, then `build-legal.cjs`, `check-privacy.cjs` and `check-legal.cjs`. Keep older audit evidence; see the app release processing/jurisdiction review for operator decisions and SDK blockers.

- Mobile header controls and menu links have 48px touch targets, 16px separation between rows and 20px below navigation. Run tools/check-header.cjs for all-page mobile geometry and upper/middle/lower Guide touch taps in all 16 languages. build-seo.cjs versions the shared header CSS on all generated pages; run it after the content generators.
