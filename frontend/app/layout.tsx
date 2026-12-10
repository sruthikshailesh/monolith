import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import { ViewTransition } from "react";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import "./globals.css";

const inter = Inter({ variable: "--font-inter", subsets: ["latin"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"], weight: ["200", "300", "400", "500", "600"] });

export const metadata: Metadata = {
  title: { default: "Monolith · Living above the ordinary", template: "%s · Monolith" },
  description:
    "Monolith is a five-storey luxury residence. Explore the building in 3D, choose a floor, view each apartment and book a private viewing.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable} antialiased`}>
      <body className="min-h-screen flex flex-col">
        <SiteHeader />
        <ViewTransition default="page-fade">
          <main className="flex-1">{children}</main>
        </ViewTransition>
        <SiteFooter />
      </body>
    </html>
  );
}
