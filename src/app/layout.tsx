import "./globals.css";

export const metadata = { title: "Shopping platform" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en-IN"><body>{children}</body></html>;
}
