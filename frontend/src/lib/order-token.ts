// The checkout response contains a secret access token for the order page.
// It is kept in a cookie scoped to that page, so neither the token nor the
// customer's email ever appears in a URL (browser history, server logs).

const MAX_AGE_SECONDS = 60 * 60 * 24 * 90;

export function orderTokenCookieName(orderNumber: string): string {
  return `order_${orderNumber}`;
}

/** Client side, right after checkout. */
export function rememberOrderToken(orderNumber: string, token: string): void {
  const secure = location.protocol === "https:" ? "; Secure" : "";
  document.cookie =
    `${orderTokenCookieName(orderNumber)}=${encodeURIComponent(token)}; Path=/order/${orderNumber}` +
    `; Max-Age=${MAX_AGE_SECONDS}; SameSite=Strict${secure}`;
}
