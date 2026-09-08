import type { Metadata } from "next";
import "./globals.css";
import { I18nProvider } from "@/lib/i18n";
import { AccessibilityProvider } from "@/lib/state/accessibility";
import { AuthProvider } from "@/lib/state/auth";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "DriveSaathi — Get your driving licence without getting lost",
  description:
    "An independent hackathon prototype guiding first-time applicants through the driving-licence process, documents and next steps. Not an official Government of India service.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">
        <I18nProvider>
          <AccessibilityProvider>
            <AuthProvider>
            <div className="flex min-h-screen flex-col">
              <Header />
              <main id="main-content" className="flex-1">
                {children}
              </main>
              <Footer />
            </div>
            </AuthProvider>
          </AccessibilityProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
