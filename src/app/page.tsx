import Image from "next/image";
import { Suspense } from "react";
import { CustomerMenu } from "@/components/menu/CustomerMenu";
import { getPublicMenu } from "@/lib/menu-data";

async function MenuSection() {
  const menu = await getPublicMenu();
  return <CustomerMenu {...menu} />;
}

export default function Home() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#FAF5F0] text-[#4A2E25]">
      <header className="px-4 pt-8 pb-5 text-center">
        <Image
          src="/logo.png"
          alt="Çilek Park Cafe"
          width={128}
          height={128}
          className="mx-auto h-28 w-28 rounded-full object-cover"
          priority
        />
        <h1 className="mt-4 font-[family-name:var(--font-playfair)] text-3xl tracking-tight">
          Çilek Park Cafe
        </h1>
        <p className="mt-1 text-sm tracking-[0.18em] text-[#C58C7E]">
          Kahve • Tatlı • Keyif
        </p>
      </header>

      <Suspense
        fallback={
          <p className="px-4 py-10 text-center text-sm text-[#C58C7E]">
            Menü yükleniyor...
          </p>
        }
      >
        <MenuSection />
      </Suspense>

      <footer className="mt-auto border-t border-[#C58C7E]/35 px-4 py-6">
        <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-3 text-sm">
          <a
            href="https://instagram.com/cilekparkcoffee"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#C94A4A] underline-offset-4 hover:underline"
          >
            Instagram
          </a>
          <a
            href="#"
            className="font-medium text-[#4A2E25] underline-offset-4 hover:underline"
          >
            Google Yorumlar
          </a>
          <a
            href="#"
            className="font-medium text-[#4A2E25] underline-offset-4 hover:underline"
          >
            Harita Konumu
          </a>
        </div>
      </footer>
    </div>
  );
}
