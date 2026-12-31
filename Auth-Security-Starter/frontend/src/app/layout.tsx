import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/lib/auth-context";

export const metadata: Metadata = { title: "Athe Auth & Security", description: "Secure authentication and account management" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AuthProvider>
          <div className="topbar">
            <div className="brand">Athe <span>Auth &amp; Security</span></div>
            <div className="muted small">Standalone identity platform</div>
          </div>
          {children}
          <footer className="container">© 2026 Athe Auth &amp; Security. All authentication actions are audited.</footer>
        </AuthProvider>
      </body>
    </html>
  );
}
