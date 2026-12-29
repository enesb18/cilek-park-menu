import {
  mapCategory,
  mapProduct,
  sortByOrderThenName,
  type Category,
  type Product,
} from "@/lib/menu";
import {
  createServerSupabaseClient,
  isSupabaseConfigured,
} from "@/lib/supabase";

export type PublicMenu = {
  configured: boolean;
  categories: Category[];
  products: Product[];
  error: string | null;
};

export async function getPublicMenu(): Promise<PublicMenu> {
  if (!isSupabaseConfigured()) {
    return {
      configured: false,
      categories: [],
      products: [],
      error: null,
    };
  }

  try {
    const supabase = createServerSupabaseClient();
    const [categoriesResult, productsResult] = await Promise.all([
      supabase.from("categories").select("*"),
      supabase.from("products").select("*").eq("is_active", true),
    ]);

    if (categoriesResult.error) {
      throw categoriesResult.error;
    }
    if (productsResult.error) {
      throw productsResult.error;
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

    return {
      configured: true,
      categories,
      products,
      error: null,
    };
  } catch (error) {
    return {
      configured: true,
      categories: [],
      products: [],
      error:
        error instanceof Error
          ? error.message
          : "Menü yüklenirken bir hata oluştu.",
    };
  }
}
