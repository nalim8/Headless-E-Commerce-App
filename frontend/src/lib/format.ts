import type { Gender, OrderStatus, Profile, RidingStyle, Shape, SkillLevel } from "./types";

const currencyFormatters = new Map<string, Intl.NumberFormat>();

export function formatPrice(amount: string | number, currency = "EUR"): string {
  let formatter = currencyFormatters.get(currency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("de-DE", { style: "currency", currency });
    currencyFormatters.set(currency, formatter);
  }
  return formatter.format(Number(amount));
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("de-DE", { dateStyle: "long", timeStyle: "short" }).format(new Date(iso));
}

/** Compact label for size buttons, e.g. "156 W". */
export function sizeLabel(lengthCm: number, isWide: boolean): string {
  return `${lengthCm}${isWide ? " W" : ""}`;
}

/** Size in running text, e.g. "156 cm Wide". */
export function sizeText(lengthCm: number, isWide: boolean): string {
  return `${lengthCm} cm${isWide ? " Wide" : ""}`;
}

/** Shipping countries offered at checkout (ISO 3166-1 alpha-2). */
export const COUNTRY_NAMES: Record<string, string> = {
  DE: "Deutschland",
  AT: "Österreich",
  CH: "Schweiz",
  IT: "Italien",
  FR: "Frankreich",
  NL: "Niederlande",
};

export const PROFILE_LABELS: Record<Profile, string> = {
  camber: "Camber",
  rocker: "Rocker",
  flat: "Flat",
  hybrid_camber: "Hybrid Camber",
  hybrid_rocker: "Hybrid Rocker",
};

export const SHAPE_LABELS: Record<Shape, string> = {
  twin: "True Twin",
  directional_twin: "Directional Twin",
  directional: "Directional",
  tapered: "Tapered",
};

export const SKILL_LABELS: Record<SkillLevel, string> = {
  beginner: "Einsteiger",
  intermediate: "Fortgeschritten",
  advanced: "Könner",
  expert: "Experte",
};

export const GENDER_LABELS: Record<Gender, string> = {
  unisex: "Unisex",
  women: "Damen",
  kids: "Kids",
};

export const RIDING_STYLE_LABELS: Record<RidingStyle, string> = {
  all_mountain: "All-Mountain",
  freestyle: "Freestyle / Park",
  freeride: "Freeride",
  powder: "Powder",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending_payment: "Zahlung ausstehend",
  paid: "Bezahlt",
  shipped: "Versendet",
  cancelled: "Storniert",
};

export function flexLabel(flex: number): string {
  if (flex <= 3) return "weich";
  if (flex <= 6) return "mittel";
  if (flex <= 8) return "steif";
  return "sehr steif";
}
