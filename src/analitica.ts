// Lógica de análisis del dashboard. Son funciones puras: las usan el cliente
// (gráficos) y el servidor (contexto para Gemini), así ambos dan las mismas cifras.

export interface FilaDashboard {
  id: number;
  titulo: string;
  nota: number | null;
  audiencia: number | null;
  tipo: string | null;
  anio: number | null;
  generos: string[];
  estudios: string[];
}

export interface DashboardResponse {
  fuente: string;
  definicionAudiencia: string;
  actualizadoEn: number | null;
  animes: FilaDashboard[];
}

export interface FiltrosDashboard {
  genero: string;
  formato: string;
  decada: string;
}

export interface Grupo {
  nombre: string;
  n: number;
  pct: number;
  audiencia: number;
}

export interface Oportunidad extends FilaDashboard {
  indice: number;
}

export interface Analisis {
  total: number;
  notaMedia: number;
  audienciaMediana: number;
  cuotaTop10: number;
  correlacion: number | null;
  generos: Grupo[];
  decadas: Grupo[];
  formatos: Grupo[];
  estudios: Grupo[];
  oportunidades: Oportunidad[];
}

export const PESO_AUDIENCIA = 60;
export const MIN_TITULOS_GRUPO = 10;

export const familiaFormato = (tipo: string | null): string =>
  tipo === "TV" ? "Serie TV" : tipo === "Movie" ? "Película" : "Otros";

export const decadaDe = (anio: number | null): string =>
  anio ? `${Math.floor(anio / 10) * 10}s` : "Sin año";

export function mediana(valores: number[]): number {
  if (valores.length === 0) return 0;
  const v = [...valores].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const media = (v: number[]) =>
  v.length ? v.reduce((s, x) => s + x, 0) / v.length : 0;

// Posición media de cada valor (los empates comparten posición)
function rangos(valores: number[]): number[] {
  const orden = valores.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const r = new Array<number>(valores.length);
  for (let i = 0; i < orden.length; ) {
    let j = i;
    while (j + 1 < orden.length && orden[j + 1][0] === orden[i][0]) j++;
    for (let k = i; k <= j; k++) r[orden[k][1]] = (i + j) / 2;
    i = j + 1;
  }
  return r;
}

// Correlación de Spearman (por posiciones): la audiencia es muy asimétrica
function spearman(x: number[], y: number[]): number | null {
  if (x.length < 10) return null;
  const a = rangos(x);
  const b = rangos(y);
  const ma = media(a);
  const mb = media(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return da && db ? num / Math.sqrt(da * db) : null;
}

function agrupar(
  filas: FilaDashboard[],
  claves: (f: FilaDashboard) => string[]
): Grupo[] {
  const mapa = new Map<string, number[]>();
  for (const f of filas) {
    for (const c of new Set(claves(f))) {
      const lista = mapa.get(c) ?? [];
      lista.push(f.audiencia ?? 0);
      mapa.set(c, lista);
    }
  }
  return [...mapa].map(([nombre, aud]) => ({
    nombre,
    n: aud.length,
    pct: (aud.length / filas.length) * 100,
    audiencia: mediana(aud),
  }));
}

export function filtrar(
  filas: FilaDashboard[],
  f: FiltrosDashboard
): FilaDashboard[] {
  return filas.filter(
    (a) =>
      (!f.genero || a.generos.includes(f.genero)) &&
      (!f.formato || familiaFormato(a.tipo) === f.formato) &&
      (!f.decada || decadaDe(a.anio) === f.decada)
  );
}

// Índice de oportunidad (0-100): percentil de audiencia y percentil de nota
// dentro de la selección, combinados con el peso que elija el usuario.
export function calcularOportunidades(
  filas: FilaDashboard[],
  pesoAudiencia: number
): Oportunidad[] {
  const div = Math.max(1, filas.length - 1);
  const ra = rangos(filas.map((f) => f.audiencia ?? 0));
  const rn = rangos(filas.map((f) => f.nota ?? 0));
  const p = pesoAudiencia / 100;
  return filas
    .map((f, i) => ({
      ...f,
      indice: Math.round(((ra[i] * p + rn[i] * (1 - p)) / div) * 100),
      _o: ra[i] * p + rn[i] * (1 - p),
    }))
    .sort((a, b) => b._o - a._o)
    .map(({ _o, ...resto }) => resto);
}

export function analizar(
  filas: FilaDashboard[],
  pesoAudiencia = PESO_AUDIENCIA
): Analisis {
  const aud = filas.map((f) => f.audiencia ?? 0).sort((a, b) => b - a);
  const suma = aud.reduce((s, x) => s + x, 0);
  const top = aud.slice(0, 10).reduce((s, x) => s + x, 0);
  const conDatos = filas.filter((f) => f.nota != null && f.audiencia != null);
  const porN = (a: Grupo, b: Grupo) => b.n - a.n || b.audiencia - a.audiencia;

  return {
    total: filas.length,
    notaMedia: media(filas.flatMap((f) => (f.nota == null ? [] : [f.nota]))),
    audienciaMediana: mediana(aud),
    cuotaTop10: suma ? (top / suma) * 100 : 0,
    correlacion: spearman(
      conDatos.map((f) => f.nota as number),
      conDatos.map((f) => f.audiencia as number)
    ),
    generos: agrupar(filas, (f) => f.generos).sort(porN),
    decadas: agrupar(filas, (f) => [decadaDe(f.anio)]).sort((a, b) =>
      a.nombre.localeCompare(b.nombre)
    ),
    formatos: agrupar(filas, (f) => [familiaFormato(f.tipo)]).sort(porN),
    estudios: agrupar(filas, (f) => f.estudios).sort(porN),
    oportunidades: calcularOportunidades(filas, pesoAudiencia),
  };
}

export const formatearMiles = (n: number): string =>
  Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export const formatearDecimal = (n: number, d = 1): string =>
  n.toFixed(d).replace(".", ",");

// Conclusiones en texto, calculadas con los datos que se están viendo
export function conclusiones(a: Analisis): string[] {
  if (a.total < 10) {
    return [
      `Solo hay ${a.total} títulos con estos filtros: son pocos para sacar conclusiones fiables. Quita algún filtro.`,
    ];
  }
  const frases: string[] = [];
  const g = a.generos[0];
  const demanda = a.generos
    .filter((x) => x.n >= MIN_TITULOS_GRUPO)
    .sort((x, y) => y.audiencia - x.audiencia)[0];
  if (g && demanda) {
    frases.push(
      g.nombre === demanda.nombre
        ? `${g.nombre} es el género más presente (${Math.round(g.pct)} % de los títulos) y también el de mayor audiencia mediana.`
        : `${g.nombre} es el género más presente (${Math.round(g.pct)} %), pero el título típico de ${demanda.nombre} reúne más audiencia: ${formatearMiles(demanda.audiencia)} usuarios frente a ${formatearMiles(g.audiencia)}.`
    );
  }
  if (a.correlacion != null) {
    const c = Math.abs(a.correlacion);
    const r = formatearDecimal(a.correlacion, 2);
    frases.push(
      c < 0.3
        ? `Tener mejor nota apenas se relaciona con tener más audiencia (correlación ${r}): mirar solo el ranking no basta para decidir.`
        : a.correlacion > 0
          ? `Los títulos con mejor nota tienden a tener más audiencia (correlación ${r}).`
          : `Los títulos con mejor nota tienden a tener menos audiencia (correlación ${r}).`
    );
  }
  frases.push(
    `La demanda está concentrada: los 10 títulos más seguidos suman el ${Math.round(a.cuotaTop10)} % de la audiencia de la selección.`
  );
  const o = a.oportunidades.slice(0, 3).map((x) => x.titulo);
  frases.push(`Para empezar con poco stock, el índice propone: ${o.join(", ")}.`);
  return frases;
}
