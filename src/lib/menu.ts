export type Category = {
  id: string;
  name: string;
  sort_order: number | null;
  image_url: string | null;
};

export type Product = {
  id: string;
  category_id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_active: boolean;
  is_sold_out: boolean;
  sort_order: number | null;
};

type CategoryRow = {
  id: string;
  name: string;
  sort_order?: number | null;
  image_url?: string | null;
};

type ProductRow = {
  id: string;
  category_id: string;
  name: string;
  description?: string | null;
  price: number | string;
  image_url?: string | null;
  is_active?: boolean | null;
  is_sold_out?: boolean | null;
  sort_order?: number | null;
};

export function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    sort_order: row.sort_order ?? null,
    image_url: row.image_url ?? null,
  };
}

export function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    category_id: row.category_id,
    name: row.name,
    description: row.description ?? null,
    price: Number(row.price),
    image_url: row.image_url ?? null,
    is_active: row.is_active ?? true,
    is_sold_out: row.is_sold_out ?? false,
    sort_order: row.sort_order ?? null,
  };
}

export function sortByOrderThenName<T extends { name: string; sort_order: number | null }>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    const orderA = a.sort_order ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.sort_order ?? Number.MAX_SAFE_INTEGER;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    return a.name.localeCompare(b.name, "tr");
  });
}

export function parsePriceInput(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) {
    return null;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.round(parsed * 100) / 100;
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(price);
}

export function getFileExtension(file: File): string {
  const fromName = file.name.split(".").pop()?.toLowerCase();
  if (fromName && /^[a-z0-9]+$/.test(fromName)) {
    return fromName;
  }

  switch (file.type) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/gif":
      return "gif";
    default:
      return "jpg";
  }
}
