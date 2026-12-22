import type { Metadata } from "next";
import { Sora } from "next/font/google";
import { ThemeProvider } from "@teispace/next-themes";
import { CartProvider } from "@/components/cart/CartProvider";
import "./globals.css";

const sora = Sora({
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Makutano — Construction Materials & Freight Marketplace",
  description:
    "Discover construction materials, suppliers, and transport services on Makutano.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${sora.className} antialiased transition-colors duration-200`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="light"
          enableSystem={false}
        >
          <CartProvider>{children}</CartProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
