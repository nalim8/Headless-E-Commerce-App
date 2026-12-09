// Mirrors the response schemas of the FastAPI backend (api/schemas.py).
// Money values arrive as decimal strings, e.g. "549.00".

export type Profile = "camber" | "rocker" | "flat" | "hybrid_camber" | "hybrid_rocker";
export type Shape = "twin" | "directional_twin" | "directional" | "tapered";
export type SkillLevel = "beginner" | "intermediate" | "advanced" | "expert";
export type Gender = "unisex" | "women" | "kids";
export type RidingStyle = "freestyle" | "all_mountain" | "freeride" | "powder";
export type OrderStatus = "pending_payment" | "paid" | "shipped" | "cancelled";

export interface Brand {
  id: number;
  name: string;
  slug: string;
  country: string;
  description: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
}

export interface Image {
  url: string;
  alt_text: string;
}

export interface Variant {
  id: number;
  sku: string;
  length_cm: number;
  is_wide: boolean;
  waist_width_mm: number | null;
  stock: number;
  in_stock: boolean;
}

export interface SnowboardListItem {
  id: number;
  slug: string;
  name: string;
  brand: Brand;
  category: Category;
  season: string;
  profile: Profile;
  shape: Shape;
  flex: number;
  skill_level: SkillLevel;
  gender: Gender;
  price: string;
  currency: string;
  in_stock: boolean;
  primary_image: Image | null;
}

export interface SnowboardDetail extends SnowboardListItem {
  description: string;
  variants: Variant[];
  images: Image[];
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface SizeFinderResult {
  ideal_length_cm: number;
  min_length_cm: number;
  max_length_cm: number;
  wide_recommended: boolean;
  boards: SnowboardListItem[];
}

export interface CartItem {
  id: number;
  variant_id: number;
  sku: string;
  snowboard_slug: string;
  snowboard_name: string;
  brand_name: string;
  length_cm: number;
  is_wide: boolean;
  image_url: string | null;
  unit_price: string;
  quantity: number;
  line_total: string;
  /** Units currently purchasable; less than `quantity` means checkout will fail. */
  available_quantity: number;
}

export interface Cart {
  id: string;
  items: CartItem[];
  item_count: number;
  currency: string;
  subtotal: string;
  shipping: string;
  total: string;
  free_shipping_threshold: string;
  /** Amount missing for free shipping; "0.00" once reached. */
  free_shipping_remaining: string;
  max_quantity_per_item: number;
}

export interface ShopInfo {
  currency: string;
  shipping_flat: string;
  free_shipping_threshold: string;
  max_quantity_per_item: number;
}

export interface Address {
  first_name: string;
  last_name: string;
  street: string;
  postal_code: string;
  city: string;
  country: string;
  phone: string;
}

export interface OrderItem {
  product_name: string;
  sku: string;
  length_cm: number;
  is_wide: boolean;
  unit_price: string;
  quantity: number;
  line_total: string;
}

export interface OrderCreated extends Order {
  /** Secret that unlocks GET /orders/{number}; returned only by checkout. */
  access_token: string;
}

export interface Order {
  number: string;
  status: OrderStatus;
  email: string;
  shipping_address: Address;
  items: OrderItem[];
  currency: string;
  subtotal: string;
  shipping: string;
  total: string;
  created_at: string;
}
