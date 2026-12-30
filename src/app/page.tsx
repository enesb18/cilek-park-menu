import Image from "next/image";
import { Suspense } from "react";
import { CustomerMenu } from "@/components/menu/CustomerMenu";
import {
  mapCategory,
  mapProduct,
  sortByOrderThenName,
  type Category,
  type Product,
} from "@/lib/menu";
import { createServerSupabaseClient } from "@/lib/supabase";

function getMissingSupabaseEnv(): string[] {
  const missing: string[] = [];

  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) {
    missing.push("NEXT_PUBLIC_SUPABASE_URL");
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    missing.push("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  }

  return missing;
}

function getErrorDetail(error: unknown): string | null {
  if (!error || typeof error !== "object") {
    return typeof error === "string" && error ? error : null;
  }

  const message =
    "message" in error && typeof error.message === "string" && error.message
      ? error.message
      : null;
  const code =
    "code" in error &&
    (typeof error.code === "string" || typeof error.code === "number") &&
    String(error.code)
      ? String(error.code)
      : null;

  if (message && code) {
    return `${message} (${code})`;
  }

  return message ?? (code ? `(${code})` : null);
}

function MenuLoadError({ error }: { error: unknown }) {
  const detail = getErrorDetail(error);

  return (
    <div className="mx-auto w-full max-w-lg px-4 py-10 text-center">
      <p className="text-sm leading-6 text-[#C94A4A]">
        Menü yüklenirken bir hata oluştu.
      </p>
      {detail ? (
        <p className="mt-2 text-xs leading-5 text-[#C94A4A]/80">{detail}</p>
      ) : null}
    </div>
  );
}

async function loadPublicMenu(): Promise<
  | { ok: true; categories: Category[]; products: Product[] }
  | { ok: false; error: unknown }
> {
  try {
    const supabase = createServerSupabaseClient();
    const [categoriesResult, productsResult] = await Promise.all([
      supabase.from("categories").select("*"),
      supabase.from("products").select("*").eq("is_active", true),
    ]);

    if (categoriesResult.error) {
      console.error(
        "Supabase categories çekilirken hata:",
        categoriesResult.error,
      );
      return { ok: false, error: categoriesResult.error };
    }

    if (productsResult.error) {
      console.error("Supabase products çekilirken hata:", productsResult.error);
      return { ok: false, error: productsResult.error };
    }

    const products = sortByOrderThenName(
      (productsResult.data ?? [])
        .map(mapProduct)
        .filter((product) => product.is_active),
    );
    const categoryIds = new Set(products.map((product) => product.category_id));
    const categories = sortByOrderThenName(
      (categoriesResult.data ?? []).map(mapCategory),
    ).filter((category) => categoryIds.has(category.id));

    return { ok: true, categories, products };
  } catch (error) {
    console.error("Supabase menü verisi çekilirken hata:", error);
    return { ok: false, error };
  }
}

async function MenuSection() {
  const missingEnv = getMissingSupabaseEnv();

  if (missingEnv.length > 0) {
    return (
      <div className="mx-auto w-full max-w-lg px-4 py-10 text-center">
        <p className="text-sm leading-6 text-[#4A2E25]/75">
          Supabase ortam değişkenleri eksik. Menü yüklenemiyor.
        </p>
        <p className="mt-2 text-xs leading-5 text-[#C94A4A]">
          Eksik: {missingEnv.join(", ")}. Bu değerleri `.env.local` dosyasına
          ekleyin.
        </p>
      </div>
    );
  }

  const menu = await loadPublicMenu();

  if (!menu.ok) {
    return <MenuLoadError error={menu.error} />;
  }

  return (
    <CustomerMenu
      configured
      categories={menu.categories}
      products={menu.products}
      error={null}
    />
  );
}

export default function Home() {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-[#FAF5F0] text-[#4A2E25]">
      <header className="px-4 pt-8 pb-5 text-center">
        <Image
          src="/logo.png"
          alt="Çilek Park Cafe"
          width={164}
          height={164}
          className="mx-auto h-36 w-36 rounded-full object-contain"
          preload
        />
        <h1 className="mt-5 font-[family-name:var(--font-plus-jakarta)] text-3xl font-medium tracking-tight">
          Çilek Park Cafe
        </h1>
        <p className="mt-1 text-sm tracking-[0.18em] text-[#C58C7E]">
          Lezzet • Kahve • Keyif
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
