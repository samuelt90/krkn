"use client";

import { useState } from "react";
import type { StoreProduct } from "@/lib/store-products";
import { trackExhibaEvent } from "@/components/analytics/ExhibaAnalytics";

type Props = {
  product: StoreProduct;
};

export default function ShareProductButton({ product }: Props) {
  const [copied, setCopied] = useState(false);
  const [manualUrl, setManualUrl] = useState("");

  const shareProduct = async () => {
    const url = new URL("/tienda", window.location.origin);

    url.searchParams.set("producto", product.id);

    const link = url.toString();

    setCopied(false);
    setManualUrl("");

    const registerShare = (
      method: "native" | "clipboard"
    ) => {
      void trackExhibaEvent("product_share", {
        product_id: product.id,
        product_name: product.name,
        category: product.category,
        method,
      });
    };

    // Compartir mediante las opciones nativas
    // del dispositivo.

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: product.name,
          url: link,
        });

        registerShare("native");

        return;
      } catch (error) {
        if (
          error instanceof Error &&
          error.name === "AbortError"
        ) {
          return;
        }
      }
    }

    // Copiar el enlace al portapapeles.

    try {
      await navigator.clipboard.writeText(link);

      setCopied(true);

      registerShare("clipboard");
    } catch {
      setManualUrl(link);
    }
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={shareProduct}
        aria-label="Compartir prenda"
        className="flex min-h-11 items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] transition-opacity hover:opacity-60"
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M12 15V3m-5 5 5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
        </svg>

        <span aria-live="polite">
          {copied ? "Copiado" : "Compartir"}
        </span>
      </button>

      {manualUrl && (
        <div className="absolute right-0 top-full z-50 mt-2 w-56 border border-black/15 bg-[#f4f3ef] p-3 shadow-sm">
          <p className="mb-2 text-xs">
            Copia el enlace de la prenda.
          </p>

          <input
            aria-label="Enlace de la prenda"
            readOnly
            value={manualUrl}
            onFocus={(event) => event.target.select()}
            className="w-full border border-black/20 bg-transparent p-2 text-xs"
          />

          <button
            type="button"
            onClick={() => setManualUrl("")}
            className="mt-2 text-xs underline"
          >
            Cerrar
          </button>
        </div>
      )}
    </div>
  );
}