# Design specification

Describes the design as built. Last checked against the code on 2026-12-10.

## Sources, in order of precedence

1. **Owner decisions**: dated `(Ewan, YYYY-MM-DD)` in code comments and in the README's "Content and scope decisions".
2. **Design tokens**: `src/styles/tokens.css`. Since 2026-12-10 they carry the editorial studio design (below), which replaces the spec's colours and typeface; the page roles, components and their IDs are still the spec's.
3. **Technical specification**: `../technical specifications.pptx`, in the parent `IDP Site/` folder, not in this repo. It defines the page numbers and component IDs. Six slides, in Russian.

The README also names a "Tools and tech stack" doc and an "IDP Site design" canvas. Neither is in the repo, and the code and this file do not depend on them.

## Direction

The editorial studio design (Ewan, 2026-12-10), taken from a design guide for a creative-workbench site. Only the visual language was taken, none of that site's name, logo, artwork or content. Sturdy serif titles over clean sans text; slate, white and cool paper grey as the setting; small orange actions; one electric-blue band. The photos carry most of the colour. Slate frames the page: the header, the Studio opening and the footer. White and cool grey carry the explanations. Photos and sheets of work have soft 10px corners and lift off the page with broad shadows, and gallery cards have 24px corners. Studio, project pages and project lists end with an illustrated closing call. Until 2026-12-10 the site used Roboto on warm grey with the spec's green `#8dc63f` and square corners.

## Colour

Always use the variable. Contrast figures are from `tokens.css`.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--c-bg` | `#ffffff` | `#222a36` | Page |
| `--c-surface` | `#ebedee` | `#2a3341` | Cool work surface: stage text, timeline card, closing-call stage, secondary buttons |
| `--c-raised` | `#f3f4f5` | `#343e4d` | Menus, photo backing |
| `--c-line` | `#d5d9de` | `#414b5a` | Hairlines, timeline track |
| `--c-field` | `#bbbec3` | `#5b6574` | 1px inset edge of text fields |
| `--c-text` | `#303b4b` (11.3:1) | `#f1f3f5` (13.0:1) | Primary text, slate ink |
| `--c-text-2` | `#5d6673` (5.8:1) | `#c5cad1` (7.7:1) | Explanatory paragraphs |
| `--c-muted` | `#646b76` (5.4:1) | `#a7acb4` (4.7:1) | Captions, meta |
| `--c-action` | `#5f6672` | `#a7acb4` | Quiet text actions at rest |
| `--c-accent-text` | `#c2390a` (5.4:1) | `#ff8a5c` (4.7:1) | Orange used as text: guide links, labels; focus ring |
| `--c-tag-bg` / `--c-tag-text` | `#ebedee` / `#303b4b` | `#343e4d` / `#f1f3f5` | Tags and chips at rest |
| `--c-photo-ph` | `#dde1e5` | `#343e4d` | Photo placeholder |

Same in both themes:

| Token | Value | Use |
|---|---|---|
| `--c-slate`, `--c-slate-raised` | `#303b4b`, `#46505f` | Header, menu bar, Studio opening, journal band, footer; buttons on slate |
| `--c-on-slate`, `--c-on-slate-2` | `#ffffff`, `#a7acb4` (5.0:1) | Text on slate; support text and links on slate |
| `--c-accent` | `#f4511c` | Action orange for underlines, dots, rings, markers and drawings. Never under text: white on it is 3.5:1 |
| `--c-accent-fill`, `--c-accent-hover` | `#d4410e` (white 4.6:1), `#bf3a0c` (5.5:1) | Orange that carries text: buttons, picked chips, card veils |
| `--c-on-accent` | `#ffffff` | Text on the orange fill |
| `--c-blue`, `--c-on-blue`, `--c-blue-copy` | `#1465ff`, `#ffffff` (4.8:1), `#d3dfff` (3.6:1, 24px text only) | The one electric-blue band: «Как нас найти» on Studio and Partners |
| `--c-cool`, `--c-cool-ink` | `#ebedee`, `#303b4b` | Gallery cards on a slate band |
| `--c-promo` | `#0b0b0b` | Promo video, photo viewer |

The v0.1 names are aliases: `--c-green` and `--c-on-green` now give the orange fill and white.

Over photos: `--scrim-top`, `--scrim-bottom` and `--on-photo-shadow`. A name on a photo always gets a dark fade and a halo, so it stays legible on bright images (Ewan, 2026-10-26).

**Depth.** `--shadow-panel` (broad, for raised sheets and floating panels), `--shadow-card` (gallery cards), `--shadow-dialog` (the closing-call panel), `--shadow-nav` (header). **Corners.** `--radius` 6px (buttons, tags, chips), `--radius-control` 4px (text fields), `--radius-panel` 10px (photos, sheets), `--radius-dialog` 16px (floating panels, cookie notice), `--radius-card` 24px (gallery cards; 20px on phones).

## Themes

Order of decision:

1. `<html data-theme="light|dark">`, set from `localStorage['idp-theme']` by an inline script in `<head>` before first paint.
2. Otherwise `prefers-color-scheme`.

`src/lib/theme.ts` holds the logic. `applyTheme` fires the `idp:theme` window event so every switch stays in sync. A new dark value must be added in **two** places in `tokens.css`: the `[data-theme="dark"]` block and the `prefers-color-scheme` block.

Always dark, via `.theme-dark`: Home, Promo and the photo viewer. Slate bands (the Studio opening and journal) carry `.theme-dark` too, so the tokens inside them resolve to light text.

## Type

Serif titles, sans explanations (Ewan, 2026-12-10). The fonts must be free (Ewan, 2026-11-11): both are under the SIL Open Font License 1.1, which allows commercial use and serving them from our own site. Check the licence before adding a typeface.

- **Source Serif 4** (`--font-serif`) for promises, page and section titles, card titles, the header title and quotes, at 600 and 700. **Inter** (`--font-sans`, also `--font`) for everything else.
- Self-hosted through `@fontsource-variable/source-serif-4` and `@fontsource-variable/inter`, imported in `src/app/(frontend)/[locale]/layout.tsx`: no font CDN. The variable fonts hold every weight and italics. The browser downloads only the alphabets and styles a page uses, about 55 KB of Cyrillic for a Russian page.
- Component CSS uses the variables, never a font name. Headings without their own `font` get the serif from `globals.css`.
- Generous leading and neutral tracking: never tighten the display leading or add visible negative tracking.
- Chinese: neither font has CJK glyphs, so the visitor's system Song (serif) or sans font takes over. Nothing is downloaded for it.

| Token | Desktop | Phone (≤767px) |
|---|---|---|
| `--t-display` | serif 600, 64/84 | 40/52 |
| `--t-h1` | serif 600, 48/64 | 34/44 |
| `--t-h2` | serif 700, 36/48 | 28/36 |
| `--t-h3` | serif 700, 20/28 | same |
| `--t-support` | sans 400, 24/30: one sentence under a title | 19/26 |
| `--t-lead` | sans 400, 20/30 | 18/27 |
| `--t-body` | sans 400, 16/24 | same |
| `--t-small` | sans 400, 14/20 | same |
| `--t-label` | sans 600, 12/16; caps, `.14em` tracking | same |
| `--t-action` | sans 700, 16/22: buttons, footer headings | same |
| `--t-title` | serif 600, 22/28; header section title 0.1.2 | 18/24 |
| `--t-quote` | serif italic 400, 26/36 | 21/30 |

Chinese (`:lang(zh)` in `globals.css`): no synthesised italics, no letter-spacing, strict line breaking. Long words wrap and hyphenate according to `<html lang>`.

## Layout and spacing

- **Spacing**, `--s-1` to `--s-10`: 4, 8, 16, 24, 32, 48, 64, 96, 128, 160. `--section-gap` is 160 / 128 tablet / 96 phone.
- **Content frame**, class `.content`: `--content-w` (`100% - 12vw`, phone `100% - 32px`), capped at `--content-max` 1320px. Photos bleed past it.
- **Header height**, `--header-h`: 84 / 72 tablet / 64 phone. The header is fixed. `section[id]` has a matching `scroll-margin-top`.
- **Other**: `--gutter` 24px, `--photo-gap` 6px between photos.

Breakpoints: phone 360–767, tablet 768–1279, desktop 1280–1919, wide 1920+. Write them as `max-width: 767px` and `max-width: 1279px`. Use `(hover: none)` for touch behaviour rather than width alone.

## Motion

| Token | Value | Use |
|---|---|---|
| `--d-hover` | 200ms | Hover colour |
| `--d-theme` | 300ms | Theme change |
| `--d-expand` | 500ms | Expanding panels |
| `--d-rise` | 800ms | Long entrances |
| `--ease-out` | `cubic-bezier(.2,.7,.2,1)` | General |
| `--ease-slide` | `cubic-bezier(.6,0,.2,1)` | Slides |

- **Section rise** (`components/shared/Rise.tsx`): each `section` after the first rises 64px on scroll, using lazily loaded GSAP ScrollTrigger. Direct children only.
- **Timeline dock** (`shared/useDock.ts`): dock-style magnification on desktop pointers.
- **Home**: 6-second autoplay toward the logo, in `HomeSliders.tsx`.
- **Reduced motion**: duration tokens go to 0 and `globals.css` flattens transitions. JS checks it too: no Rise, no Home autoplay, the promo video shows a play button instead of starting, and a GIF behind it holds its first frame.

## Shared components

**Header 0.1** (`shell/Header.tsx`). Fixed slate bar in both themes, with `--shadow-nav` instead of a hairline; hidden on Home and Promo.
- Logo 0.1.1: a white round mark with the serif initials and an orange dot; greyscale at rest, colour on hover. It links Home, as in the spec, and Home then opens without the promo video (Ewan, 2026-11-29; from 2026-11-11 to then it opened the site menu). The round mark until a file is uploaded in site settings → «Логотип» (Ewan, 2026-12-10): then the file itself (`shell/LogoImage.tsx`), 44px high and up to 160px wide (96px on phones), also in the site menu. The header is slate in both themes, so it shows the light version («Светлый вариант логотипа в шапке») whenever there is one, and otherwise the main file.
- Section title 0.1.2: the page title in the serif, replaced on scroll by the nearest section above the header line that has `data-header-title`.
- Then the buttons, 44px squares with 6px corners on `--c-slate-raised`: call 0.1.3 (reveals phone 0.1.6), mail 0.1.4, the one orange button (opens the white email field 0.1.7 and the consent panel 0.1.8–0.1.10, and becomes the send button), search 0.1.5 (opens the search field and a white results sheet), theme, and last the site menu button. A pressed button turns white. On phones the theme switch moves into the menu.

**Site menu** (`shell/SiteMenu.tsx`). Not in the spec; added 2026-10-25. The same slate bar on top, main sections in large serif type, the rest smaller, plus contacts, languages and theme. Lists: `menuMain` and `menuMore` in `lib/site.ts`. Pages 16/17 are deliberately left out: archive projects at first, product design under ID Lab since 2026-11-05, which the footer's ID Lab link 0.3.7 opens.

**Footer 0.3** (`shell/Footer.tsx`). Slate band: social row in white bold, four link columns with white bold titles (from `footer.columns` in the dictionaries) over muted links, sister brands as raised-slate buttons, languages, copyright, version. A green band until 2026-12-10.

**Actions** (`shared/TextAction.module.css`). `.action` is the orange button: `--c-accent-fill`, white bold 16px, 10px 16px padding, 6px corners, at least 44px high; never a pill, never oversized. `.quiet` is the secondary on the cool surface with slate text. `EnquireButton` and «Выбрать» are orange; «Вернуться» (`BackButton`) and «Сбросить» are quiet. Guide links inside text (`.textLink`, the timeline's «Подробнее», partner links) are orange text with an arrow, underlined on hover.

**Timeline** (`shared/Timeline.tsx`). Horizontal, newest on the left, 16px dots, the selected dot filled orange, a raised sheet below (photo and text, 10px corners). Becomes a scrolling tab row on phones. Pages 11, 13 and 14 use a vertical variant in `pages/Entries.tsx`.

**Tag chip** (`collection/TagFilter.tsx`). 6px corners, `--c-tag-bg` at rest, orange fill with white text when picked, orange inset ring on hover.

**Project card**. Photo with 10px corners and an orange hover veil with the name in the serif; on touch screens the name sits on a dark fade instead. Hover scales the image to 1.03. Recommendations 5.11 are gallery cards with 24px corners and `--shadow-card`.

**Closing call** (`shared/ClosingCall.tsx`), 3.6, 5.10 and 7.3. A white 440px panel with 16px corners: a serif heading and one line (`closing` in the dictionaries) above the full-width orange enquiry button. It sits on the cool surface with a fine dotted texture (a 12px tile). Original geometric characters gather at the lower corners: an orange sphere, a faceted gem, grey blocks with faces, drawn hands, dashed paths and hatched circles, in SVG with a little grain. They stay behind and outside the panel, and on phones they move below it. Person 4.4 and Partners 6.6 keep a plain centred orange button (`.ctaRow`).

**Bands.** Slate (`--c-slate` with `.theme-dark`): the Studio opening 3.1, a centred serif promise with its support line; the journal 3.4, a gallery of cool-grey cards with 24px corners clipped at the right. Electric blue, at most one per page: «Как нас найти» 3.5 and 6.5, a narrow text column on the left and the map as a raised sheet on the right meeting the band's lower edge.

**Photo viewer** (`project/Viewer.tsx`). Full-screen, always dark, with shopping hotspots 5.1.3 (orange on hover). Custom-built. A photo whose file has «Показывать теги на сайте» gets a row of tag chips under it (44px, `--c-tag-bg` at rest), and the photo gives up that height (`--tags-h`).

**Photo crops**. A photo that covers a box (`object-fit: cover`) is placed at its focal point, set in the admin (`object-position`, `lib/crops.ts`); untouched photos stay centred. Never fix a crop in CSS for one photo: move its focal point.

**Enquiry CTA** (`shared/EnquireButton.tsx`). Calls `openEnquiry()`, which opens the header's enquiry form with a context label and entity, so every lead records where it came from.

**Icon buttons**: in the header and menu, 44px squares with 6px corners; over photos (viewer, promo), 48px circles with a 1.5px outline. **Text fields**: white, 4px corners, a 1px inset `--c-field` edge, an orange 2px edge on focus. **Focus**: 2px `--c-accent-text` outline, 3px offset.

## Pages

Numbers are the spec's page roles, keyed in `src/lib/routes.ts`. Russian addresses shown; `/en` and `/zh` prefix them.

| # | Address | Page | Design notes |
|---|---|---|---|
| 1 | `/` | Home | Two 50/50 full-screen sliders (left public, right residential) with a floating logo: the round mark, or the file uploaded in site settings, up to 132×280px with the mark's lift, growth and reflection (Ewan, 2026-12-10); orange progress bars. Pointing expands a half and pauses. Phones stack them; an uploaded logo is then centred in the room left of the language list. Always dark, no header or footer. |
| 2 | `/promo` | Promo video | Full-screen, always dark. Also opens the site: over Home once per browser session, when the visit begins at Home, never when Home is reached from another page. Not in the menu. Its end, Close, Escape or a click on it show Home; stopped, a click starts it. Until it starts: its first frame, or an image or GIF chosen for that video in Studio → Promo video. Each showing brings the next video in that list; a screen taller than wide plays a video's vertical version, and each language may have its own video. |
| 3 | `/studio` | Studio and team | Slate opening (mission), team strip with an open card, history timeline, slate journal gallery, blue map band, closing call, partner tiles. |
| 4 | `/team/[slug]` | Person | Wide photo, role, name, quote, interests, achievements, projects, "ask me". Bare `/team` is still a stand-in. |
| 5, 8, 16 | `/projects/{residential,public}/[slug]`, `/id-lab/[slug]` | Project | Shared template: strip and viewer, author, tags, concept/preview/process stages, sharing and short link, achievements, CTAs, recommendations. Price CTA 5.7-b appears on public projects only (page 8). |
| 7, 9, 17 | `/projects/{residential,public}`, `/id-lab` | All projects of a kind; 17 is ID Lab, the product design projects (archive in the spec) | Tag filter (up to 5, applied by «Выбрать», kept in `?tags=a,b`) above a card grid. |
| 6 | `/partners` | Partners / Get-Together | Scheme text, logo buttons that pick a partner (`#slug`), map, contacts. |
| 10 | `/press` | Press | Sideways slider of wide photos with source and date; opens the article. |
| 11, 13, 14 | `/journal`, `/careers`, `/legal` | Entries | Vertical timeline, newest on top, beside the picked entry; `#slug` opens one. 11 adds sharing, 14 starts with company details. |
| 12, 15 | `/payment`, `/media` | Text | One admin-edited text and «Вернуться». |

Page frame: `SiteChrome` adds header, `main` and footer everywhere except Home and Promo.

## Decisions that override the spec

| Spec | As built | Decided |
|---|---|---|
| Header height from logo (15%) | Slim `--header-h` | Tokens v0.2 |
| Roboto, `#6d6d6d`, `#d2d2d2`, green `#8dc63f` | Source Serif 4 and Inter; slate, white, cool grey and orange | Ewan, 2026-12-10 |
| Body text at 10pt | 16px | Ewan, 2026-12-10 |
| Green footer | Slate footer with column titles | Ewan, 2026-12-10 |
| One dark theme | Light and dark with a switch | Ewan, 2026-10-22 |
| Home logo 1.1 opens promo | Opens Studio/Team; video plays by itself when a visit begins at Home | Ewan, 2026-10-25; 2026-11-29 |
| Both sliders labelled "public interiors" | Left public, right residential | `lib/homeSlides.ts` |
| Consent box behaviour 0.1.9 | Unticked by default, remembered once ticked | Confirmed, `lib/leads.ts` |
| No navigation but the footer | Site menu | Ewan, 2026-10-25 |
| Instagram feeds 3.8, 4.5, 6.7 | Not built | README |
| Google map 3.5.2 | Free Yandex widget | README |

The full list is under "Content and scope decisions" in the README.

## Accessibility baseline

- Text meets at least 4.5:1, using the tokens above. That is why text sits on `--c-accent-fill`, not on the brighter `--c-accent`, and why `--c-blue-copy` is for 24px text only.
- Tap targets at least 44px. Hover-only content has a touch fallback.
- Visible `:focus-visible` on everything interactive. Icon-only controls have `aria-label`.
- Photo `alt` is optional in the admin and falls back to the project's name through `altOr` (Ewan, 2026-10-25).

## Known drift from this spec

Worth fixing when you touch these files; do not copy them.

- Many components still use the v0.1 aliases (`--c-ground`, `--c-light`, `--c-mid`, `--c-green`, `--c-soft`, `--c-hairline`).
- Many CSS `font:` declarations are hard-coded rather than using `--t-*`.
- Some breakpoints are off-scale: `1023px`, `1024px` and `768px` in places.
- A few raw colours remain: dark placeholder drawings in `HomeSliders.tsx` and `Author.tsx`, translucent blacks over photos.
- `Rise` hard-codes its 64px and 0.6s rather than reading tokens; `--d-rise` is 800ms.
- The admin (`src/app/(payload)/custom.css`) keeps Payload's own look.
