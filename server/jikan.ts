export interface Anime {
  id: number;
  titulo: string;
  titulo_ingles: string | null;
  titulo_japones: string | null;
  imagen: string | null;
  nota: number | null;
  votos: number | null;
  ranking: number | null;
  popularidad: number | null;
  tipo: string | null;
  episodios: number | null;
  anio: number | null;
  estado: string | null;
  generos: string[];
  temas: string[];
  demografia: string[];
  estudios: string[];
  sinopsis: string;
  trailer: string | null;
  url: string;
  recomendados: number[];
}

export interface AnimeResumen {
  id: number;
  titulo: string;
  titulo_ingles: string | null;
  imagen: string | null;
  nota: number | null;
  ranking: number | null;
  tipo: string | null;
  episodios: number | null;
  anio: number | null;
  generos: string[];
}

export interface Producto {
  id: string;
  anime_id: number;
  tipo: string;
  nombre: string;
  precio: number;
  stock: number;
  imagen: string | null;
  tallas?: string[];
}

export type FuenteDatos = "MyAnimeList (API Jikan)" | "AniList";

export interface CatalogoCache {
  animes: Anime[];
  productos: Producto[];
  porId: Map<number, Anime>;
  catalogoTexto: string;
  fuente: FuenteDatos;
  actualizadoEn: number;
}

export interface EstadoCarga {
  listo: boolean;
  cargando: boolean;
  cargados: number;
  total: number;
  error: string | null;
}

const TOTAL_ANIMES = 200;
const POR_PAGINA = 25;
const API_JIKAN = "https://api.jikan.moe/v4";
const API_ANILIST = "https://graphql.anilist.co";
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const ES: Record<string, string> = {
  Action: "Acción",
  Adventure: "Aventura",
  Comedy: "Comedia",
  Drama: "Drama",
  Fantasy: "Fantasía",
  Horror: "Terror",
  Mystery: "Misterio",
  Romance: "Romance",
  "Sci-Fi": "Ciencia ficción",
  "Slice of Life": "Recuentos de la vida",
  Sports: "Deportes",
  Supernatural: "Sobrenatural",
  Suspense: "Suspense",
  Thriller: "Suspense",
  "Award Winning": "Premiado",
  Ecchi: "Ecchi",
  Gourmet: "Gastronomía",
  "Avant Garde": "Vanguardista",
  "Boys Love": "Boys Love",
  "Girls Love": "Girls Love",
  Military: "Militar",
  Historical: "Histórico",
  Psychological: "Psicológico",
  School: "Escolar",
  "Martial Arts": "Artes marciales",
  Mecha: "Mecha",
  Music: "Música",
  Gore: "Gore",
  "Time Travel": "Viajes en el tiempo",
  "Time Skip": "Salto temporal",
  Isekai: "Isekai",
  Samurai: "Samuráis",
  Space: "Espacio",
  "Super Power": "Superpoderes",
  Vampire: "Vampiros",
  "Team Sports": "Deportes de equipo",
  "Adult Cast": "Reparto adulto",
  Detective: "Detectives",
  "Love Polygon": "Triángulo amoroso",
  Mythology: "Mitología",
  Parody: "Parodia",
  Survival: "Supervivencia",
  "Video Game": "Videojuegos",
  Workplace: "Trabajo",
  "Strategy Game": "Juegos de estrategia",
  "Organized Crime": "Crimen organizado",
  Shounen: "Shōnen",
  Seinen: "Seinen",
  Shoujo: "Shōjo",
  Josei: "Josei",
  Kids: "Infantil",
  Magic: "Magia",
  Demons: "Demonios",
  Philosophy: "Filosofía",
  Tragedy: "Tragedia",
  Revenge: "Venganza",
  Cyberpunk: "Cyberpunk",
};

const ESTADO: Record<string, string> = {
  "Finished Airing": "Finalizado",
  "Currently Airing": "En emisión",
  "Not yet aired": "Próximamente",
  FINISHED: "Finalizado",
  RELEASING: "En emisión",
  NOT_YET_RELEASED: "Próximamente",
};

const FORMATO_ANILIST: Record<string, string> = {
  TV: "TV",
  TV_SHORT: "TV",
  MOVIE: "Movie",
  SPECIAL: "Special",
  OVA: "OVA",
  ONA: "ONA",
  MUSIC: "Music",
};

const DEMOGRAFIAS = new Set(["Shounen", "Seinen", "Shoujo", "Josei", "Kids"]);

const PLANTILLAS: Array<{
  tipo: string;
  nombre: (t: string) => string;
  precio: readonly [number, number];
  tallas?: string[];
}> = [
  {
    tipo: "Sudadera",
    nombre: (t: string) => `Sudadera / Pulóver ${t} unisex`,
    precio: [29.99, 39.99] as const,
    tallas: ["S", "M", "L", "XL"],
  },
  {
    tipo: "Figura",
    nombre: (t: string) => `Figura coleccionable ${t}`,
    precio: [24.99, 59.99] as const,
  },
  {
    tipo: "Póster",
    nombre: (t: string) => `Póster ${t} 50×70`,
    precio: [9.99, 14.99] as const,
  },
  {
    tipo: "Manga",
    nombre: (t: string) => `Manga ${t} — Tomo 1`,
    precio: [8.5, 9.95] as const,
  },
  {
    tipo: "Jarra",
    nombre: (t: string) => `Jarra / Taza cerámica ${t}`,
    precio: [11.99, 15.99] as const,
  },
  {
    tipo: "Mochila",
    nombre: (t: string) => `Mochila ${t}`,
    precio: [24.99, 34.99] as const,
  },
];

const tr = (n: string): string => ES[n] || n;
const esperar = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const resumenAnime = (a: Anime): AnimeResumen => ({
  id: a.id,
  titulo: a.titulo,
  titulo_ingles: a.titulo_ingles,
  imagen: a.imagen,
  nota: a.nota,
  ranking: a.ranking,
  tipo: a.tipo,
  episodios: a.episodios,
  anio: a.anio,
  generos: a.generos,
});

interface JikanNamedItem {
  name: string;
}

interface JikanAnimeRaw {
  mal_id: number;
  title: string;
  title_english?: string | null;
  title_japanese?: string | null;
  images?: {
    webp?: { large_image_url?: string };
    jpg?: { large_image_url?: string };
  };
  score?: number | null;
  scored_by?: number | null;
  rank?: number | null;
  popularity?: number | null;
  type?: string | null;
  episodes?: number | null;
  year?: number | null;
  aired?: { prop?: { from?: { year?: number | null } } };
  status?: string;
  genres?: JikanNamedItem[];
  themes?: JikanNamedItem[];
  demographics?: JikanNamedItem[];
  studios?: JikanNamedItem[];
  synopsis?: string | null;
  trailer?: { youtube_id?: string | null };
  url?: string;
}

interface JikanTopResponse {
  data?: JikanAnimeRaw[];
}

interface AniListMediaRaw {
  id: number;
  idMal?: number | null;
  title?: {
    romaji?: string | null;
    english?: string | null;
    native?: string | null;
  };
  coverImage?: {
    extraLarge?: string | null;
    large?: string | null;
  };
  averageScore?: number | null;
  popularity?: number | null;
  format?: string | null;
  episodes?: number | null;
  seasonYear?: number | null;
  startDate?: { year?: number | null };
  status?: string | null;
  genres?: string[];
  tags?: Array<{ name: string; rank?: number | null; isMediaSpoiler?: boolean }>;
  studios?: { nodes?: Array<{ name: string }> };
  description?: string | null;
  trailer?: { id?: string | null; site?: string | null } | null;
  siteUrl?: string | null;
}

interface AniListPageResponse {
  data?: {
    Page?: {
      media?: AniListMediaRaw[];
    };
  };
}

async function pedirJikan(
  url: string,
  intentos = 5,
  timeoutMs = 7000
): Promise<JikanTopResponse> {
  for (let i = 1; i <= intentos; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": "AnimeXalTop-App/1.0" },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status === 429) {
        await esperar(3000);
        continue;
      }
      if (!res.ok) throw new Error("HTTP " + res.status);
      return (await res.json()) as JikanTopResponse;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (i < intentos) {
        await esperar(1000 * i);
      } else {
        throw new Error(msg);
      }
    }
  }
  throw new Error("No se pudo descargar " + url);
}

function limpiarAnime(a: JikanAnimeRaw): Anime {
  return {
    id: a.mal_id,
    titulo: a.title,
    titulo_ingles: a.title_english || null,
    titulo_japones: a.title_japanese || null,
    imagen: a.images?.webp?.large_image_url || a.images?.jpg?.large_image_url || null,
    nota: a.score ?? null,
    votos: a.scored_by ?? null,
    ranking: a.rank ?? null,
    popularidad: a.popularity ?? null,
    tipo: a.type ?? null,
    episodios: a.episodes ?? null,
    anio: a.year || (a.aired?.prop?.from?.year ?? null),
    estado: (a.status && ESTADO[a.status]) || a.status || null,
    generos: (a.genres || []).map((g) => tr(g.name)),
    temas: (a.themes || []).map((g) => tr(g.name)),
    demografia: (a.demographics || []).map((g) => tr(g.name)),
    estudios: (a.studios || []).map((s) => s.name),
    sinopsis: (a.synopsis || "").replace(/\[Written by MAL Rewrite\]/g, "").trim(),
    trailer: a.trailer?.youtube_id || null,
    url: a.url || "",
    recomendados: [],
  };
}

function limpiarSinopsisHtml(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function similitud(a: Anime, b: Anime): number {
  const buildSet = (x: Anime) =>
    new Set([
      ...x.generos.map((g) => "g:" + g),
      ...x.temas.map((t) => "t:" + t),
      ...x.demografia.map((d) => "d:" + d),
    ]);
  const A = buildSet(a);
  const B = buildSet(b);
  let comun = 0;
  for (const x of A) if (B.has(x)) comun++;
  const union = new Set([...A, ...B]).size || 1;
  let puntos = comun / union;
  if (a.estudios.some((s) => b.estudios.includes(s))) puntos += 0.15;
  puntos += ((b.nota || 0) - 7) * 0.03;
  return puntos;
}

function nombreBase(t: string): string {
  return t
    .toLowerCase()
    .replace(/[:：].*$/, "")
    .replace(/\b(season|part|movie|the final|final|second|third|2nd|3rd|\d+th)\b.*$/, "")
    .replace(/[\s\d'°.!?]+$/, "")
    .trim();
}

function calcularRecomendaciones(animes: Anime[]): void {
  for (const a of animes) {
    const base = nombreBase(a.titulo);
    a.recomendados = animes
      .filter((b) => b.id !== a.id && nombreBase(b.titulo) !== base)
      .map((b) => ({ id: b.id, base: nombreBase(b.titulo), p: similitud(a, b) }))
      .sort((x, y) => y.p - x.p)
      .filter((x, i, arr) => arr.findIndex((y) => y.base === x.base) === i)
      .slice(0, 6)
      .map((x) => x.id);
  }
}

function generarProductos(animes: Anime[]): Producto[] {
  const productos: Producto[] = [];
  for (const a of animes) {
    const t = a.titulo_ingles || a.titulo;
    for (let i = 0; i < PLANTILLAS.length; i++) {
      const p = PLANTILLAS[i];
      const [min, max] = p.precio;
      const factor = ((a.id + i * 3) % 10) / 10;
      const precio = Math.round((min + factor * (max - min)) * 100) / 100;
      productos.push({
        // Id estable: no cambia si se añaden tipos o se reordena el ranking
        id: `${a.id}-${p.tipo.toLowerCase()}`,
        anime_id: a.id,
        tipo: p.tipo,
        nombre: p.nombre(t),
        precio,
        stock: 5 + (a.id % 40),
        imagen: a.imagen,
        ...(p.tallas ? { tallas: p.tallas } : {}),
      });
    }
  }
  return productos;
}

function construirSnapshot(
  lista: Anime[],
  fuente: FuenteDatos = "MyAnimeList (API Jikan)"
): CatalogoCache {
  const animes = lista.slice(0, TOTAL_ANIMES).map((a) => ({ ...a }));
  calcularRecomendaciones(animes);
  const productos = generarProductos(animes);
  const porId = new Map<number, Anime>(animes.map((a) => [a.id, a]));
  const catalogoTexto = animes
    .map(
      (a) =>
        `#${a.id} | ${a.titulo}${a.titulo_ingles && a.titulo_ingles !== a.titulo ? " / " + a.titulo_ingles : ""} | nota ${a.nota ?? "-"} | ${a.tipo ?? "?"}, ${a.episodios ?? "?"} eps, ${a.anio ?? "?"} | ${[...a.generos, ...a.temas].join(", ")} | ${a.estudios.join(", ")}`
    )
    .join("\n");

  return {
    animes,
    productos,
    porId,
    catalogoTexto,
    fuente,
    actualizadoEn: Date.now(),
  };
}

async function descargarDesdeAniList(
  onSnapshot: (snapshot: CatalogoCache, cargados: number, total: number) => void
): Promise<CatalogoCache> {
  const query = `
    query ($page: Int, $perPage: Int) {
      Page(page: $page, perPage: $perPage) {
        media(type: ANIME, sort: SCORE_DESC, isAdult: false) {
          id
          idMal
          title { romaji english native }
          coverImage { extraLarge large }
          averageScore
          popularity
          format
          episodes
          seasonYear
          startDate { year }
          status
          genres
          tags { name rank isMediaSpoiler }
          studios(isMain: true) { nodes { name } }
          description(asHtml: false)
          trailer { id site }
          siteUrl
        }
      }
    }
  `;

  const vistos = new Set<number>();
  const rawList: Array<{ anime: Anime; popRaw: number }> = [];
  const porPaginaAL = 25;
  const paginasAL = Math.ceil(TOTAL_ANIMES / porPaginaAL);
  let ultimoSnapshot: CatalogoCache | null = null;

  for (let page = 1; page <= paginasAL; page++) {
    const res = await fetch(API_ANILIST, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ query, variables: { page, perPage: porPaginaAL } }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) throw new Error("AniList HTTP " + res.status);
    const json = (await res.json()) as AniListPageResponse;
    const media = json.data?.Page?.media || [];

    for (const m of media) {
      const id = m.idMal || m.id;
      if (vistos.has(id)) continue;
      vistos.add(id);

      const nonSpoilerTags = (m.tags || [])
        .filter((t) => !t.isMediaSpoiler)
        .slice(0, 8)
        .map((t) => t.name);

      const demografia = nonSpoilerTags
        .filter((t) => DEMOGRAFIAS.has(t))
        .map((d) => tr(d));
      const temas = nonSpoilerTags
        .filter((t) => !DEMOGRAFIAS.has(t))
        .slice(0, 4)
        .map((t) => tr(t));

      const anime: Anime = {
        id,
        titulo: m.title?.romaji || m.title?.english || `Anime #${id}`,
        titulo_ingles: m.title?.english || null,
        titulo_japones: m.title?.native || null,
        imagen: m.coverImage?.extraLarge || m.coverImage?.large || null,
        nota: m.averageScore != null ? Number((m.averageScore / 10).toFixed(2)) : null,
        votos: m.popularity ?? null,
        ranking: rawList.length + 1,
        popularidad: null,
        tipo: (m.format && FORMATO_ANILIST[m.format]) || m.format || null,
        episodios: m.episodes ?? null,
        anio: m.seasonYear || m.startDate?.year || null,
        estado: (m.status && ESTADO[m.status]) || m.status || null,
        generos: (m.genres || []).map((g) => tr(g)),
        temas,
        demografia,
        estudios: (m.studios?.nodes || []).map((s) => s.name),
        sinopsis: limpiarSinopsisHtml(m.description),
        trailer: m.trailer?.site === "youtube" ? m.trailer.id || null : null,
        url: m.siteUrl || "",
        recomendados: [],
      };

      rawList.push({ anime, popRaw: m.popularity || 0 });
    }

    const ordenadosPop = [...rawList].sort((a, b) => b.popRaw - a.popRaw);
    ordenadosPop.forEach((item, idx) => {
      item.anime.popularidad = idx + 1;
    });

    ultimoSnapshot = construirSnapshot(
      rawList.map((x) => x.anime),
      "AniList"
    );
    onSnapshot(
      ultimoSnapshot,
      Math.min(ultimoSnapshot.animes.length, TOTAL_ANIMES),
      TOTAL_ANIMES
    );
  }

  return ultimoSnapshot ?? construirSnapshot([], "AniList");
}

export async function descargarCatalogoJikan(
  onSnapshot: (snapshot: CatalogoCache, cargados: number, total: number) => void
): Promise<CatalogoCache> {
  const paginas = Math.ceil(TOTAL_ANIMES / POR_PAGINA);
  const vistos = new Set<number>();
  const animes: Anime[] = [];
  let ultimoSnapshot: CatalogoCache | null = null;

  try {
    for (let p = 1; p <= paginas; p++) {
      const intentos = p === 1 ? 1 : 5;
      const timeoutMs = p === 1 ? 3500 : 9000;
      const json = await pedirJikan(
        `${API_JIKAN}/top/anime?page=${p}&limit=${POR_PAGINA}&sfw=true`,
        intentos,
        timeoutMs
      );
      for (const raw of json.data || []) {
        if (vistos.has(raw.mal_id)) continue;
        vistos.add(raw.mal_id);
        animes.push(limpiarAnime(raw));
      }

      ultimoSnapshot = construirSnapshot(animes);
      onSnapshot(
        ultimoSnapshot,
        Math.min(ultimoSnapshot.animes.length, TOTAL_ANIMES),
        TOTAL_ANIMES
      );

      if (p < paginas) {
        await esperar(1100);
      }
    }
    return ultimoSnapshot ?? construirSnapshot(animes);
  } catch {
    if (animes.length === 0) {
      return await descargarDesdeAniList(onSnapshot);
    }
    return ultimoSnapshot ?? construirSnapshot(animes);
  }
}
