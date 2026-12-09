import type {
  Address,
  Brand,
  Cart,
  Category,
  Order,
  OrderCreated,
  Page,
  ShopInfo,
  SizeFinderResult,
  SnowboardDetail,
  SnowboardListItem,
} from "./types";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export type Query = Record<string, string | string[] | undefined>;

interface ErrorBody {
  detail?: unknown;
  /** Set by the backend for business errors, e.g. "insufficient_stock". */
  code?: string;
  available?: number;
  max?: number;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public body: ErrorBody | null = null,
  ) {
    super(message);
    this.name = "ApiError";
  }

  get code(): string | undefined {
    return this.body?.code;
  }
}

function errorMessage(body: ErrorBody | null, status: number): string {
  const detail = body?.detail;
  if (typeof detail === "string") return detail;
  // FastAPI validation errors: [{ loc, msg, ... }]
  if (Array.isArray(detail)) return detail.map((d) => d.msg).join(", ");
  return `Request failed (${status})`;
}

/** German, customer-facing text for an error thrown by the API client. */
export function userMessage(err: unknown, fallback = "Das hat nicht geklappt. Bitte erneut versuchen."): string {
  if (!(err instanceof ApiError)) return fallback;
  if (err.code === "insufficient_stock") {
    const available = err.body?.available ?? 0;
    return available > 0
      ? `Davon ${available === 1 ? "ist" : "sind"} nur noch ${available} Stück verfügbar.`
      : "Diese Größe ist leider ausverkauft.";
  }
  if (err.code === "quantity_limit") return `Maximal ${err.body?.max} Stück pro Artikel.`;
  if (err.code === "empty_cart") return "Dein Warenkorb ist leer.";
  if (err.code === "cart_not_found") return "Dein Warenkorb ist abgelaufen. Bitte lade die Seite neu.";
  if (err.status === 404) return "Der Artikel ist nicht mehr verfügbar.";
  if (err.status === 422) return "Bitte prüfe deine Eingaben.";
  return fallback;
}

export function toSearchParams(query: Query): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    for (const v of Array.isArray(value) ? value : [value]) {
      if (v !== undefined && v !== "") params.append(key, v);
    }
  }
  return params;
}

async function request<T>(path: string, init?: RequestInit & { query?: Query }): Promise<T> {
  const qs = init?.query ? toSearchParams(init.query).toString() : "";
  const res = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ""}`, {
    ...init,
    // Only requests with a body declare JSON: a Content-Type on GET/DELETE
    // would force a CORS preflight for every cross-origin call.
    headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...init?.headers },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, errorMessage(body, res.status), body);
  return body as T;
}

const json = (data: unknown) => JSON.stringify(data);

export const api = {
  shop: () => request<ShopInfo>("/shop"),
  brands: () => request<Brand[]>("/brands"),
  categories: () => request<Category[]>("/categories"),
  products: (query: Query = {}) => request<Page<SnowboardListItem>>("/products", { query }),
  product: (slug: string) => request<SnowboardDetail>(`/products/${encodeURIComponent(slug)}`),
  sizeFinder: (query: Query) => request<SizeFinderResult>("/size-finder", { query }),

  createCart: () => request<Cart>("/carts", { method: "POST" }),
  cart: (id: string) => request<Cart>(`/carts/${id}`),
  addCartItem: (id: string, variantId: number, quantity: number) =>
    request<Cart>(`/carts/${id}/items`, {
      method: "POST",
      body: json({ variant_id: variantId, quantity }),
    }),
  updateCartItem: (id: string, itemId: number, quantity: number) =>
    request<Cart>(`/carts/${id}/items/${itemId}`, { method: "PATCH", body: json({ quantity }) }),
  removeCartItem: (id: string, itemId: number) =>
    request<Cart>(`/carts/${id}/items/${itemId}`, { method: "DELETE" }),

  checkout: (cartId: string, email: string, address: Address) =>
    request<OrderCreated>("/checkout", {
      method: "POST",
      body: json({ cart_id: cartId, email, shipping_address: address }),
    }),
  order: (number: string, accessToken: string) =>
    request<Order>(`/orders/${encodeURIComponent(number)}`, { headers: { "X-Order-Token": accessToken } }),
};
