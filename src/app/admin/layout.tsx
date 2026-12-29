import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Yönetim | Çilek Park Cafe",
  description: "Çilek Park Cafe menü yönetim paneli",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
