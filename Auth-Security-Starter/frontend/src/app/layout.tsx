import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = {
  title: "Athe Auth & Security",
  description: "Standalone authentication, MFA, session, RBAC, and audit platform",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body>
        <a href="#main-content" className="skip-link">Skip to main content</a>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
