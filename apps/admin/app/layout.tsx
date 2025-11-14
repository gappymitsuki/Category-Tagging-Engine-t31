/**
 * Root Layout for Gappy Admin Dashboard
 */

import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gappy Admin - Category & Tagging Engine",
  description: "Internal admin dashboard for managing Gappy activity content",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50">
        <header className="bg-white border-b border-gray-200 shadow-sm">
          <div className="container mx-auto px-4 py-4">
            <h1 className="text-xl font-bold text-gray-900">
              Gappy Admin Dashboard
            </h1>
            <p className="text-sm text-gray-600">
              Category & Tagging Engine v1
            </p>
          </div>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
