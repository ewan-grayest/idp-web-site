import { INTRO_COOKIE, PROMO_COOKIE } from './site'

/**
 * Pages seen in this tab since the site loaded, counted by the page frame on every client-side navigation.
 * «Вернуться» (12.2, 15.2) goes back only when there is a page of this site to go back to.
 */
let seen = 0
let last = ''

/** Effects can run twice for one page (React strict mode in development), so a repeat of the same page is not counted */
export function noteVisit(path: string) {
  if (path !== last) seen += 1
  last = path
}

export const cameFromSite = () =>
  seen > 1 || (!!document.referrer && new URL(document.referrer).origin === location.origin && history.length > 1)

/**
 * Marks this browser session's visit as begun, on whatever page the visitor came in. The page frame calls it on every
 * page, Home included. Home reads the cookie on the server, so the promo video plays only on the page that opens the
 * site, before Home: Home reached from any other page of the site (the header logo, the menu, the footer, Back) opens
 * without it, as does Home after a visit that began elsewhere (Ewan, 2026-11-29).
 */
export function noteVisitBegun() {
  document.cookie = `${INTRO_COOKIE}=1; Path=/; SameSite=Lax`
}

/** Remembers the promo video that just showed, so the next showing, in this visit or a later one, brings the next one. */
export function notePromoShown(id: string) {
  document.cookie = `${PROMO_COOKIE}=${encodeURIComponent(id)}; Path=/; Max-Age=31536000; SameSite=Lax`
}
