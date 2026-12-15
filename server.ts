import "dotenv/config";
import express, { type Request, type Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  CACHE_TTL_MS,
  descargarCatalogoJikan,
  resumenAnime,
  type CatalogoCache,
  type EstadoCarga,
} from "./server/jikan.ts";
import {
  analizar,
  filtrar,
  type DashboardResponse,
  type FilaDashboard,
} from "./src/analitica.ts";
import {
  analizarConGemini,
  animesMencionados,
  preguntarKitsu,
  type MensajeHistorial,
} from "./server/gemini.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const POR_PAGINA_UI = 20;
const app = express();
app.use(express.json({ limit: "1mb" }));

let cache: CatalogoCache | null = null;
let cargaEnCurso: Promise<void> | null = null;

const estadoCarga: EstadoCarga = {
  listo: false,
  cargando: false,
  cargados: 0,
  total: 200,
  error: null,
};

function iniciarDescargaCatalogo(force = false): Promise<void> {
  if (cargaEnCurso) return cargaEnCurso;
  if (!force && cache && Date.now() - cache.actualizadoEn < CACHE_TTL_MS) {
    return Promise.resolve();
  }

  estadoCarga.cargando = true;
  estadoCarga.error = null;
  if (!cache) {
    estadoCarga.cargados = 0;
    estadoCarga.listo = false;
  }

  cargaEnCurso = (async () => {
    try {
      const finalSnapshot = await descargarCatalogoJikan(
        (parcial, cargados, total) => {
          cache = parcial;
          estadoCarga.listo = parcial.animes.length > 0;
          estadoCarga.cargados = cargados;
          estadoCarga.total = total;
          estadoCarga.error = null;
        }
      );
      cache = finalSnapshot;
      estadoCarga.listo = finalSnapshot.animes.length > 0;
      estadoCarga.cargados = finalSnapshot.animes.length;
      estadoCarga.total = finalSnapshot.animes.length;
      estadoCarga.error = null;
      console.log(
        `AnimeXalTop catálogo completo: ${finalSnapshot.animes.length} animes y ${finalSnapshot.productos.length} productos en caché (24h).`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      estadoCarga.error = msg;
      console.error("Error al descargar catálogo:", msg);
      if (!cache) {
        setTimeout(() => {
          void iniciarDescargaCatalogo(true);
        }, 5000);
      }
    } finally {
      estadoCarga.cargando = false;
      cargaEnCurso = null;
    }
  })();

  return cargaEnCurso;
}

function asegurarCatalogoVigente(): CatalogoCache | null {
  if (!cache) {
    void iniciarDescargaCatalogo(true);
    return null;
  }
  if (
    !cargaEnCurso &&
    Date.now() - cache.actualizadoEn >= CACHE_TTL_MS
  ) {
    void iniciarDescargaCatalogo(true);
  }
  return cache;
}

// Estado de carga del catálogo
app.get("/api/estado", (_req: Request, res: Response) => {
  asegurarCatalogoVigente();
  res.json({
    ...estadoCarga,
    actualizadoEn: cache?.actualizadoEn ?? null,
    fuente: cache?.fuente ?? null,
  });
});

// Reintentar descarga del catálogo bajo demanda
app.post("/api/recargar", (_req: Request, res: Response) => {
  if (!estadoCarga.cargando) {
    void iniciarDescargaCatalogo(true);
  }
  res.json({
    ...estadoCarga,
    actualizadoEn: cache?.actualizadoEn ?? null,
    fuente: cache?.fuente ?? null,
  });
});

// Lista de animes paginada (20 por página) con búsqueda, filtro por género y orden
app.get("/api/animes", (req: Request, res: Response) => {
  const data = asegurarCatalogoVigente();
  if (!data) {
    return res.json({
      animes: [],
      total: 0,
      paginas: 1,
      pagina: 1,
    });
  }

  const q = String(req.query.q || "").toLowerCase().trim();
  const genero = String(req.query.genero || "").trim();
  const orden = String(req.query.orden || "nota").trim();

  let lista = data.animes.filter(
    (a) =>
      (!q ||
        [a.titulo, a.titulo_ingles, a.titulo_japones].some(
          (n) => n && n.toLowerCase().includes(q)
        )) &&
      (!genero || a.generos.includes(genero) || a.temas.includes(genero))
  );

  if (orden === "popularidad") {
    lista = [...lista].sort((a, b) => (a.popularidad || 1e9) - (b.popularidad || 1e9));
  } else if (orden === "anio") {
    lista = [...lista].sort((a, b) => (b.anio || 0) - (a.anio || 0));
  } else {
    lista = [...lista].sort((a, b) => (b.nota || 0) - (a.nota || 0));
  }

  const total = lista.length;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_UI));
  const paginaSolicitada = Number(req.query.pagina) || 1;
  const pagina = Math.min(Math.max(1, Math.floor(paginaSolicitada)), paginas);
  const inicio = (pagina - 1) * POR_PAGINA_UI;
  const paginaAnimes = lista.slice(inicio, inicio + POR_PAGINA_UI).map(resumenAnime);

  return res.json({
    animes: paginaAnimes,
    total,
    paginas,
    pagina,
  });
});

// Lista de géneros ordenados por frecuencia
app.get("/api/generos", (_req: Request, res: Response) => {
  const data = asegurarCatalogoVigente();
  if (!data) {
    return res.json([]);
  }

  const cuenta: Record<string, number> = {};
  for (const a of data.animes) {
    for (const g of a.generos) {
      cuenta[g] = (cuenta[g] || 0) + 1;
    }
  }
  const generos = Object.entries(cuenta)
    .sort((a, b) => b[1] - a[1])
    .map(([g]) => g);
  return res.json(generos);
});

// Ficha de un anime + recomendados + productos
app.get("/api/animes/:id", (req: Request, res: Response) => {
  const data = asegurarCatalogoVigente();
  if (!data) {
    return res.status(404).json({ error: "El catálogo aún se está iniciando." });
  }

  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ error: "ID de anime no válido" });
  }

  const anime = data.porId.get(id);
  if (!anime) {
    return res.status(404).json({ error: "Anime no encontrado" });
  }

  const recomendados = anime.recomendados
    .map((recId) => data.porId.get(recId))
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
    .map(resumenAnime);

  const productos = data.productos.filter((p) => p.anime_id === anime.id);
  const top3RecIds = anime.recomendados.slice(0, 3);
  // Dos artículos distintos de cada uno de los 3 primeros recomendados
  const productos_relacionados = top3RecIds.flatMap((recId, i) =>
    data.productos.filter((p) => p.anime_id === recId).slice(i * 2, i * 2 + 2)
  );

  return res.json({
    anime,
    recomendados,
    productos,
    productos_relacionados,
  });
});

// Catálogo de la tienda paginado (20 por página) con filtro por tipo
app.get("/api/productos", (req: Request, res: Response) => {
  const data = asegurarCatalogoVigente();
  if (!data) {
    return res.json({
      productos: [],
      total: 0,
      paginas: 1,
      pagina: 1,
    });
  }

  const tipo = String(req.query.tipo || "").trim();
  const filtrados = tipo
    ? data.productos.filter((p) => p.tipo.toLowerCase() === tipo.toLowerCase())
    : data.productos;

  const total = filtrados.length;
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA_UI));
  const paginaSolicitada = Number(req.query.pagina) || 1;
  const pagina = Math.min(Math.max(1, Math.floor(paginaSolicitada)), paginas);
  const inicio = (pagina - 1) * POR_PAGINA_UI;

  return res.json({
    productos: filtrados.slice(inicio, inicio + POR_PAGINA_UI),
    total,
    paginas,
    pagina,
  });
});

// Datos del dashboard: una fila por anime con lo necesario para el análisis
const filasDashboard = (data: CatalogoCache): FilaDashboard[] =>
  data.animes.map((a) => ({
    id: a.id,
    titulo: a.titulo_ingles || a.titulo,
    nota: a.nota,
    audiencia: a.votos,
    tipo: a.tipo,
    anio: a.anio,
    generos: a.generos,
    estudios: a.estudios,
  }));

app.get("/api/dashboard", (_req: Request, res: Response) => {
  const data = asegurarCatalogoVigente();
  const respuesta: DashboardResponse = {
    fuente: data?.fuente ?? "",
    definicionAudiencia:
      data?.fuente === "AniList"
        ? "usuarios que tienen el título en su lista"
        : "usuarios que han puntuado el título",
    actualizadoEn: data?.actualizadoEn ?? null,
    animes: data ? filasDashboard(data) : [],
  };
  return res.json(respuesta);
});

// Interpretación de los indicadores con Gemini (las cifras se calculan aquí)
app.post("/api/dashboard/analisis", async (req: Request, res: Response) => {
  const data = asegurarCatalogoVigente();
  if (!data) {
    return res.status(503).json({ error: "El catálogo aún se está cargando." });
  }
  try {
    const texto = (v: unknown) => (typeof v === "string" ? v.slice(0, 40) : "");
    const filtros = {
      genero: texto(req.body?.genero),
      formato: texto(req.body?.formato),
      decada: texto(req.body?.decada),
    };
    const peso = Math.min(100, Math.max(0, Number(req.body?.peso ?? 60) || 0));
    const filas = filtrar(filasDashboard(data), filtros);
    if (filas.length === 0) {
      return res.status(400).json({ error: "No hay títulos con esos filtros." });
    }
    const respuesta = await analizarConGemini(
      analizar(filas, peso),
      filtros,
      data.fuente
    );
    return res.json({ respuesta });
  } catch (err) {
    console.error(
      "Error en /api/dashboard/analisis:",
      err instanceof Error ? err.message : String(err)
    );
    return res
      .status(500)
      .json({ error: "Kitsu no ha podido analizar los datos. Inténtalo de nuevo." });
  }
});

// Chat con Gemini (Kitsu)
app.post("/api/chat", async (req: Request, res: Response) => {
  const data = asegurarCatalogoVigente();
  if (!data) {
    return res.status(503).json({
      error: "Kitsu está esperando a que llegue la primera página del catálogo.",
    });
  }

  try {
    const { historial, anime_id } = req.body as {
      historial?: MensajeHistorial[];
      anime_id?: number | string | null;
    };

    if (!Array.isArray(historial) || historial.length === 0) {
      return res.status(400).json({ error: "Falta el historial de mensajes" });
    }

    const animeActual =
      anime_id != null && !Number.isNaN(Number(anime_id))
        ? data.porId.get(Number(anime_id)) ?? null
        : null;

    const respuesta = await preguntarKitsu(
      historial,
      data.catalogoTexto,
      animeActual
    );
    const animes = animesMencionados(respuesta, data.animes);

    return res.json({ respuesta, animes });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("Error en /api/chat:", msg);
    return res.status(500).json({ error: msg });
  }
});

async function iniciarServidor() {
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (req: Request, res: Response, next) => {
      if (req.path.startsWith("/api/")) return next();
      const indexHtml = path.join(distDir, "index.html");
      if (fs.existsSync(indexHtml)) {
        return res.sendFile(indexHtml);
      }
      return res.status(404).send("Not found");
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AnimeXalTop escuchando en http://0.0.0.0:${PORT}`);
    void iniciarDescargaCatalogo(true);
  });
}

void iniciarServidor();
