"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatPrice, type Category, type Product } from "@/lib/menu";

type CustomerMenuProps = {
  configured: boolean;
  categories: Category[];
  products: Product[];
  error: string | null;
};

type MenuView = "categories" | "list";

// Anahtarlar normalize edilmiş kategori adlarıdır (bkz. normalizeCategoryName).
const CATEGORY_IMAGES = new Map<string, string>([
  ["sicak icecekler", "/categories/sicak-icecekler.jpeg"],
  ["soguk icecekler", "/categories/soguk-icecekler.jpeg"],
  ["soguk kahveler", "/categories/soguk-kahveler.jpeg"],
  ["tatlilar", "/categories/tatlilar.jpeg"],
  ["yemekler", "/categories/yemekler.jpeg"],
  ["kahvaltilar", "/categories/kahvaltilar.jpeg"],
  ["kahvalti", "/categories/kahvaltilar.jpeg"],
]);

function normalizeCategoryName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/[\s_-]+/g, " ")
    .trim();
}

function getCategoryImage(name: string): string | null {
  return CATEGORY_IMAGES.get(normalizeCategoryName(name)) ?? null;
}

export function CustomerMenu({
  configured,
  categories,
  products,
  error,
}: CustomerMenuProps) {
  const [view, setView] = useState<MenuView>("categories");
  const [activeCategoryId, setActiveCategoryId] = useState(
    categories[0]?.id ?? "",
  );
  const pendingScrollIdRef = useRef<string | null>(null);
  const tabBarRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const productsByCategory = useMemo(() => {
    const grouped = new Map<string, Product[]>();
    for (const category of categories) {
      grouped.set(category.id, []);
    }
    for (const product of products) {
      const list = grouped.get(product.category_id);
      if (list) {
        list.push(product);
      }
    }
    return grouped;
  }, [categories, products]);

  useEffect(() => {
    if (view !== "list" || categories.length === 0) {
      return;
    }

    const sections = categories
      .map((category) => document.getElementById(`category-${category.id}`))
      .filter((section): section is HTMLElement => Boolean(section));

    if (sections.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];

        const id = visible?.target.id.replace("category-", "");
        if (id) {
          setActiveCategoryId(id);
        }
      },
      {
        rootMargin: "-30% 0px -55% 0px",
        threshold: [0.15, 0.35, 0.6],
      },
    );

    for (const section of sections) {
      observer.observe(section);
    }

    return () => observer.disconnect();
  }, [categories, view]);

  useEffect(() => {
    if (view !== "list" || !pendingScrollIdRef.current) {
      return;
    }

    const categoryId = pendingScrollIdRef.current;
    pendingScrollIdRef.current = null;

    const frame = window.requestAnimationFrame(() => {
      document
        .getElementById(`category-${categoryId}`)
        ?.scrollIntoView({ behavior: "instant", block: "start" });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [view]);

  useEffect(() => {
    if (view !== "list") {
      return;
    }

    const container = tabBarRef.current;
    const btn = tabRefs.current[activeCategoryId];
    if (!container || !btn || container.scrollWidth <= container.clientWidth) {
      return;
    }

    const targetLeft = btn.offsetLeft - (container.clientWidth - btn.clientWidth) / 2;
    container.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
  }, [activeCategoryId, view]);

  function openCategory(categoryId: string) {
    pendingScrollIdRef.current = categoryId;
    setActiveCategoryId(categoryId);
    setView("list");
  }

  function backToCategories() {
    setView("categories");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function scrollToCategory(categoryId: string) {
    setActiveCategoryId(categoryId);
    document
      .getElementById(`category-${categoryId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  if (!configured) {
    return (
      <p className="mx-auto w-full max-w-lg px-4 py-10 text-center text-sm leading-6 text-[#4A2E25]/75">
        Menü henüz bağlanmadı. `.env.local` dosyasına Supabase bilgilerini
        ekleyin.
      </p>
    );
  }

  if (error) {
    return (
      <p className="mx-auto w-full max-w-lg px-4 py-10 text-center text-sm leading-6 text-[#C94A4A]">
        {error}
      </p>
    );
  }

  if (categories.length === 0) {
    return (
      <p className="mx-auto w-full max-w-lg px-4 py-10 text-center text-sm leading-6 text-[#4A2E25]/75">
        Şu anda menüde gösterilecek ürün yok.
      </p>
    );
  }

  if (view === "categories") {
    return (
      <div className="mx-auto w-full max-w-xl px-4 pb-10 sm:max-w-2xl">
        <p className="mb-4 text-center text-[11px] font-medium tracking-[0.28em] text-[#C58C7E]">
          KATEGORİLER
        </p>
        <div className="grid grid-cols-2 gap-3 sm:gap-4">
          {categories.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              onSelect={() => openCategory(category.id)}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-lg">
      <nav
        aria-label="Kategoriler"
        className="sticky top-0 z-20 border-b border-[#C58C7E]/40 bg-[#FAF5F0]/95 backdrop-blur"
      >
        <div className="flex items-center gap-2 px-4 pt-3">
          <button
            type="button"
            onClick={backToCategories}
            className="shrink-0 rounded-full border border-[#C58C7E]/50 bg-white px-3 py-1.5 font-[family-name:var(--font-plus-jakarta)] text-xs font-medium text-[#4A2E25] transition hover:bg-[#FAF5F0]"
          >
            ← Kategoriler
          </button>
        </div>
        <div
          ref={tabBarRef}
          className="relative flex touch-pan-x gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {categories.map((category) => {
            const isActive = category.id === activeCategoryId;
            return (
              <button
                key={category.id}
                ref={(el) => {
                  tabRefs.current[category.id] = el;
                }}
                type="button"
                onClick={() => scrollToCategory(category.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 font-[family-name:var(--font-plus-jakarta)] text-sm font-medium transition ${
                  isActive
                    ? "bg-[#C94A4A] text-white"
                    : "border border-[#C58C7E]/50 bg-white text-[#4A2E25]"
                }`}
              >
                {category.name}
              </button>
            );
          })}
        </div>
      </nav>

      <div className="px-4 pb-8">
        {categories.map((category) => {
          const items = productsByCategory.get(category.id) ?? [];
          if (items.length === 0) {
            return null;
          }

          return (
            <section
              key={category.id}
              id={`category-${category.id}`}
              className="scroll-mt-28 pt-6"
            >
              <h2 className="font-[family-name:var(--font-plus-jakarta)] text-2xl font-medium text-[#4A2E25]">
                {category.name}
              </h2>
              <div className="mt-3 overflow-hidden rounded-3xl border border-[#C58C7E]/35 bg-white">
                {items.map((product, index) => (
                  <ProductRow
                    key={product.id}
                    product={product}
                    showDivider={index < items.length - 1}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function CategoryCard({
  category,
  onSelect,
}: {
  category: Category;
  onSelect: () => void;
}) {
  const localImage = getCategoryImage(category.name);
  const imageUrl = category.image_url?.trim() || null;
  const initial = category.name.trim().charAt(0).toLocaleUpperCase("tr-TR") || "•";

  return (
    <button
      type="button"
      onClick={onSelect}
      className="group relative aspect-square overflow-hidden rounded-2xl text-left shadow-[0_8px_24px_rgba(74,46,37,0.08)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(74,46,37,0.12)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C94A4A]"
    >
      {localImage ? (
        <>
          <Image
            src={localImage}
            alt=""
            fill
            sizes="(min-width: 640px) 560px, 90vw"
            className="object-cover transition duration-300 group-hover:scale-[1.03]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-linear-to-t from-black/85 via-black/30 via-45% to-transparent to-75%"
          />
        </>
      ) : imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUrl}
          alt=""
          className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
        />
      ) : (
        <div className="absolute inset-0 bg-[linear-gradient(145deg,#F6EBE3_0%,#E4C4B4_42%,#8A5346_78%,#4A2E25_100%)]">
          <span className="absolute inset-0 flex items-center justify-center font-[family-name:var(--font-plus-jakarta)] text-5xl font-medium text-[#FAF5F0]/90">
            {initial}
          </span>
        </div>
      )}

      <div
        className={`absolute inset-x-0 bottom-0 px-3 pt-10 pb-3 ${
          localImage
            ? ""
            : "bg-gradient-to-t from-[#4A2E25]/90 via-[#4A2E25]/45 to-transparent"
        }`}
      >
        <span
          className={`block font-[family-name:var(--font-plus-jakarta)] text-base leading-snug font-medium sm:text-lg ${
            localImage
              ? "text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.5)]"
              : "text-[#FAF5F0]"
          }`}
        >
          {category.name}
        </span>
      </div>
    </button>
  );
}

function ProductRow({
  product,
  showDivider,
}: {
  product: Product;
  showDivider: boolean;
}) {
  const soldOut = product.is_sold_out;

  return (
    <article
      className={`flex items-center gap-3 px-3.5 py-3 ${
        showDivider ? "border-b border-[#C58C7E]/30" : ""
      } ${soldOut ? "opacity-55" : ""}`}
    >
      {product.image_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={product.image_url}
          alt={product.name}
          className="h-14 w-14 shrink-0 rounded-xl object-cover"
        />
      ) : null}

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-[family-name:var(--font-plus-jakarta)] text-[15px] font-semibold text-[#4A2E25]">
                {product.name}
              </h3>
              {soldOut ? (
                <span className="rounded-full bg-[#C94A4A]/10 px-2 py-0.5 text-[11px] font-medium text-[#C94A4A]">
                  Tükendi
                </span>
              ) : null}
            </div>
            {product.description ? (
              <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[#4A2E25]/70">
                {product.description}
              </p>
            ) : null}
          </div>
          <p className="shrink-0 font-[family-name:var(--font-plus-jakarta)] text-sm font-semibold text-[#C94A4A]">
            {formatPrice(product.price)} ₺
          </p>
        </div>
      </div>
    </article>
  );
}
