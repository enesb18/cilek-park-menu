"use client";

import Image from "next/image";
import {
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  ImagePlus,
  LogOut,
  Plus,
  Save,
  Search,
  X,
} from "lucide-react";
import type { Session } from "@supabase/supabase-js";
import {
  formatPrice,
  getFileExtension,
  mapCategory,
  mapProduct,
  parsePriceInput,
  sortByOrderThenName,
  type Category,
  type Product,
} from "@/lib/menu";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  resolveAdminEmail,
} from "@/lib/supabase";

const MENU_IMAGES_BUCKET = "menu-images";

type NewProductForm = {
  categoryId: string;
  name: string;
  description: string;
  price: string;
  file: File | null;
};

const emptyNewProductForm: NewProductForm = {
  categoryId: "",
  name: "",
  description: "",
  price: "",
  file: null,
};

export function AdminPanel() {
  const configured = isSupabaseConfigured();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!configured);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginPending, setLoginPending] = useState(false);

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [busyProductId, setBusyProductId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newProduct, setNewProduct] = useState<NewProductForm>(emptyNewProductForm);
  const [createError, setCreateError] = useState<string | null>(null);
  const [createPending, setCreatePending] = useState(false);

  const loadMenu = useCallback(async () => {
    setMenuLoading(true);
    setMenuError(null);

    try {
      const supabase = getSupabaseClient();
      const [categoriesResult, productsResult] = await Promise.all([
        supabase.from("categories").select("*"),
        supabase.from("products").select("*"),
      ]);

      if (categoriesResult.error) {
        throw categoriesResult.error;
      }
      if (productsResult.error) {
        throw productsResult.error;
      }

      const nextCategories = sortByOrderThenName(
        (categoriesResult.data ?? []).map(mapCategory),
      );
      const nextProducts = sortByOrderThenName(
        (productsResult.data ?? []).map(mapProduct),
      );

      setCategories(nextCategories);
      setProducts(nextProducts);
      setPriceDrafts(
        Object.fromEntries(
          nextProducts.map((product) => [product.id, String(product.price)]),
        ),
      );
    } catch (error) {
      setMenuError(
        error instanceof Error
          ? error.message
          : "Menü verileri yüklenirken bir hata oluştu.",
      );
    } finally {
      setMenuLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!configured) {
      return;
    }

    const supabase = getSupabaseClient();
    let isMounted = true;

    async function applySession(nextSession: Session | null) {
      if (!isMounted) {
        return;
      }
      setSession(nextSession);
      setAuthReady(true);
      if (nextSession) {
        await loadMenu();
      }
    }

    supabase.auth.getSession().then(({ data }) => {
      void applySession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      void applySession(nextSession);
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [configured, loadMenu]);

  const categoryNameById = useMemo(() => {
    return new Map(categories.map((category) => [category.id, category.name]));
  }, [categories]);

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLocaleLowerCase("tr");

    return products.filter((product) => {
      const matchesCategory =
        selectedCategoryId === "all" || product.category_id === selectedCategoryId;
      if (!matchesCategory) {
        return false;
      }
      if (!query) {
        return true;
      }

      const categoryName = categoryNameById.get(product.category_id) ?? "";
      return [product.name, product.description ?? "", categoryName]
        .join(" ")
        .toLocaleLowerCase("tr")
        .includes(query);
    });
  }, [products, selectedCategoryId, searchQuery, categoryNameById]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoginError(null);
    setLoginPending(true);

    try {
      const supabase = getSupabaseClient();
      const email = resolveAdminEmail(username);
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }

      setPassword("");
    } catch (error) {
      setLoginError(
        error instanceof Error
          ? error.message
          : "Giriş yapılamadı. Kullanıcı adı ve şifreyi kontrol edin.",
      );
    } finally {
      setLoginPending(false);
    }
  }

  async function handleLogout() {
    const supabase = getSupabaseClient();
    await supabase.auth.signOut();
    setStatusMessage(null);
  }

  async function savePrice(product: Product) {
    const parsed = parsePriceInput(priceDrafts[product.id] ?? "");
    if (parsed === null) {
      setMenuError("Geçerli bir fiyat girin.");
      return;
    }

    setBusyProductId(product.id);
    setMenuError(null);
    setStatusMessage(null);

    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from("products")
        .update({ price: parsed })
        .eq("id", product.id);

      if (error) {
        throw error;
      }

      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, price: parsed } : item,
        ),
      );
      setPriceDrafts((current) => ({
        ...current,
        [product.id]: String(parsed),
      }));
      setStatusMessage(`${product.name} fiyatı kaydedildi.`);
    } catch (error) {
      setMenuError(
        error instanceof Error ? error.message : "Fiyat kaydedilemedi.",
      );
    } finally {
      setBusyProductId(null);
    }
  }

  async function toggleProductField(
    product: Product,
    field: "is_active" | "is_sold_out",
  ) {
    const nextValue = !product[field];
    setBusyProductId(product.id);
    setMenuError(null);
    setStatusMessage(null);

    try {
      const supabase = getSupabaseClient();
      const { error } = await supabase
        .from("products")
        .update({ [field]: nextValue })
        .eq("id", product.id);

      if (error) {
        throw error;
      }

      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, [field]: nextValue } : item,
        ),
      );
    } catch (error) {
      setMenuError(
        error instanceof Error ? error.message : "Ürün güncellenemedi.",
      );
    } finally {
      setBusyProductId(null);
    }
  }

  async function uploadProductImage(productId: string, file: File) {
    const supabase = getSupabaseClient();
    const extension = getFileExtension(file);
    const path = `products/${productId}-${Date.now()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from(MENU_IMAGES_BUCKET)
      .upload(path, file, {
        cacheControl: "3600",
        upsert: true,
        contentType: file.type || undefined,
      });

    if (uploadError) {
      throw uploadError;
    }

    const { data } = supabase.storage.from(MENU_IMAGES_BUCKET).getPublicUrl(path);
    const { error: updateError } = await supabase
      .from("products")
      .update({ image_url: data.publicUrl })
      .eq("id", productId);

    if (updateError) {
      throw updateError;
    }

    return data.publicUrl;
  }

  async function handleImageChange(product: Product, file: File | undefined) {
    if (!file) {
      return;
    }

    setBusyProductId(product.id);
    setMenuError(null);
    setStatusMessage(null);

    try {
      const publicUrl = await uploadProductImage(product.id, file);
      setProducts((current) =>
        current.map((item) =>
          item.id === product.id ? { ...item, image_url: publicUrl } : item,
        ),
      );
      setStatusMessage(`${product.name} fotoğrafı güncellendi.`);
    } catch (error) {
      setMenuError(
        error instanceof Error ? error.message : "Fotoğraf yüklenemedi.",
      );
    } finally {
      setBusyProductId(null);
    }
  }

  async function handleCreateProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateError(null);

    const parsedPrice = parsePriceInput(newProduct.price);
    if (!newProduct.categoryId) {
      setCreateError("Kategori seçin.");
      return;
    }
    if (!newProduct.name.trim()) {
      setCreateError("Ürün adı gerekli.");
      return;
    }
    if (parsedPrice === null) {
      setCreateError("Geçerli bir fiyat girin.");
      return;
    }

    setCreatePending(true);

    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase
        .from("products")
        .insert({
          category_id: newProduct.categoryId,
          name: newProduct.name.trim(),
          description: newProduct.description.trim() || null,
          price: parsedPrice,
          is_active: true,
          is_sold_out: false,
        })
        .select("*")
        .single();

      if (error) {
        throw error;
      }

      let created = mapProduct(data);

      if (newProduct.file) {
        const publicUrl = await uploadProductImage(created.id, newProduct.file);
        created = { ...created, image_url: publicUrl };
      }

      setProducts((current) => sortByOrderThenName([...current, created]));
      setPriceDrafts((current) => ({
        ...current,
        [created.id]: String(created.price),
      }));
      setNewProduct(emptyNewProductForm);
      setIsCreateOpen(false);
      setStatusMessage(`${created.name} menüye eklendi.`);
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : "Ürün eklenemedi.",
      );
    } finally {
      setCreatePending(false);
    }
  }

  function handlePriceKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    product: Product,
  ) {
    if (event.key === "Enter") {
      event.preventDefault();
      void savePrice(product);
    }
  }

  if (!configured) {
    return (
      <main className="flex min-h-full flex-1 items-center justify-center bg-[#FAF5F0] px-4 py-10 text-[#4A2E25]">
        <section className="w-full max-w-md rounded-3xl border border-[#C58C7E]/40 bg-white p-8 shadow-sm">
          <h1 className="text-2xl font-semibold">Supabase ayarı gerekli</h1>
          <p className="mt-3 text-sm leading-6 text-[#4A2E25]/80">
            `.env.local` dosyasına `NEXT_PUBLIC_SUPABASE_URL` ve
            `NEXT_PUBLIC_SUPABASE_ANON_KEY` değerlerini ekleyin, ardından
            uygulamayı yeniden başlatın.
          </p>
        </section>
      </main>
    );
  }

  if (!authReady) {
    return (
      <main className="flex min-h-full flex-1 items-center justify-center bg-[#FAF5F0] text-[#4A2E25]">
        <p className="text-sm">Oturum kontrol ediliyor...</p>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="flex min-h-full flex-1 items-center justify-center bg-[#FAF5F0] px-4 py-10 text-[#4A2E25]">
        <section className="w-full max-w-md rounded-3xl border border-[#C58C7E]/40 bg-white p-8 shadow-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <Image
              src="/logo.png"
              alt="Çilek Park Cafe"
              width={112}
              height={112}
              className="h-28 w-28 rounded-full object-cover"
              priority
            />
            <h1 className="mt-4 text-2xl font-semibold">Yönetim Paneli</h1>
            <p className="mt-1 text-sm text-[#C58C7E]">Çilek Park Cafe</p>
          </div>

          <form className="space-y-4" onSubmit={handleLogin}>
            <label className="block text-sm font-medium">
              Kullanıcı Adı
              <input
                className="mt-1.5 w-full rounded-2xl border border-[#C58C7E]/50 bg-[#FAF5F0] px-4 py-3 outline-none ring-[#C94A4A] focus:ring-2"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                required
              />
            </label>
            <label className="block text-sm font-medium">
              Şifre
              <input
                className="mt-1.5 w-full rounded-2xl border border-[#C58C7E]/50 bg-[#FAF5F0] px-4 py-3 outline-none ring-[#C94A4A] focus:ring-2"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                required
              />
            </label>

            {loginError ? (
              <p className="rounded-2xl bg-[#C94A4A]/10 px-4 py-3 text-sm text-[#C94A4A]">
                {loginError}
              </p>
            ) : null}

            <button
              className="w-full rounded-2xl bg-[#C94A4A] px-4 py-3 font-medium text-white transition hover:bg-[#b33f3f] disabled:opacity-60"
              type="submit"
              disabled={loginPending}
            >
              {loginPending ? "Giriş yapılıyor..." : "Giriş Yap"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-full flex-1 bg-[#FAF5F0] text-[#4A2E25]">
      <header className="border-b border-[#C58C7E]/30 bg-white/80">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <Image
              src="/logo.png"
              alt="Çilek Park Cafe"
              width={56}
              height={56}
              className="h-14 w-14 rounded-full object-cover"
            />
            <div>
              <p className="text-sm text-[#C58C7E]">Çilek Park Cafe</p>
              <h1 className="text-xl font-semibold">Menü Yönetimi</h1>
            </div>
          </div>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#C58C7E]/50 bg-white px-4 py-2.5 text-sm font-medium transition hover:bg-[#FAF5F0]"
            type="button"
            onClick={() => void handleLogout()}
          >
            <LogOut className="h-4 w-4" />
            Çıkış Yap
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-4 py-6">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row">
            <label className="relative block flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#C58C7E]" />
              <input
                className="w-full rounded-2xl border border-[#C58C7E]/40 bg-white py-3 pr-4 pl-10 outline-none ring-[#C94A4A] focus:ring-2"
                placeholder="Ürün ara"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>
            <select
              className="rounded-2xl border border-[#C58C7E]/40 bg-white px-4 py-3 outline-none ring-[#C94A4A] focus:ring-2"
              value={selectedCategoryId}
              onChange={(event) => setSelectedCategoryId(event.target.value)}
            >
              <option value="all">Tüm kategoriler</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
          <button
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#C94A4A] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#b33f3f]"
            type="button"
            onClick={() => {
              setCreateError(null);
              setNewProduct({
                ...emptyNewProductForm,
                categoryId: categories[0]?.id ?? "",
              });
              setIsCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Yeni Ürün Ekle
          </button>
        </div>

        {menuError ? (
          <p className="rounded-2xl bg-[#C94A4A]/10 px-4 py-3 text-sm text-[#C94A4A]">
            {menuError}
          </p>
        ) : null}
        {statusMessage ? (
          <p className="rounded-2xl bg-[#C58C7E]/15 px-4 py-3 text-sm text-[#4A2E25]">
            {statusMessage}
          </p>
        ) : null}

        {menuLoading ? (
          <p className="text-sm text-[#C58C7E]">Menü yükleniyor...</p>
        ) : filteredProducts.length === 0 ? (
          <p className="rounded-3xl border border-dashed border-[#C58C7E]/50 bg-white px-6 py-10 text-center text-sm text-[#4A2E25]/70">
            Gösterilecek ürün bulunamadı.
          </p>
        ) : (
          <div className="grid gap-4">
            {filteredProducts.map((product) => {
              const isBusy = busyProductId === product.id;
              const categoryName =
                categoryNameById.get(product.category_id) ?? "Kategori yok";

              return (
                <article
                  key={product.id}
                  className="rounded-3xl border border-[#C58C7E]/30 bg-white p-4 shadow-sm"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
                    <div className="flex h-28 w-full items-center justify-center overflow-hidden rounded-2xl bg-[#FAF5F0] lg:w-28">
                      {product.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImagePlus className="h-8 w-8 text-[#C58C7E]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold">{product.name}</h2>
                        <span className="rounded-full bg-[#FAF5F0] px-2.5 py-1 text-xs text-[#C58C7E]">
                          {categoryName}
                        </span>
                        {!product.is_active ? (
                          <span className="rounded-full bg-[#4A2E25]/10 px-2.5 py-1 text-xs">
                            Gizli
                          </span>
                        ) : null}
                        {product.is_sold_out ? (
                          <span className="rounded-full bg-[#C94A4A]/10 px-2.5 py-1 text-xs text-[#C94A4A]">
                            Tükendi
                          </span>
                        ) : null}
                      </div>
                      {product.description ? (
                        <p className="mt-1 text-sm leading-6 text-[#4A2E25]/75">
                          {product.description}
                        </p>
                      ) : null}
                      <p className="mt-2 text-sm font-medium text-[#C94A4A]">
                        {formatPrice(product.price)} ₺
                      </p>
                    </div>

                    <div className="grid w-full gap-3 lg:w-[320px]">
                      <div className="flex gap-2">
                        <label className="flex-1 text-xs font-medium">
                          Fiyat (₺)
                          <input
                            className="mt-1 w-full rounded-2xl border border-[#C58C7E]/40 bg-[#FAF5F0] px-3 py-2.5 outline-none ring-[#C94A4A] focus:ring-2"
                            inputMode="decimal"
                            value={priceDrafts[product.id] ?? ""}
                            onChange={(event) =>
                              setPriceDrafts((current) => ({
                                ...current,
                                [product.id]: event.target.value,
                              }))
                            }
                            onKeyDown={(event) =>
                              handlePriceKeyDown(event, product)
                            }
                            disabled={isBusy}
                          />
                        </label>
                        <button
                          className="mt-5 inline-flex items-center gap-1.5 rounded-2xl bg-[#4A2E25] px-3 py-2.5 text-sm font-medium text-white disabled:opacity-60"
                          type="button"
                          onClick={() => void savePrice(product)}
                          disabled={isBusy}
                        >
                          <Save className="h-4 w-4" />
                          Kaydet
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <ToggleButton
                          label="Menüde Göster"
                          checked={product.is_active}
                          disabled={isBusy}
                          onClick={() =>
                            void toggleProductField(product, "is_active")
                          }
                        />
                        <ToggleButton
                          label="Tükendi"
                          checked={product.is_sold_out}
                          disabled={isBusy}
                          onClick={() =>
                            void toggleProductField(product, "is_sold_out")
                          }
                        />
                      </div>

                      <label className="block text-xs font-medium">
                        Fotoğraf yükle / değiştir
                        <input
                          className="mt-1 block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-[#C58C7E] file:px-3 file:py-2 file:text-white"
                          type="file"
                          accept="image/*"
                          disabled={isBusy}
                          onChange={(event) => {
                            const file = event.target.files?.[0];
                            event.target.value = "";
                            void handleImageChange(product, file);
                          }}
                        />
                      </label>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {isCreateOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[#4A2E25]/40 p-4 sm:items-center">
          <section className="w-full max-w-lg rounded-3xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-semibold">Yeni Ürün Ekle</h2>
              <button
                className="rounded-full p-2 hover:bg-[#FAF5F0]"
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Kapat"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form className="space-y-4" onSubmit={handleCreateProduct}>
              <label className="block text-sm font-medium">
                Kategori
                <select
                  className="mt-1.5 w-full rounded-2xl border border-[#C58C7E]/40 bg-[#FAF5F0] px-4 py-3 outline-none ring-[#C94A4A] focus:ring-2"
                  value={newProduct.categoryId}
                  onChange={(event) =>
                    setNewProduct((current) => ({
                      ...current,
                      categoryId: event.target.value,
                    }))
                  }
                  required
                >
                  <option value="">Kategori seçin</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm font-medium">
                Ad
                <input
                  className="mt-1.5 w-full rounded-2xl border border-[#C58C7E]/40 bg-[#FAF5F0] px-4 py-3 outline-none ring-[#C94A4A] focus:ring-2"
                  value={newProduct.name}
                  onChange={(event) =>
                    setNewProduct((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  required
                />
              </label>
              <label className="block text-sm font-medium">
                Açıklama
                <textarea
                  className="mt-1.5 min-h-24 w-full rounded-2xl border border-[#C58C7E]/40 bg-[#FAF5F0] px-4 py-3 outline-none ring-[#C94A4A] focus:ring-2"
                  value={newProduct.description}
                  onChange={(event) =>
                    setNewProduct((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                />
              </label>
              <label className="block text-sm font-medium">
                Fiyat (₺)
                <input
                  className="mt-1.5 w-full rounded-2xl border border-[#C58C7E]/40 bg-[#FAF5F0] px-4 py-3 outline-none ring-[#C94A4A] focus:ring-2"
                  inputMode="decimal"
                  value={newProduct.price}
                  onChange={(event) =>
                    setNewProduct((current) => ({
                      ...current,
                      price: event.target.value,
                    }))
                  }
                  required
                />
              </label>
              <label className="block text-sm font-medium">
                Fotoğraf (opsiyonel)
                <input
                  className="mt-1.5 block w-full text-sm file:mr-3 file:rounded-xl file:border-0 file:bg-[#C58C7E] file:px-3 file:py-2 file:text-white"
                  type="file"
                  accept="image/*"
                  onChange={(event) =>
                    setNewProduct((current) => ({
                      ...current,
                      file: event.target.files?.[0] ?? null,
                    }))
                  }
                />
              </label>

              {createError ? (
                <p className="rounded-2xl bg-[#C94A4A]/10 px-4 py-3 text-sm text-[#C94A4A]">
                  {createError}
                </p>
              ) : null}

              <button
                className="w-full rounded-2xl bg-[#C94A4A] px-4 py-3 font-medium text-white disabled:opacity-60"
                type="submit"
                disabled={createPending}
              >
                {createPending ? "Kaydediliyor..." : "Ürünü Kaydet"}
              </button>
            </form>
          </section>
        </div>
      ) : null}
    </main>
  );
}

function ToggleButton({
  label,
  checked,
  disabled,
  onClick,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`rounded-2xl px-3 py-2.5 text-left text-xs font-medium transition ${
        checked
          ? "bg-[#C94A4A] text-white"
          : "border border-[#C58C7E]/40 bg-[#FAF5F0] text-[#4A2E25]"
      } disabled:opacity-60`}
      type="button"
      aria-pressed={checked}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="block">{label}</span>
      <span className="mt-0.5 block text-[11px] opacity-80">
        {checked ? "Açık" : "Kapalı"}
      </span>
    </button>
  );
}
