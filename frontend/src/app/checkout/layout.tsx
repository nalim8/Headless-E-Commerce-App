import type { Metadata } from "next";

// The checkout page is a Client Component and can't export metadata itself.
export const metadata: Metadata = { title: "Kasse" };

export default function CheckoutLayout({ children }: LayoutProps<"/checkout">) {
  return children;
}
