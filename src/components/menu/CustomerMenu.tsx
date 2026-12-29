"use client";

import { useEffect, useMemo, useState } from "react";
import { formatPrice, type Category, type Product } from "@/lib/menu";

type CustomerMenuProps = {
  configured: boolean;
  categories: Category[];
  products: Product[];
  error: string | null;
};

export function CustomerMenu({
  configured,
  categories,
  products,
  error,
}: CustomerMenuProps) {
  const [activeCategoryId, setActiveCategoryId] = useState(
    categories[0]?.id ?? "",
  );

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
    if (categories.length === 0) {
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
  }, [categories]);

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

  return (
    <div className="mx-auto w-full max-w-lg">
      <nav
        aria-label="Kategoriler"
        className="sticky top-0 z-20 border-b border-[#C58C7E]/40 bg-[#FAF5F0]/95 backdrop-blur"
      >
        <div className="flex gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {categories.map((category) => {
            const isActive = category.id === activeCategoryId;
            return (
              <button
                key={category.id}
                type="button"
                onClick={() => scrollToCategory(category.id)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 font-[family-name:var(--font-playfair)] text-sm transition ${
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
              className="scroll-mt-16 pt-6"
            >
              <h2 className="font-[family-name:var(--font-playfair)] text-2xl text-[#4A2E25]">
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
