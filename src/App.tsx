import { ChartColumn } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { AnimeCard } from "./components/AnimeCard";
import { AnimeModal } from "./components/AnimeModal";
import { CartDrawer } from "./components/CartDrawer";
import { CheckoutModal } from "./components/CheckoutModal";
import { DashboardView } from "./components/DashboardView";
import { KitsuChat } from "./components/KitsuChat";
import { TiendaView } from "./components/TiendaView";
import type {
  AnimeResumen,
  AnimesPaginadosResponse,
  EstadoCarga,
  FichaAnimeResponse,
  LineaCarrito,
  Producto,
} from "./types";

type Vista = "ranking" | "tienda" | "dashboard";

// La vista se refleja en la URL (#dashboard) para poder enlazarla directamente
function vistaDesdeHash(): Vista {
  const h = window.location.hash.slice(1);
  return h === "tienda" || h === "dashboard" ? h : "ranking";
}

const STORAGE_KEY = "animexaltop_carrito";

function cargarCarritoLocal(): LineaCarrito[] {
  try {
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem("animetop_carrito");
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function calcularPaginasVisibles(actual: number, total: number): Array<number | "ellipsis"> {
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

export default function App() {
  const [estado, setEstado] = useState<EstadoCarga>({
    listo: false,
    cargando: true,
    cargados: 0,
    total: 200,
    error: null,
  });

  const [podio, setPodio] = useState<AnimeResumen[]>([]);
  const [animes, setAnimes] = useState<AnimeResumen[]>([]);
  const [totalAnimes, setTotalAnimes] = useState(0);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [pagina, setPagina] = useState(1);
  const [generos, setGeneros] = useState<string[]>([]);

  const [buscar, setBuscar] = useState("");
  const [debouncedBuscar, setDebouncedBuscar] = useState("");
  const [genero, setGenero] = useState("");
  const [orden, setOrden] = useState("nota");

  const [vista, setVista] = useState<Vista>(vistaDesdeHash);
  const [ficha, setFicha] = useState<FichaAnimeResponse | null>(null);
  const [cargandoFicha, setCargandoFicha] = useState(false);

  const [carrito, setCarrito] = useState<LineaCarrito[]>(cargarCarritoLocal);
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [checkoutAbierto, setCheckoutAbierto] = useState(false);

  const [chatAbierto, setChatAbierto] = useState(false);
  const [promptExterno, setPromptExterno] = useState<{
    id: number;
    texto: string;
  } | null>(null);

  const rankingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (vistaDesdeHash() !== vista) {
      window.history.pushState(
        null,
        "",
        vista === "ranking" ? window.location.pathname : `#${vista}`
      );
      window.scrollTo(0, 0);
    }
  }, [vista]);

  useEffect(() => {
    const alNavegar = () => setVista(vistaDesdeHash());
    window.addEventListener("popstate", alNavegar);
    return () => window.removeEventListener("popstate", alNavegar);
  }, []);

  // Guardar carrito en localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(carrito));
    } catch {
      // Ignorar si el almacenamiento está bloqueado
    }
  }, [carrito]);

  // Debounce de búsqueda y reset a página 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedBuscar(buscar);
      setPagina(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [buscar]);

  // Polling ligero del estado mientras el servidor descarga en segundo plano
  useEffect(() => {
    let cancelado = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const comprobarEstado = async () => {
      try {
        const res = await fetch("/api/estado");
        if (!res.ok) throw new Error("Estado HTTP " + res.status);
        const data = (await res.json()) as EstadoCarga;
        if (cancelado) return;
        setEstado(data);
        if (data.cargando || !data.listo) {
          timer = setTimeout(comprobarEstado, 1100);
        }
      } catch {
        if (!cancelado) {
          timer = setTimeout(comprobarEstado, 1500);
        }
      }
    };

    void comprobarEstado();
    return () => {
      cancelado = true;
      if (timer) clearTimeout(timer);
    };
  }, []);

  // Cargar podio y géneros conforme llegan nuevas páginas del catálogo
  useEffect(() => {
    if (!estado.listo || estado.cargados === 0) return;
    let cancelado = false;

    const actualizarBase = async () => {
      try {
        const [resPodio, resGeneros] = await Promise.all([
          fetch("/api/animes?orden=nota&pagina=1"),
          fetch("/api/generos"),
        ]);
        if (cancelado) return;
        if (resPodio.ok) {
          const dataPodio = (await resPodio.json()) as AnimesPaginadosResponse;
          if (!cancelado) setPodio(dataPodio.animes.slice(0, 3));
        }
        if (resGeneros.ok) {
          const gens = (await resGeneros.json()) as string[];
          if (!cancelado) setGeneros(gens);
        }
      } catch {
        // Ignorar errores transitorios mientras sigue cargando
      }
    };

    void actualizarBase();
    return () => {
      cancelado = true;
    };
  }, [estado.listo, estado.cargados]);

  // Cargar la página actual del ranking (también refresca si llegan más animes en segundo plano)
  useEffect(() => {
    if (!estado.listo || estado.cargados === 0) return;
    let cancelado = false;

    const cargarPagina = async () => {
      try {
        const params = new URLSearchParams({
          q: debouncedBuscar,
          genero,
          orden,
          pagina: String(pagina),
        });
        const res = await fetch(`/api/animes?${params.toString()}`);
        if (!res.ok || cancelado) return;
        const data = (await res.json()) as AnimesPaginadosResponse;
        if (cancelado) return;
        setAnimes(data.animes);
        setTotalAnimes(data.total);
        setTotalPaginas(data.paginas);
        if (data.pagina && data.pagina !== pagina) {
          setPagina(data.pagina);
        }
      } catch {
        // Ignorar errores transitorios
      }
    };

    void cargarPagina();
    return () => {
      cancelado = true;
    };
  }, [estado.listo, estado.cargados, debouncedBuscar, genero, orden, pagina]);

  const cambiarPagina = useCallback((nueva: number) => {
    setPagina(nueva);
    rankingRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const abrirFicha = useCallback(async (id: number) => {
    setCargandoFicha(true);
    try {
      const res = await fetch(`/api/animes/${id}`);
      const data = (await res.json()) as FichaAnimeResponse & {
        error?: string;
      };
      if (res.ok && !data.error) {
        setFicha(data);
      }
    } finally {
      setCargandoFicha(false);
    }
  }, []);

  const cerrarFicha = useCallback(() => {
    setFicha(null);
    setCargandoFicha(false);
  }, []);

  const addProducto = useCallback((p: Producto, talla?: string) => {
    setCarrito((prev) => {
      const existente = prev.find(
        (l) => l.id === p.id && (l.talla || "") === (talla || "")
      );
      if (existente) {
        return prev.map((l) =>
          l.id === p.id && (l.talla || "") === (talla || "")
            ? { ...l, cantidad: l.cantidad + 1 }
            : l
        );
      }
      return [
        ...prev,
        {
          id: p.id,
          nombre: p.nombre,
          precio: p.precio,
          imagen: p.imagen,
          cantidad: 1,
          ...(talla ? { talla } : {}),
        },
      ];
    });
  }, []);

  const removeProducto = useCallback((index: number) => {
    setCarrito((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearCarrito = useCallback(() => {
    setCarrito([]);
  }, []);

  const handleAskKitsu = useCallback((titulo: string) => {
    setChatAbierto(true);
    setPromptExterno({
      id: Date.now(),
      texto: `Háblame de ${titulo}: ¿por qué es tan bueno y qué más me recomiendas si me gusta?`,
    });
  }, []);

  const totalItems = carrito.reduce((sum, l) => sum + l.cantidad, 0);
  const paginasVisibles = calcularPaginasVisibles(pagina, totalPaginas);

  return (
    <div className="min-h-screen bg-[#0f0d17] text-[#ece9f5] flex flex-col">
      {/* Cabecera */}
      <header className="sticky top-0 z-20 bg-[#0f0d17]/92 backdrop-blur-md border-b border-[#2f2944]">
        <div className="max-w-[1200px] mx-auto px-5 flex items-center justify-between gap-x-4 gap-y-1 min-h-16 py-2 flex-wrap">
          <div className="contents sm:flex sm:items-center sm:gap-6">
            <button
              type="button"
              onClick={() => setVista("ranking")}
              className="font-extrabold text-[1.4rem] tracking-[-0.5px] bg-transparent border-none text-[#ece9f5]"
            >
              Anime<span className="text-[#ff5c7a]">Xal</span>Top
            </button>
            <nav className="order-last w-full sm:w-auto flex items-center gap-2" aria-label="Navegación principal">
              <button
                type="button"
                onClick={() => setVista("ranking")}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                  vista === "ranking"
                    ? "text-[#ff5c7a] bg-[#231f33]"
                    : "text-[#9a94b0] hover:text-[#ece9f5]"
                }`}
              >
                Ranking
              </button>
              <button
                type="button"
                onClick={() => setVista("tienda")}
                className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                  vista === "tienda"
                    ? "text-[#ff5c7a] bg-[#231f33]"
                    : "text-[#9a94b0] hover:text-[#ece9f5]"
                }`}
              >
                Tienda
              </button>
            </nav>
          </div>
          <button
            type="button"
            onClick={() => setCarritoAbierto(true)}
            className="bg-[#231f33] hover:border-[#ff5c7a] transition-colors border border-[#2f2944] text-[#ece9f5] py-2 px-3.5 rounded-full flex gap-2 items-center"
          >
            <span>🛒 Carrito</span>
            <b className="bg-[#ff5c7a] text-white rounded-full px-2 text-[0.8rem]">
              {totalItems}
            </b>
          </button>
        </div>
      </header>

      <main className="max-w-[1200px] w-full mx-auto px-5 flex-1">
        {vista === "tienda" ? (
          <TiendaView
            cargados={estado.cargados}
            cargandoCatalogo={estado.cargando}
            totalCatalogo={estado.total}
            onAddProducto={addProducto}
            onOpenAnime={(id) => void abrirFicha(id)}
          />
        ) : vista === "dashboard" ? (
          <DashboardView
            cargados={estado.cargados}
            cargandoCatalogo={estado.cargando}
            onOpenAnime={(id) => void abrirFicha(id)}
            onVolver={() => setVista("ranking")}
          />
        ) : (
          <>
            {/* Hero */}
            <section className="pt-14 pb-7">
          <h1 className="text-[clamp(2rem,4.5vw,3.2rem)] font-bold leading-[1.1] max-w-[780px] tracking-[-1px]">
            Estos son los{" "}
            <em className="not-italic text-[#ff5c7a]">mejores animes</em>. Elige
            uno y te recomendamos qué ver y qué llevarte.
          </h1>
          <p className="text-[#9a94b0] mt-3.5 max-w-[620px] text-[1.05rem]">
            Ranking basado en las notas de cientos de miles de fans. Abre
            cualquier anime para ver animes parecidos y su merchandising.
          </p>
          <button
            type="button"
            onClick={() => setVista("dashboard")}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#1a1726] border border-[#ff5c7a] text-[#ece9f5] font-semibold hover:bg-[#231f33] transition-colors"
          >
            <ChartColumn size={18} aria-hidden="true" className="text-[#ff5c7a]" />
            Ver dashboard de datos
          </button>

          {/* Podio top 3 */}
          {podio.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-[30px] mb-2.5">
              {podio.map((a, i) => {
                const titulo = a.titulo_ingles || a.titulo;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => void abrirFicha(a.id)}
                    className="group relative rounded-2xl overflow-hidden aspect-[16/10] bg-[#1a1726] text-left w-full border border-transparent hover:border-[#ff5c7a] transition-colors"
                  >
                    {a.imagen ? (
                      <img
                        loading="lazy"
                        src={a.imagen}
                        alt={titulo}
                        className="w-full h-full object-cover brightness-[0.55] group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : null}
                    <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/80 via-black/35 to-transparent">
                      <div className="text-[2.4rem] font-black text-[#ffb547] leading-none">
                        {i + 1}
                      </div>
                      <h3 className="text-[1.1rem] font-bold mt-1 text-[#ece9f5]">
                        {titulo}
                      </h3>
                      <small className="text-[#ddd]">
                        ★ {a.nota ?? "-"} · {a.generos.slice(0, 3).join(", ")}
                      </small>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}
        </section>

        {/* Filtros + aviso pequeño no bloqueante si sigue cargando */}
        <div
          ref={rankingRef}
          className="flex flex-wrap gap-2.5 mt-[34px] mb-[18px] items-center scroll-mt-20"
        >
          <div className="mr-auto flex items-center gap-3 flex-wrap">
            <h2 className="text-[1.4rem] font-bold">Ranking completo</h2>
            {estado.cargando ? (
              <span className="inline-flex items-center gap-2 text-xs text-[#9a94b0] bg-[#1a1726] border border-[#2f2944] px-3 py-1 rounded-full">
                <span className="w-2 h-2 rounded-full bg-[#ff5c7a] animate-pulse" />
                {estado.cargados > 0
                  ? `cargando más animes (${estado.cargados}/${estado.total})`
                  : `cargando animes (${estado.cargados}/${estado.total})`}
              </span>
            ) : null}
          </div>

          <input
            type="search"
            value={buscar}
            onChange={(e) => setBuscar(e.target.value)}
            placeholder="Buscar anime..."
            className="bg-[#1a1726] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] py-2.5 px-3.5 rounded-[10px] min-w-0 flex-1 sm:flex-initial sm:min-w-[240px]"
          />
          <select
            value={genero}
            onChange={(e) => {
              setGenero(e.target.value);
              setPagina(1);
            }}
            className="bg-[#1a1726] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] py-2.5 px-3.5 rounded-[10px]"
          >
            <option value="">Todos los géneros</option>
            {generos.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
          <select
            value={orden}
            onChange={(e) => {
              setOrden(e.target.value);
              setPagina(1);
            }}
            className="bg-[#1a1726] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] py-2.5 px-3.5 rounded-[10px]"
          >
            <option value="nota">Mejor nota</option>
            <option value="popularidad">Más populares</option>
            <option value="anio">Más recientes</option>
          </select>
        </div>

        {/* Rejilla de animes */}
        <div className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-[18px] pb-8">
          {animes.length > 0 ? (
            animes.map((a) => (
              <AnimeCard
                key={a.id}
                anime={a}
                onSelect={(id) => void abrirFicha(id)}
              />
            ))
          ) : estado.cargando && estado.cargados === 0 ? (
            <div className="col-span-full text-center text-[#9a94b0] py-10">
              Cargando primeros animes…
            </div>
          ) : (
            <div className="col-span-full text-center text-[#9a94b0] py-10">
              No hay animes con ese filtro.
            </div>
          )}
        </div>

        {/* Paginación */}
        {totalAnimes > 0 ? (
          <nav
            aria-label="Paginación del ranking"
            className="flex flex-wrap items-center justify-center gap-2 pb-20"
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
          </>
        )}
      </main>

      <footer className="border-t border-[#2f2944] text-[#9a94b0] text-[0.8rem] pt-5 pb-24">
        <div className="max-w-[1200px] mx-auto px-5">
          AnimeXalTop — Datos de {estado.fuente || "MyAnimeList (API Jikan) o AniList"}.
          Artículos de ejemplo.
        </div>
      </footer>

      {/* Ficha modal */}
      <AnimeModal
        ficha={ficha}
        cargando={cargandoFicha}
        onClose={cerrarFicha}
        onSelectAnime={(id) => void abrirFicha(id)}
        onAddProducto={addProducto}
        onAskKitsu={handleAskKitsu}
      />

      {/* Carrito */}
      <CartDrawer
        abierto={carritoAbierto}
        lineas={carrito}
        onClose={() => setCarritoAbierto(false)}
        onRemove={removeProducto}
        onCheckout={() => {
          setCarritoAbierto(false);
          setCheckoutAbierto(true);
        }}
      />

      {/* Checkout 2 pasos en modo demo */}
      <CheckoutModal
        abierto={checkoutAbierto}
        lineas={carrito}
        onClose={() => setCheckoutAbierto(false)}
        onClearCart={clearCarrito}
      />

      {/* Asistente Kitsu */}
      <KitsuChat
        animeAbierto={ficha?.anime ?? null}
        abierto={chatAbierto}
        onToggle={() => setChatAbierto((v) => !v)}
        onClose={() => setChatAbierto(false)}
        onSelectAnime={(id) => void abrirFicha(id)}
        promptExterno={promptExterno}
      />
    </div>
  );
}
