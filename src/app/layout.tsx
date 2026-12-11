import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "https://cakree.com"),
  title: {
    default: "Cakree | Jobs and Careers in Bangladesh",
    template: "%s | Cakree",
  },
  description:
    "Find jobs across Bangladesh on Cakree. Search current opportunities by role, location, category, salary, and work arrangement, and apply directly to employers.",
  applicationName: "Cakree",
  keywords: [
    "jobs in Bangladesh",
    "Bangladesh jobs",
    "job search Bangladesh",
    "Dhaka jobs",
    "career opportunities Bangladesh",
  ],
  openGraph: {
    type: "website",
    locale: "en_BD",
    siteName: "Cakree",
  },
  twitter: { card: "summary" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en-BD">
      <body>{children}</body>
    </html>
  );
}
