import { useEffect, useRef } from "react";
import type { FichaAnimeResponse, Producto } from "../types";
import { AnimeCard } from "./AnimeCard";
import { ProductCard } from "./ProductCard";

interface AnimeModalProps {
  ficha: FichaAnimeResponse | null;
  cargando: boolean;
  onClose: () => void;
  onSelectAnime: (id: number) => void;
  onAddProducto: (producto: Producto, talla?: string) => void;
  onAskKitsu: (titulo: string) => void;
}

export function AnimeModal({
  ficha,
  cargando,
  onClose,
  onSelectAnime,
  onAddProducto,
  onAskKitsu,
}: AnimeModalProps) {
  const backdropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!ficha && !cargando) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [ficha, cargando, onClose]);

  useEffect(() => {
    if (ficha && backdropRef.current) {
      backdropRef.current.scrollTop = 0;
    }
  }, [ficha]);

  if (!ficha && !cargando) return null;

  const a = ficha?.anime;
  const titulo = a ? a.titulo_ingles || a.titulo : "";

  return (
    <div
      ref={backdropRef}
      onClick={(e) => {
        if (e.target === backdropRef.current) onClose();
      }}
      className="fixed inset-0 bg-black/70 z-40 overflow-y-auto px-4 py-[30px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="max-w-[980px] mx-auto bg-[#1a1726] rounded-[18px] overflow-hidden relative border border-[#2f2944]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar ficha"
          className="absolute top-3 right-3 bg-black/60 hover:bg-black/80 text-white border-none w-9 h-9 rounded-full text-[1.2rem] z-10 flex items-center justify-center"
        >
          ✕
        </button>

        {cargando || !a || !ficha ? (
          <div className="p-12 text-center text-[#9a94b0]">
            Cargando ficha del anime...
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 md:grid-cols-[240px_1fr] gap-6 p-6">
              <div>
                {a.imagen ? (
                  <img
                    loading="lazy"
                    src={a.imagen}
                    alt={titulo}
                    className="rounded-xl w-full max-w-[220px] md:max-w-none object-cover"
                  />
                ) : null}
              </div>

              <div>
                <h2 className="text-[1.6rem] font-bold leading-[1.2] pr-8 text-[#ece9f5]">
                  {titulo}
                </h2>
                <div className="text-[#9a94b0] text-[0.9rem] mt-1">
                  {a.titulo}
                  {a.titulo_japones ? ` · ${a.titulo_japones}` : ""}
                </div>

                <div className="flex flex-wrap gap-x-[18px] gap-y-2 my-2.5 text-[#9a94b0] text-[0.9rem]">
                  <span>
                    Nota <b className="text-[#ece9f5]">★ {a.nota ?? "-"}</b>
                  </span>
                  <span>
                    Ranking{" "}
                    <b className="text-[#ece9f5]">#{a.ranking ?? "-"}</b>
                  </span>
                  <span>
                    <b className="text-[#ece9f5]">{a.tipo || ""}</b> ·{" "}
                    {a.episodios ?? "?"} episodios
                  </span>
                  <span>
                    Año <b className="text-[#ece9f5]">{a.anio ?? "?"}</b>
                  </span>
                  {a.estado ? <span>{a.estado}</span> : null}
                  <span>
                    Estudio{" "}
                    <b className="text-[#ece9f5]">
                      {a.estudios.join(", ") || "-"}
                    </b>
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5 my-3">
                  {[...a.generos, ...a.temas, ...a.demografia].map((tag) => (
                    <span
                      key={tag}
                      className="bg-[#231f33] border border-[#2f2944] text-[0.78rem] px-2.5 py-[3px] rounded-full text-[#ece9f5]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>

                <p className="text-[#cfcae0] text-[0.93rem] max-h-[180px] overflow-y-auto pr-1.5 whitespace-pre-line">
                  {a.sinopsis || "Sin sinopsis."}
                </p>

                <div className="flex gap-2.5 mt-3.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onAskKitsu(titulo)}
                    className="bg-[#ff5c7a] hover:brightness-110 transition-all text-white border-none py-[9px] px-4 rounded-[10px] font-semibold"
                  >
                    Pregúntale a Kitsu por este anime
                  </button>
                  {a.trailer ? (
                    <a
                      href={`https://www.youtube.com/watch?v=${a.trailer}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-[#231f33] hover:bg-[#2c2740] border border-[#2f2944] text-[#ece9f5] py-[9px] px-4 rounded-[10px] font-semibold no-underline inline-flex items-center"
                    >
                      ▶ Ver tráiler
                    </a>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="mx-6 mb-6 p-4 rounded-2xl bg-[#14111f] border border-[#2f2944]">
              <h3 className="text-[1.2rem] font-bold mb-3.5">
                Llévate algo de <span className="text-[#ff5c7a]">{titulo}</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
                {ficha.productos.map((p) => (
                  <ProductCard
                    key={p.id}
                    producto={p}
                    onAdd={onAddProducto}
                  />
                ))}
              </div>
            </div>

            <div className="px-6 pt-1.5 pb-6">
              <h3 className="text-[1.15rem] font-bold mt-2.5 mb-3">
                Si te gusta <span className="text-[#ff5c7a]">{titulo}</span>, te
                recomendamos
              </h3>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-[18px]">
                {ficha.recomendados.map((rec) => (
                  <AnimeCard
                    key={rec.id}
                    anime={rec}
                    onSelect={onSelectAnime}
                  />
                ))}
              </div>
            </div>

            {ficha.productos_relacionados.length > 0 ? (
              <div className="px-6 pt-1.5 pb-6">
                <h3 className="text-[1.15rem] font-bold mt-2.5 mb-3">
                  También te puede interesar
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3.5">
                  {ficha.productos_relacionados.map((p) => (
                    <ProductCard
                      key={p.id}
                      producto={p}
                      onAdd={onAddProducto}
                    />
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
