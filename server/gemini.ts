import { GoogleGenAI, ThinkingLevel, type Content } from "@google/genai";
import {
  formatearDecimal,
  formatearMiles,
  MIN_TITULOS_GRUPO,
  type Analisis,
  type FiltrosDashboard,
  type Grupo,
} from "../src/analitica.ts";
import { resumenAnime, type Anime, type AnimeResumen } from "./jikan.ts";

export interface MensajeHistorial {
  rol: "user" | "bot";
  texto: string;
}

const MODEL_NAME = "gemini-3.5-flash-lite";

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("Falta la clave GEMINI_API_KEY en el servidor.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
      timeout: 20000,
    },
  });
}

function construirInstrucciones(
  catalogoTexto: string,
  animeActual: Anime | null,
): string {
  let sistema = `Eres "Kitsu", el asistente de AnimeXalTop, una tienda online de artículos de anime.
Respondes SIEMPRE en español, en tono cercano y breve (máximo 6-8 líneas salvo que pidan más).
Tu trabajo: recomendar animes del catálogo, explicar de qué tratan, comparar y sugerir artículos de la tienda.
Reglas:
- Recomienda solo animes que estén en el CATÁLOGO de abajo. Escribe su título exactamente como aparece.
- Si te preguntan por un anime que no está en el catálogo, dilo y sugiere uno parecido que sí esté.
- En la tienda de AnimeXalTop cada anime tiene exactamente estos 6 artículos: Sudadera / pulóver unisex (29,99 € – 39,99 €, disponible en tallas S, M, L y XL), Figura coleccionable (24,99 € – 59,99 €), Póster 50×70 (9,99 € – 14,99 €), Manga Tomo 1 (8,50 € – 9,95 €), Jarra / taza cerámica (11,99 € – 15,99 €) y Mochila (24,99 € – 34,99 €). Recomienda artículos concretos de esta lista cuando el usuario pida ideas de regalo, merch o qué llevarse.
- No inventes datos (notas, episodios, años): usa los del catálogo.

CATÁLOGO (id | título | nota | formato | géneros y temas | estudio):
${catalogoTexto}`;

  if (animeActual) {
    sistema += `\n\nEl usuario está viendo ahora mismo la ficha de "${animeActual.titulo_ingles || animeActual.titulo}" (${animeActual.titulo}). Sinopsis (en inglés): ${animeActual.sinopsis.slice(0, 1200)}`;
  }

  return sistema;
}

export function animesMencionados(
  texto: string,
  animes: Anime[],
): AnimeResumen[] {
  const t = texto.toLowerCase();
  const encontrados: AnimeResumen[] = [];
  for (const a of animes) {
    const nombres = [a.titulo, a.titulo_ingles].filter((n): n is string =>
      Boolean(n && n.length > 3),
    );
    if (nombres.some((n) => t.includes(n.toLowerCase()))) {
      encontrados.push(resumenAnime(a));
    }
    if (encontrados.length >= 4) break;
  }
  return encontrados;
}

export async function preguntarKitsu(
  historial: MensajeHistorial[],
  catalogoTexto: string,
  animeActual: Anime | null,
): Promise<string> {
  const ai = getGeminiClient();
  const systemInstruction = construirInstrucciones(catalogoTexto, animeActual);

  const contents: Content[] = historial.slice(-12).map((m) => ({
    role: m.rol === "bot" ? "model" : "user",
    parts: [{ text: String(m.texto).slice(0, 2000) }],
  }));

  const response = await ai.models.generateContent({
    model: MODEL_NAME,
    contents,
    config: {
      systemInstruction,
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.MINIMAL,
      },
    },
  });

  return (response.text || "").trim() || "No he podido generar una respuesta.";
}

export async function analizarConGemini(
  a: Analisis,
  filtros: FiltrosDashboard,
  fuente: string,
): Promise<string> {
  // Las cifras viajan ya en formato español para que Gemini solo las cite
  const grupo = (x: Grupo) =>
    `${x.nombre}: ${x.n} títulos (${Math.round(x.pct)} %), audiencia mediana ${formatearMiles(x.audiencia)}`;
  const datos = {
    fuente,
    filtros,
    titulos: a.total,
    nota_media: formatearDecimal(a.notaMedia, 2),
    audiencia_mediana: formatearMiles(a.audienciaMediana),
    cuota_de_los_10_mas_seguidos: `${Math.round(a.cuotaTop10)} %`,
    correlacion_nota_audiencia:
      a.correlacion == null
        ? "sin datos suficientes"
        : formatearDecimal(a.correlacion, 2),
    generos: a.generos.filter((x) => x.n >= MIN_TITULOS_GRUPO).map(grupo),
    decadas: a.decadas.map(grupo),
    formatos: a.formatos.map(grupo),
    top_oportunidad: a.oportunidades
      .slice(0, 8)
      .map(
        (o) =>
          `${o.titulo}: índice ${o.indice}, nota ${o.nota == null ? "-" : formatearDecimal(o.nota)}, audiencia ${formatearMiles(o.audiencia ?? 0)}`,
      ),
  };
  const pedir = () =>
    getGeminiClient().models.generateContent({
      model: MODEL_NAME,
      contents: JSON.stringify(datos),
      config: {
        systemInstruction: `Eres "Kitsu", analista de AnimeXalTop. Recibes indicadores ya calculados de un catálogo de anime.
Escribe en español, sin saludar ni presentarte, para el dueño de una tienda pequeña de merchandising, exactamente 3 párrafos de 2 o 3 frases separados por una línea en blanco, sin markdown ni listas: 1) qué destaca en los datos, 2) qué compraría primero y por qué, 3) un límite de estos datos que debe tener en cuenta.
Usa solo las cifras recibidas y cópialas con su mismo formato. No inventes ventas, precios ni causas. La audiencia mide interés en una comunidad online, no ventas. Si hay menos de 10 títulos, avisa de que la muestra es pequeña.`,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
  // Un reintento: Gemini a veces tarda demasiado o responde vacío
  for (let intento = 1; ; intento++) {
    try {
      const texto = ((await pedir()).text || "").trim();
      if (texto) return texto;
      throw new Error("Gemini ha devuelto una respuesta vacía");
    } catch (err) {
      if (intento >= 2) throw err;
    }
  }
}
