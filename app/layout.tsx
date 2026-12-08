import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "StudyOS — Smart Study Manager",
  description:
    "Focused academic workspace, timetable planner, task manager, and study analytics for students.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/api/pwa-icon?size=192",
    apple: "/api/pwa-icon?size=192",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "StudyOS",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} dark h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-transparent text-primary font-sans selection:bg-accent/30 selection:text-primary">
        {children}
      </body>
    </html>
  );
}
