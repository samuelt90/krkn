"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import Image from "next/image";
import gsap from "gsap";
import {
  getCategoryProducts,
  storeProducts,
  type StoreCategory,
  type StoreProduct,
} from "@/lib/store-products";
import CategorySelector from "./CategorySelector";
import ClothingRack from "./ClothingRack";
import ProductInfo from "./ProductInfo";
import CartDrawer from "./CartDrawer";
import { usePersistentCart } from "@/lib/cart";
import ShareProductButton from "./ShareProductButton";
import ProductRecommendations from "./ProductRecommendations";
import { trackEvent } from "@/lib/clarity";
import { trackExhibaEvent } from "@/components/analytics/ExhibaAnalytics";

export default function KrknStore() {
  const [category, setCategory] =
    useState<StoreCategory>("drop");
  const [selectedId, setSelectedId] = useState("store-01");
  const [detailProduct, setDetailProduct] =
    useState<StoreProduct | null>(null);

  const [size, setSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [cart, setCart] = usePersistentCart();
  const [cartOpen, setCartOpen] = useState(false);
  const [search, setSearch] = useState("");

  const originRef = useRef<DOMRect | null>(null);
  const detailSurfaceRef = useRef<HTMLDivElement>(null);
  const detailImageRef = useRef<HTMLDivElement>(null);
  const detailPanelRef = useRef<HTMLDivElement>(null);

  const products = useMemo(() => {
    const normalize = (value: string) =>
      value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim();

    const query = normalize(search);

    if (!query) {
      return getCategoryProducts(category);
    }

    return storeProducts.filter((product) => {
      const content = normalize(
        `${product.name} ${product.category} ${product.description}`
      );

      return query
        .split(/\s+/)
        .every((word) => content.includes(word));
    });
  }, [category, search]);

  // Registro de búsquedas en Clarity y Exhiba.
  useEffect(() => {
    const query = search.trim().toLowerCase();

    if (query.length < 2) return;

    const timer = window.setTimeout(() => {
      trackEvent("product_search", {
        search_result:
          products.length > 0
            ? "with_results"
            : "without_results",
      });

      void trackExhibaEvent("product_search", {
        query: query.slice(0, 120),
        results_count: products.length,
      });
    }, 700);

    return () => window.clearTimeout(timer);
  }, [search, products.length]);

  const selected = useMemo(
    () =>
      products.find((product) => product.id === selectedId) ??
      products[0] ??
      null,
    [products, selectedId]
  );

  const selectProduct = useCallback(
    (product: StoreProduct) => {
      setSelectedId(product.id);
    },
    []
  );

  // Registro de categorías consultadas.
  const changeCategory = (next: StoreCategory) => {
    const nextProducts = getCategoryProducts(next);

    if (next !== category || search.trim()) {
      trackEvent("category_view", {
        category: next,
      });

      void trackExhibaEvent("category_view", {
        category: next,
      });
    }

    setSearch("");
    setCategory(next);
    setSelectedId(nextProducts[0]?.id ?? "");
    setSize(null);
    setQuantity(1);
  };

  // Registro de productos consultados.
  const openProduct = useCallback(
    (product: StoreProduct, source: DOMRect | null) => {
      trackEvent("product_view", {
        viewed_product_id: product.id,
        viewed_product_name: product.name,
        viewed_category: product.category,
      });

      void trackExhibaEvent("product_view", {
        product_id: product.id,
        product_name: product.name,
        category: product.category,
      });

      originRef.current = source;
      setDetailProduct(product);
      setSelectedId(product.id);
      setSize(null);
      setQuantity(1);

      if (!source) {
        detailSurfaceRef.current?.scrollTo({
          top: 0,
          behavior: "auto",
        });
      }
    },
    []
  );

  // Abrir el detalle desde un enlace individual.
  useEffect(() => {
    const id = new URLSearchParams(
      window.location.search
    ).get("producto");

    const product = storeProducts.find(
      (item) => item.id === id
    );

    if (!product) return;

    const frame = window.requestAnimationFrame(() => {
      trackEvent("direct_product_visit", {
        direct_product_id: product.id,
      });

      openProduct(product, null);
    });

    return () => window.cancelAnimationFrame(frame);
  }, [openProduct]);

  useEffect(() => {
    if (!detailProduct) return;

    const surface = detailSurfaceRef.current;
    const image = detailImageRef.current;
    const panel = detailPanelRef.current;
    const source = originRef.current;

    if (!surface || !image || !panel) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    const target = image.getBoundingClientRect();

    const x = source
      ? source.left +
        source.width / 2 -
        (target.left + target.width / 2)
      : 0;

    const y = source
      ? source.top +
        source.height / 2 -
        (target.top + target.height / 2)
      : 0;

    const timeline = gsap.timeline();

    gsap.set(surface, { opacity: 1 });

    if (!reduced) {
      timeline.fromTo(
        image,
        {
          x,
          y,
          scaleX: source
            ? source.width / target.width
            : 0.8,
          scaleY: source
            ? source.height / target.height
            : 0.8,
          transformOrigin: "center center",
        },
        {
          x: 0,
          y: 0,
          scaleX: 1,
          scaleY: 1,
          duration: 0.75,
          ease: "power3.inOut",
        }
      );

      timeline.fromTo(
        panel,
        { opacity: 0, y: 24 },
        {
          opacity: 1,
          y: 0,
          duration: 0.45,
          ease: "power2.out",
        },
        "-=0.32"
      );
    } else {
      gsap.set([image, panel], {
        opacity: 1,
        clearProps: "transform",
      });
    }

    return () => {
      timeline.kill();
      document.body.style.overflow = previousOverflow;
    };
  }, [detailProduct]);

  const closeProduct = useCallback(() => {
    if (!detailProduct) return;

    // Eliminar el producto de la URL conservando
    // los demás parámetros de procedencia.
    const url = new URL(window.location.href);

    if (url.searchParams.has("producto")) {
      url.searchParams.delete("producto");

      window.history.replaceState(
        null,
        "",
        url.toString()
      );
    }

    const surface = detailSurfaceRef.current;
    const image = detailImageRef.current;
    const panel = detailPanelRef.current;
    const source = originRef.current;

    if (!surface || !image) {
      setDetailProduct(null);
      return;
    }

    const reduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    if (reduced || !source) {
      setDetailProduct(null);
      return;
    }

    gsap.killTweensOf([surface, image, panel]);

    const current = image.getBoundingClientRect();

    const x =
      source.left +
      source.width / 2 -
      (current.left + current.width / 2);

    const y =
      source.top +
      source.height / 2 -
      (current.top + current.height / 2);

    gsap.to(panel, {
      opacity: 0,
      y: 15,
      duration: 0.22,
    });

    gsap.to(image, {
      x,
      y,
      scaleX: source.width / current.width,
      scaleY: source.height / current.height,
      duration: 0.58,
      ease: "power3.inOut",
    });

    gsap.to(surface, {
      opacity: 0,
      delay: 0.36,
      duration: 0.25,
      onComplete: () => {
        setDetailProduct(null);
      },
    });
  }, [detailProduct]);

  useEffect(() => {
    if (!detailProduct || cartOpen) return;

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeProduct();
    };

    window.addEventListener("keydown", handleKey);

    return () =>
      window.removeEventListener("keydown", handleKey);
  }, [detailProduct, cartOpen, closeProduct]);

const addToCart = () => {
  if (
    !detailProduct ||
    !size ||
    detailProduct.price === null
  ) {
    return;
  }

  const product = detailProduct;
  const selectedSize = size;
  const unitPrice = detailProduct.price;

  setCart((current) => {
    const existing = current.find(
      (item) =>
        item.product.id === product.id &&
        item.size === selectedSize
    );

    if (existing) {
      return current.map((item) =>
        item.product.id === product.id &&
        item.size === selectedSize
          ? {
              ...item,
              quantity: item.quantity + quantity,
            }
          : item
      );
    }

    return [
      ...current,
      {
        product,
        size: selectedSize,
        quantity,
      },
    ];
  });

  void trackExhibaEvent("add_to_cart", {
    product_id: product.id,
    product_name: product.name,
    category: product.category,
    size: selectedSize,
    quantity,
    unit_price: unitPrice,
  });

  setCartOpen(true);
};

  const cartCount = cart.reduce(
    (total, item) => total + item.quantity,
    0
  );

  return (
    <main className="min-h-screen bg-[#f4f3ef] text-[#191919]">
      <header className="mx-auto flex max-w-[1600px] items-center justify-between border-b border-black/15 px-5 py-5 md:px-10 lg:px-16">
        <Link
          href="/"
          className="font-editorial text-3xl tracking-[-0.04em]"
        >
          KRKN
        </Link>

        <span className="hidden text-[10px] uppercase tracking-[0.2em] text-black/45 md:block">
          STREETWEAR / GUATEMALA
        </span>

        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="text-[11px] font-semibold tracking-[0.1em]"
        >
          CARRITO ({cartCount})
        </button>
      </header>

      <section className="mx-auto max-w-[1600px] px-5 pt-12 md:px-10 md:pt-14 lg:px-16">
        <div className="mb-10 text-center md:mb-14">
          <p className="text-[10px] uppercase tracking-[0.24em] text-black/45">
            KRKN / THE COLLECTION
          </p>

          <h1 className="font-editorial mt-4 text-[clamp(4rem,8vw,8.5rem)] uppercase leading-[0.85] tracking-[-0.04em]">
            LA TIENDA.
          </h1>
        </div>

        {/* Buscador de productos */}
        <div className="relative mb-7 flex w-full items-center border-b border-black/20 md:ml-auto md:max-w-[340px]">
          <svg
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            aria-hidden="true"
            className="shrink-0 text-black/50"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m16 16 5 5" />
          </svg>

          <input
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setCategory("drop");
            }}
            aria-label="Buscar productos"
            placeholder="Buscar una prenda..."
            className="w-full bg-transparent px-3 py-4 text-sm outline-none placeholder:text-black/40 [&::-webkit-search-cancel-button]:hidden"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              aria-label="Limpiar búsqueda"
              className="px-3 text-xl text-black/50"
            >
              ×
            </button>
          )}
        </div>

        <CategorySelector
          active={category}
          onChange={changeCategory}
        />
      </section>

      {/* Perchero y resultados de búsqueda */}
      <div className="mt-9 md:mt-12">
        {products.length > 0 ? (
          <ClothingRack
            products={products}
            selectedId={selected?.id ?? null}
            onSelect={selectProduct}
            onOpen={openProduct}
          />
        ) : (
          <div className="flex min-h-[350px] flex-col items-center justify-center px-6 text-center">
            <h2 className="font-editorial text-4xl uppercase">
              Sin resultados
            </h2>

            <p className="mt-3 text-sm text-black/50">
              No encontramos prendas que coincidan con tu búsqueda.
            </p>

            <button
              type="button"
              onClick={() => setSearch("")}
              className="mt-6 border-b border-black pb-2 text-xs font-semibold uppercase tracking-wider"
            >
              Ver todas las prendas
            </button>
          </div>
        )}
      </div>

      {products.length > 0 && (
        <div className="mx-auto flex max-w-[1600px] flex-col gap-4 border-t border-black/15 px-5 pb-24 pt-6 md:flex-row md:items-end md:justify-between md:px-10 lg:px-16">
          <div>
            <p className="text-[10px] uppercase tracking-[0.15em] text-black/45">
              PIEZA ACTUAL
            </p>

            <p className="font-editorial mt-2 text-3xl uppercase md:text-4xl">
              {selected?.name ?? "KRKN"}
            </p>
          </div>

          <p className="max-w-[260px] text-xs leading-relaxed text-black/50">
            Explora las prendas y selecciona una para ver sus detalles.
          </p>
        </div>
      )}

      {detailProduct && (
        <div
          ref={detailSurfaceRef}
          role="dialog"
          aria-modal="true"
          aria-label={`Detalle de ${detailProduct.name}`}
          className="fixed inset-0 z-[1000] overflow-y-auto bg-[#f4f3ef]"
          style={{ opacity: 0 }}
        >
          <div className="mx-auto min-h-dvh max-w-[1600px] px-5 pb-14 md:px-10 lg:px-16">
            <div className="flex items-center justify-between border-b border-black/15 py-5">
              <span className="font-editorial text-3xl">
                KRKN
              </span>

              <div className="flex items-center gap-4 sm:gap-7">
                <ShareProductButton
                  key={detailProduct.id}
                  product={detailProduct}
                />

                <button
                  type="button"
                  onClick={closeProduct}
                  className="text-[11px] font-semibold uppercase tracking-[0.12em]"
                >
                  CERRAR ×
                </button>
              </div>
            </div>

            <div className="grid min-h-[calc(100dvh-85px)] items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(330px,430px)] lg:gap-16">
              <div className="relative flex min-h-[43dvh] items-center justify-center md:min-h-[65dvh]">
                <div
                  ref={detailImageRef}
                  className="relative h-[43dvh] w-full max-w-[540px] md:h-[72dvh]"
                >
                  <Image
                    src={detailProduct.image}
                    alt={detailProduct.name}
                    fill
                    sizes="(max-width: 1023px) 90vw, 540px"
                    className="object-contain"
                    priority
                  />
                </div>
              </div>

              <div
                ref={detailPanelRef}
                className="pb-10 lg:pb-0"
              >
                <ProductInfo
                  product={detailProduct}
                  size={size}
                  quantity={quantity}
                  onSizeChange={(nextSize) => {
                    if (nextSize !== size) {
                      trackEvent("size_select", {
                        selected_size: nextSize,
                        size_product_id: detailProduct.id,
                      });

                      if (
                        typeof nextSize === "string" &&
                        nextSize.trim()
                      ) {
                        void trackExhibaEvent("size_select", {
                          product_id: detailProduct.id,
                          size: nextSize,
                        });
                      }
                    }

                    setSize(nextSize);
                  }}
                  onQuantityChange={setQuantity}
                  onAdd={addToCart}
                />
              </div>
            </div>

            <ProductRecommendations
              product={detailProduct}
              onSelect={(product) => openProduct(product, null)}
            />
          </div>
        </div>
      )}

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onQuantityChange={(id, selectedSize, delta) => {
          setCart((current) =>
            current.map((item) =>
              item.product.id === id &&
              item.size === selectedSize
                ? {
                    ...item,
                    quantity: Math.max(
                      1,
                      item.quantity + delta
                    ),
                  }
                : item
            )
          );
        }}
        onRemove={(id, selectedSize) => {
          setCart((current) =>
            current.filter(
              (item) =>
                !(
                  item.product.id === id &&
                  item.size === selectedSize
                )
            )
          );
        }}
      />
    </main>
  );
}