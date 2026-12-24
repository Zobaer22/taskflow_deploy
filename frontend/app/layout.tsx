import type { Metadata } from "next";
import type { ReactNode } from "react";
import "../script/style/globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "Omnixa Task Management",
  description: "Office Task Management System",
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
