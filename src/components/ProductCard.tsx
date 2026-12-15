import { useState } from "react";
import { Backpack, BookOpen, Coffee, Frame, Shirt, ToyBrick } from "lucide-react";
import { formatearEuros, type Producto } from "../types";

interface ProductCardProps {
  producto: Producto;
  onAdd: (producto: Producto, talla?: string) => void;
  onOpenAnime?: (animeId: number) => void;
}

const TALLAS_SUDADERA = ["S", "M", "L", "XL"] as const;

function IconoTipo({ tipo }: { tipo: string }) {
  const cls = "w-3.5 h-3.5 shrink-0";
  switch (tipo) {
    case "Sudadera":
      return <Shirt className={cls} />;
    case "Figura":
      return <ToyBrick className={cls} />;
    case "Póster":
      return <Frame className={cls} />;
    case "Manga":
      return <BookOpen className={cls} />;
    case "Jarra":
      return <Coffee className={cls} />;
    case "Mochila":
      return <Backpack className={cls} />;
    default:
      return <Shirt className={cls} />;
  }
}

export function ProductCard({ producto, onAdd, onOpenAnime }: ProductCardProps) {
  const esSudadera =
    producto.tipo === "Sudadera" || Boolean(producto.tallas?.length);
  const tallas = producto.tallas?.length ? producto.tallas : TALLAS_SUDADERA;

  const [talla, setTalla] = useState<string>("M");
  const [added, setAdded] = useState(false);

  const handleAdd = () => {
    onAdd(producto, esSudadera ? talla : undefined);
    setAdded(true);
    setTimeout(() => setAdded(false), 1200);
  };

  return (
    <div className="bg-[#231f33] border border-[#2f2944]/60 rounded-xl overflow-hidden flex flex-col">
      <div
        onClick={
          onOpenAnime ? () => onOpenAnime(producto.anime_id) : undefined
        }
        className={`aspect-square bg-[#1a1726] overflow-hidden relative ${
          onOpenAnime ? "cursor-pointer group" : ""
        }`}
      >
        {producto.imagen ? (
          <img
            loading="lazy"
            src={producto.imagen}
            alt={producto.nombre}
            className={`w-full h-full object-cover ${
              onOpenAnime
                ? "group-hover:scale-105 transition-transform duration-300"
                : ""
            }`}
          />
        ) : null}
      </div>

      <div className="p-2.5 flex flex-col gap-1.5 flex-1">
        <span className="inline-flex items-center gap-1.5 text-[0.72rem] text-[#ffb547] uppercase tracking-[0.5px] font-bold">
          <IconoTipo tipo={producto.tipo} />
          {producto.tipo}
        </span>

        <h5 className="text-[0.85rem] leading-[1.3] font-medium flex-1 text-[#ece9f5]">
          {producto.nombre}
        </h5>

        {esSudadera ? (
          <div className="flex items-center gap-1 pt-0.5" role="group" aria-label="Selector de talla">
            {tallas.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTalla(t)}
                className={`flex-1 py-1 text-[0.72rem] font-bold rounded-md border transition-colors ${
                  talla === t
                    ? "bg-[#ff5c7a] border-[#ff5c7a] text-white"
                    : "bg-[#1a1726] border-[#2f2944] text-[#9a94b0] hover:text-[#ece9f5]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        ) : null}

        <span className="font-extrabold text-[#ece9f5]">
          {formatearEuros(producto.precio)}
        </span>

        <button
          type="button"
          onClick={handleAdd}
          className="bg-[#ff5c7a] hover:brightness-110 transition-all text-white border-none rounded-lg py-1.5 px-2 text-[0.82rem] font-semibold"
        >
          {added ? "✓ Añadido" : "Añadir al carrito"}
        </button>
      </div>
    </div>
  );
}
