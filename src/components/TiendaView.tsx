import { useEffect, useRef, useState } from "react";
import type { Producto, ProductosPaginadosResponse } from "../types";
import { ProductCard } from "./ProductCard";

interface TiendaViewProps {
  cargados: number;
  cargandoCatalogo: boolean;
  totalCatalogo: number;
  onAddProducto: (producto: Producto, talla?: string) => void;
  onOpenAnime: (animeId: number) => void;
}

const CHIPS_TIPO = [
  { label: "Todos", valor: "" },
  { label: "Sudaderas", valor: "Sudadera" },
  { label: "Figuras", valor: "Figura" },
  { label: "Pósters", valor: "Póster" },
  { label: "Manga", valor: "Manga" },
  { label: "Jarras", valor: "Jarra" },
  { label: "Mochilas", valor: "Mochila" },
] as const;

function calcularPaginasVisibles(
  actual: number,
  total: number
): Array<number | "ellipsis"> {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const items: Array<number | "ellipsis"> = [1];
  const inicio = Math.max(2, actual - 1);
  const fin = Math.min(total - 1, actual + 1);
  if (inicio > 2) items.push("ellipsis");
  for (let p = inicio; p <= fin; p++) items.push(p);
  if (fin < total - 1) items.push("ellipsis");
  items.push(total);
  return items;
}

export function TiendaView({
  cargados,
  cargandoCatalogo,
  totalCatalogo,
  onAddProducto,
  onOpenAnime,
}: TiendaViewProps) {
  const [tipo, setTipo] = useState("");
  const [pagina, setPagina] = useState(1);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (cargados === 0) return;
    let cancelado = false;

    const cargar = async () => {
      try {
        const params = new URLSearchParams({
          tipo,
          pagina: String(pagina),
        });
        const res = await fetch(`/api/productos?${params.toString()}`);
        if (!res.ok || cancelado) return;
        const data = (await res.json()) as ProductosPaginadosResponse;
        if (cancelado) return;
        setProductos(data.productos);
        setTotal(data.total);
        setTotalPaginas(data.paginas);
        if (data.pagina && data.pagina !== pagina) {
          setPagina(data.pagina);
        }
      } catch {
        // Ignorar errores transitorios
      }
    };

    void cargar();
    return () => {
      cancelado = true;
    };
  }, [cargados, tipo, pagina]);

  const cambiarPagina = (nueva: number) => {
    setPagina(nueva);
    topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const paginasVisibles = calcularPaginasVisibles(pagina, totalPaginas);

  return (
    <section ref={topRef} className="pt-12 pb-20 scroll-mt-20">
      <div className="flex flex-wrap items-center gap-3 mb-2">
        <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold tracking-[-0.5px]">
          Tienda Anime<span className="text-[#ff5c7a]">Xal</span>Top
        </h1>
        {cargandoCatalogo ? (
          <span className="inline-flex items-center gap-2 text-xs text-[#9a94b0] bg-[#1a1726] border border-[#2f2944] px-3 py-1 rounded-full">
            <span className="w-2 h-2 rounded-full bg-[#ff5c7a] animate-pulse" />
            cargando más artículos ({cargados}/{totalCatalogo})
          </span>
        ) : null}
      </div>
      <p className="text-[#9a94b0] max-w-[640px] mb-6">
        Sudaderas, figuras, pósters, manga tomo 1, jarras y mochilas de tus animes
        favoritos. Haz clic en la imagen de cualquier artículo para abrir la
        ficha de su anime.
      </p>

      {/* Chips de filtro por tipo */}
      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Filtrar productos por tipo">
        {CHIPS_TIPO.map((chip) => {
          const activo = tipo === chip.valor;
          return (
            <button
              key={chip.label}
              type="button"
              onClick={() => {
                setTipo(chip.valor);
                setPagina(1);
              }}
              className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                activo
                  ? "bg-[#ff5c7a] border-[#ff5c7a] text-white"
                  : "bg-[#1a1726] border-[#2f2944] text-[#ece9f5] hover:border-[#ff5c7a]"
              }`}
            >
              {chip.label}
            </button>
          );
        })}
      </div>

      {/* Rejilla de productos (20 por página) */}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(190px,1fr))] gap-[18px] pb-8">
        {productos.length > 0 ? (
          productos.map((p) => (
            <ProductCard
              key={p.id}
              producto={p}
              onAdd={onAddProducto}
              onOpenAnime={onOpenAnime}
            />
          ))
        ) : (
          <div className="col-span-full text-center text-[#9a94b0] py-10">
            Cargando artículos de la tienda…
          </div>
        )}
      </div>

      {/* Paginación */}
      {total > 0 ? (
        <nav
          aria-label="Paginación de la tienda"
          className="flex flex-wrap items-center justify-center gap-2"
        >
          <button
            type="button"
            disabled={pagina <= 1}
            onClick={() => cambiarPagina(pagina - 1)}
            className="px-3.5 py-2 rounded-[10px] bg-[#1a1726] border border-[#2f2944] text-sm font-semibold text-[#ece9f5] hover:border-[#ff5c7a] disabled:opacity-40 disabled:hover:border-[#2f2944] disabled:cursor-not-allowed transition-colors"
          >
            Anterior
          </button>

          {paginasVisibles.map((item, idx) =>
            item === "ellipsis" ? (
              <span
                key={`el-${idx}`}
                className="px-2 text-[#9a94b0] select-none"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                onClick={() => cambiarPagina(item)}
                aria-current={item === pagina ? "page" : undefined}
                className={`min-w-[38px] px-3 py-2 rounded-[10px] border text-sm font-semibold transition-colors ${
                  item === pagina
                    ? "bg-[#ff5c7a] border-[#ff5c7a] text-white"
                    : "bg-[#1a1726] border-[#2f2944] text-[#ece9f5] hover:border-[#ff5c7a]"
                }`}
              >
                {item}
              </button>
            )
          )}

          <button
            type="button"
            disabled={pagina >= totalPaginas}
            onClick={() => cambiarPagina(pagina + 1)}
            className="px-3.5 py-2 rounded-[10px] bg-[#1a1726] border border-[#2f2944] text-sm font-semibold text-[#ece9f5] hover:border-[#ff5c7a] disabled:opacity-40 disabled:hover:border-[#2f2944] disabled:cursor-not-allowed transition-colors"
          >
            Siguiente
          </button>
        </nav>
      ) : null}
    </section>
  );
}
