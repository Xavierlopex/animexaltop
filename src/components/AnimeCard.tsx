import type { AnimeResumen } from "../types";

interface AnimeCardProps {
  anime: AnimeResumen;
  onSelect: (id: number) => void;
}

export function AnimeCard({ anime, onSelect }: AnimeCardProps) {
  const titulo = anime.titulo_ingles || anime.titulo;

  return (
    <button
      type="button"
      onClick={() => onSelect(anime.id)}
      className="group relative bg-[#1a1726] rounded-[14px] overflow-hidden border border-transparent hover:border-[#ff5c7a] hover:-translate-y-0.5 transition-all duration-200 text-left flex flex-col w-full"
    >
      <span className="absolute top-2 left-2 z-10 bg-black/75 text-[#ffb547] font-bold text-[0.85rem] px-2 py-0.5 rounded-full">
        ★ {anime.nota ?? "-"}
      </span>
      {anime.ranking ? (
        <span className="absolute top-2 right-2 z-10 bg-[#ff5c7a] text-white font-bold text-[0.75rem] px-2 py-0.5 rounded-full">
          #{anime.ranking}
        </span>
      ) : null}

      <div className="w-full aspect-[2/3] bg-[#231f33] overflow-hidden">
        {anime.imagen ? (
          <img
            loading="lazy"
            src={anime.imagen}
            alt={titulo}
            className="w-full h-full object-cover"
          />
        ) : null}
      </div>

      <div className="px-3 pt-2.5 pb-3 w-full">
        <h4 className="text-[0.92rem] font-semibold leading-[1.3] line-clamp-2 text-[#ece9f5]">
          {titulo}
        </h4>
        <div className="text-[#9a94b0] text-[0.8rem] mt-1">
          {anime.tipo || ""} · {anime.episodios ?? "?"} eps · {anime.anio ?? ""}
        </div>
      </div>
    </button>
  );
}
