import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./workspace.css";

export const metadata: Metadata = {
  title: "Fretwise — Learn guitar scales musically",
  description:
    "An interactive guitar scale trainer with fretboard shapes, note learning, chord progressions, number-system analysis, and audible practice loops.",
  openGraph: {
    title: "Fretwise — Learn guitar scales musically",
    description: "See the scale. Hear the notes. Play over the changes.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Fretwise — Learn guitar scales musically",
    description: "See the scale. Hear the notes. Play over the changes.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0b0e13",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
