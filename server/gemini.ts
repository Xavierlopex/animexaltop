import { GoogleGenAI, ThinkingLevel, type Content } from "@google/genai";
import type { Analisis, FiltrosDashboard } from "../src/analitica.ts";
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

function construirInstrucciones(catalogoTexto: string, animeActual: Anime | null): string {
  let sistema = `Eres "Kitsu", el asistente de AnimeXalTop, una tienda online de artículos de anime.
Respondes SIEMPRE en español, en tono cercano y breve (máximo 6-8 líneas salvo que pidan más).
Tu trabajo: recomendar animes del catálogo, explicar de qué tratan, comparar y sugerir artículos de la tienda.
Reglas:
- Recomienda solo animes que estén en el CATÁLOGO de abajo. Escribe su título exactamente como aparece.
- Si te preguntan por un anime que no está en el catálogo, dilo y sugiere uno parecido que sí esté.
- En la tienda de AnimeXalTop cada anime tiene exactamente estos 5 artículos: Sudadera / pulóver unisex (29,99 € – 39,99 €, disponible en tallas S, M, L y XL), Póster 50×70 (9,99 € – 14,99 €), Manga Tomo 1 (8,50 € – 9,95 €), Jarra / taza cerámica (11,99 € – 15,99 €) y Mochila (24,99 € – 34,99 €). Recomienda artículos concretos de esta lista cuando el usuario pida ideas de regalo, merch o qué llevarse.
- No inventes datos (notas, episodios, años): usa los del catálogo.

CATÁLOGO (id | título | nota | formato | géneros y temas | estudio):
${catalogoTexto}`;

  if (animeActual) {
    sistema += `\n\nEl usuario está viendo ahora mismo la ficha de "${animeActual.titulo_ingles || animeActual.titulo}" (${animeActual.titulo}). Sinopsis (en inglés): ${animeActual.sinopsis.slice(0, 1200)}`;
  }

  return sistema;
}

export function animesMencionados(texto: string, animes: Anime[]): AnimeResumen[] {
  const t = texto.toLowerCase();
  const encontrados: AnimeResumen[] = [];
  for (const a of animes) {
    const nombres = [a.titulo, a.titulo_ingles].filter((n): n is string => Boolean(n && n.length > 3));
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
  animeActual: Anime | null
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
  fuente: string
): Promise<string> {
  const datos = {
    fuente,
    filtros,
    titulos: a.total,
    nota_media: Number(a.notaMedia.toFixed(2)),
    audiencia_mediana: Math.round(a.audienciaMediana),
    cuota_audiencia_10_mas_seguidos_pct: Math.round(a.cuotaTop10),
    correlacion_nota_audiencia: a.correlacion?.toFixed(2) ?? null,
    generos: a.generos.slice(0, 10),
    decadas: a.decadas,
    formatos: a.formatos,
    estudios: a.estudios.slice(0, 6),
    top_oportunidad: a.oportunidades
      .slice(0, 8)
      .map((o) => ({ titulo: o.titulo, nota: o.nota, audiencia: o.audiencia, indice: o.indice })),
  };
  const response = await getGeminiClient().models.generateContent({
    model: MODEL_NAME,
    contents: JSON.stringify(datos),
    config: {
      systemInstruction: `Eres "Kitsu", analista de AnimeXalTop. Recibes indicadores ya calculados de un catálogo de anime.
Escribe en español, para el dueño de una tienda pequeña de merchandising, exactamente 3 párrafos cortos separados por una línea en blanco, sin markdown ni listas: 1) qué destaca en los datos, 2) qué compraría primero y por qué, 3) un límite de estos datos que debe tener en cuenta.
Usa solo las cifras recibidas. No inventes ventas, precios ni causas. La audiencia mide interés en una comunidad online, no ventas. Si hay menos de 10 títulos, avisa de que la muestra es pequeña.`,
      thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
    },
  });
  return (response.text || "").trim() || "No he podido generar el análisis.";
}
