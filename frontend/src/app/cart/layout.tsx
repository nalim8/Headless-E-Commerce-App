import type { Metadata } from "next";

// The cart page is a Client Component and can't export metadata itself.
export const metadata: Metadata = { title: "Warenkorb" };

export default function CartLayout({ children }: LayoutProps<"/cart">) {
  return children;
}
