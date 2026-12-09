import type { Cart, CartItem } from "./types";

/** Why this line can't be checked out as is, or null if it can. */
export function availabilityIssue(item: CartItem): string | null {
  if (item.available_quantity <= 0) return "Nicht mehr verfügbar. Bitte entfernen.";
  if (item.quantity > item.available_quantity) {
    return `Nur noch ${item.available_quantity} Stück verfügbar.`;
  }
  return null;
}

export function hasAvailabilityIssues(cart: Cart): boolean {
  return cart.items.some((item) => availabilityIssue(item) !== null);
}
