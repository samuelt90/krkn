import Image from "next/image";
import {
  storeProducts,
  formatPrice,
  type StoreProduct,
} from "@/lib/store-products";

type Props = {
  product: StoreProduct;
  onSelect: (product: StoreProduct) => void;
};

const complementaryProducts: Record<string, string[]> = {
  "store-01": ["store-02", "store-06"],
  "store-02": ["store-01", "store-04"],
  "store-03": ["store-02", "store-05"],
  "store-04": ["store-02", "store-01"],
  "store-05": ["store-03", "store-02"],
  "store-06": ["store-01", "store-02"],
};

export default function ProductRecommendations({
  product,
  onSelect,
}: Props) {
  const recommendations = (
    complementaryProducts[product.id] ?? []
  )
    .map((id) =>
      storeProducts.find((item) => item.id === id)
    )
    .filter(
      (item): item is StoreProduct =>
        item !== undefined && item.id !== product.id
    );

  if (!recommendations.length) return null;

  return (
    <section
      aria-label="Prendas complementarias"
      className="mt-10 border-t border-black/20 pb-10 pt-8 md:mt-16 md:pt-12"
    >
      <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-black/45">
        KRKN / COMPLEMENTOS
      </p>

      <h2 className="font-editorial mt-3 text-[clamp(3rem,5vw,5rem)] uppercase leading-[0.85]">
        Completa tu fit.
      </h2>

      <p className="mt-4 text-sm text-black/55">
        Prendas que combinan con tu selección.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-4 md:max-w-[760px] md:gap-8">
        {recommendations.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelect(item)}
            aria-label={`Ver ${item.name}`}
            className="group text-left"
          >
            <div className="relative aspect-[4/5] overflow-hidden bg-black/[0.035]">
              <Image
                src={item.image}
                alt={item.name}
                fill
                sizes="(max-width: 767px) 45vw, 360px"
                className="object-contain p-4 transition-transform duration-500 group-hover:scale-105 md:p-8"
              />
            </div>

            <h3 className="font-editorial mt-4 text-xl uppercase leading-none md:text-3xl">
              {item.name}
            </h3>

            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs font-semibold md:text-sm">
                {formatPrice(item.price)}
              </span>

              <span
                aria-hidden="true"
                className="text-xl transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
              >
                ↗
              </span>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}