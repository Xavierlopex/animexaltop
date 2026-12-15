import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  analizar,
  conclusiones,
  decadaDe,
  familiaFormato,
  filtrar,
  formatearDecimal,
  formatearMiles,
  MIN_TITULOS_GRUPO,
  PESO_AUDIENCIA,
  type DashboardResponse,
  type FiltrosDashboard,
  type Grupo,
  type Oportunidad,
} from "../analitica";

interface DashboardViewProps {
  cargados: number;
  cargandoCatalogo: boolean;
  onOpenAnime: (id: number) => void;
  onVolver: () => void;
}

const PESTANAS = [
  { id: "resumen", nombre: "Resumen" },
  { id: "generos", nombre: "Géneros" },
  { id: "nota", nombre: "Nota y audiencia" },
  { id: "epocas", nombre: "Épocas y estudios" },
  { id: "indice", nombre: "Qué comprar" },
] as const;
type Pestana = (typeof PESTANAS)[number]["id"];

const SIN_FILTROS: FiltrosDashboard = { genero: "", formato: "", decada: "" };

// Paleta comprobada para daltonismo sobre el fondo #1a1726
const COLOR_FORMATO: Record<string, string> = {
  "Serie TV": "#e8506e",
  Película: "#3987e5",
  Otros: "#c98500",
};
const FORMATOS = Object.keys(COLOR_FORMATO);

const CLASE_SELECT =
  "bg-[#1a1726] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] py-2.5 px-3.5 rounded-[10px]";

function Panel({
  titulo,
  ayuda,
  className = "",
  children,
}: {
  titulo: string;
  ayuda: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      className={`bg-[#1a1726] border border-[#2f2944] rounded-2xl p-5 min-w-0 ${className}`}
    >
      <h2 className="text-[1.1rem] font-bold">{titulo}</h2>
      <p className="text-[#9a94b0] text-sm mb-4">{ayuda}</p>
      {children}
    </section>
  );
}

function Kpi({
  valor,
  nombre,
  nota,
}: {
  valor: string;
  nombre: string;
  nota: string;
}) {
  return (
    <div className="bg-[#1a1726] border border-[#2f2944] rounded-2xl p-4 min-w-0">
      <div className="text-[#9a94b0] text-sm">{nombre}</div>
      <div className="text-[1.8rem] font-bold leading-tight mt-1 break-words">
        {valor}
      </div>
      <div className="text-[#9a94b0] text-xs mt-1">{nota}</div>
    </div>
  );
}

function Barras({
  grupos,
  medida,
  seleccionado,
  onSelect,
}: {
  grupos: Grupo[];
  medida: "n" | "audiencia";
  seleccionado?: string;
  onSelect?: (nombre: string) => void;
}) {
  const max = Math.max(1, ...grupos.map((g) => g[medida]));
  return (
    <ul className="flex flex-col gap-1">
      {grupos.map((g) => {
        const detalle = `${g.nombre}: ${g.n} títulos (${Math.round(g.pct)} %), audiencia mediana ${formatearMiles(g.audiencia)}`;
        const contenido = (
          <>
            <span className="truncate">{g.nombre}</span>
            <span className="h-4 flex items-center">
              <span
                className="h-full rounded-r bg-[#e8506e] block"
                style={{
                  width: `${Math.max(1, (g[medida] / max) * 100)}%`,
                  opacity: seleccionado && seleccionado !== g.nombre ? 0.35 : 1,
                }}
              />
            </span>
            <span className="text-right tabular-nums">
              {formatearMiles(g[medida])}
            </span>
          </>
        );
        const clase =
          "grid grid-cols-[minmax(0,9.8rem)_1fr_3.8rem] gap-3 items-center w-full text-sm text-left rounded-md px-1 py-1";
        return (
          <li key={g.nombre}>
            {onSelect ? (
              <button
                type="button"
                title={detalle}
                aria-label={detalle}
                aria-pressed={seleccionado === g.nombre}
                onClick={() => onSelect(g.nombre)}
                className={`${clase} hover:bg-[#231f33]`}
              >
                {contenido}
              </button>
            ) : (
              <div title={detalle} className={clase}>
                {contenido}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Dispersion({
  filas,
  onOpenAnime,
}: {
  filas: Oportunidad[];
  onOpenAnime: (id: number) => void;
}) {
  const [activo, setActivo] = useState<Oportunidad | null>(null);
  const datos = filas.filter((f) => f.nota != null && (f.audiencia ?? 0) > 0);
  if (datos.length === 0) return null;

  const W = 1000;
  const H = 380;
  const M = { i: 44, d: 40, a: 12, b: 46 };
  const lx = datos.map((f) => Math.log10(f.audiencia as number));
  const x0 = Math.floor(Math.min(...lx));
  const x1 = Math.max(x0 + 1, Math.ceil(Math.max(...lx) * 10) / 10);
  const notas = datos.map((f) => f.nota as number);
  const y0 = Math.floor((Math.min(...notas) - 0.05) * 10) / 10;
  const y1 = Math.ceil((Math.max(...notas) + 0.05) * 10) / 10;
  const px = (v: number) =>
    M.i + ((Math.log10(v) - x0) / (x1 - x0)) * (W - M.i - M.d);
  const py = (v: number) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.a - M.b);
  const ticksX = Array.from(
    { length: Math.floor(x1) - x0 + 1 },
    (_, i) => 10 ** (x0 + i),
  );
  const ticksY = Array.from({ length: 4 }, (_, i) => y0 + ((y1 - y0) * i) / 3);

  return (
    <div>
      <div className="flex flex-wrap gap-4 text-sm mb-2">
        {FORMATOS.map((f) => (
          <span key={f} className="inline-flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ background: COLOR_FORMATO[f] }}
            />
            {f}
          </span>
        ))}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full h-auto"
        role="group"
        aria-label="Dispersión de nota y audiencia. Los mismos datos están en el CSV de la sección Qué comprar."
        onMouseLeave={() => setActivo(null)}
      >
        {ticksY.map((t) => (
          <g key={t}>
            <line
              x1={M.i}
              x2={W - M.d}
              y1={py(t)}
              y2={py(t)}
              stroke="#2f2944"
            />
            <text
              x={M.i - 8}
              y={py(t) + 4}
              textAnchor="end"
              fontSize="12"
              fill="#9a94b0"
            >
              {formatearDecimal(t, 1)}
            </text>
          </g>
        ))}
        {ticksX.map((t) => (
          <text
            key={t}
            x={px(t)}
            y={H - M.b + 18}
            textAnchor="middle"
            fontSize="12"
            fill="#9a94b0"
          >
            {formatearMiles(t)}
          </text>
        ))}
        <text
          x={(W + M.i) / 2}
          y={H - 6}
          textAnchor="middle"
          fontSize="12"
          fill="#9a94b0"
        >
          Audiencia en usuarios (escala logarítmica)
        </text>
        {datos.map((f) => (
          <g
            key={f.id}
            className="cursor-pointer"
            onMouseEnter={() => setActivo(f)}
            onClick={() => onOpenAnime(f.id)}
          >
            <circle
              cx={px(f.audiencia as number)}
              cy={py(f.nota as number)}
              r={11}
              fill="transparent"
            />
            <circle
              cx={px(f.audiencia as number)}
              cy={py(f.nota as number)}
              r={activo?.id === f.id ? 7 : 4.5}
              fill={COLOR_FORMATO[familiaFormato(f.tipo)]}
              stroke="#1a1726"
              strokeWidth={1.5}
            />
          </g>
        ))}
      </svg>
      <p className="text-sm min-h-[2.6rem]" aria-live="polite">
        {activo ? (
          <>
            <b>{activo.titulo}</b>: nota{" "}
            {formatearDecimal(activo.nota as number)},{" "}
            {formatearMiles(activo.audiencia as number)} usuarios,{" "}
            {activo.anio ?? "sin año"}
          </>
        ) : (
          <span className="text-[#9a94b0]">
            Pasa el ratón por un punto para ver el título. Haz clic para abrir
            su ficha.
          </span>
        )}
      </p>
    </div>
  );
}

function descargarCsv(filas: Oportunidad[]) {
  const celda = (v: unknown) => {
    let s = String(v ?? "");
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  const lineas = [
    [
      "Título",
      "Índice",
      "Nota",
      "Audiencia",
      "Formato",
      "Año",
      "Géneros",
      "Estudios",
    ],
    ...filas.map((f) => [
      f.titulo,
      f.indice,
      f.nota == null ? "" : String(f.nota).replace(".", ","),
      f.audiencia,
      familiaFormato(f.tipo),
      f.anio,
      f.generos.join(", "),
      f.estudios.join(", "),
    ]),
  ];
  const csv = "﻿" + lineas.map((l) => l.map(celda).join(";")).join("\r\n");
  const url = URL.createObjectURL(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "animexaltop-dashboard.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DashboardView({
  cargados,
  cargandoCatalogo,
  onOpenAnime,
  onVolver,
}: DashboardViewProps) {
  const [datos, setDatos] = useState<DashboardResponse | null>(null);
  const [errorDatos, setErrorDatos] = useState(false);
  const [filtros, setFiltros] = useState<FiltrosDashboard>(SIN_FILTROS);
  const [pestana, setPestana] = useState<Pestana>("resumen");
  const [peso, setPeso] = useState(PESO_AUDIENCIA);
  const [informe, setInforme] = useState<{
    clave: string;
    texto: string;
    error: boolean;
  } | null>(null);
  const [analizando, setAnalizando] = useState(false);

  useEffect(() => {
    if (cargados === 0) return;
    let cancelado = false;
    fetch("/api/dashboard")
      .then((r) => {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json() as Promise<DashboardResponse>;
      })
      .then((d) => {
        if (cancelado) return;
        setDatos(d);
        setErrorDatos(false);
      })
      .catch(() => {
        if (!cancelado) setErrorDatos(true);
      });
    return () => {
      cancelado = true;
    };
  }, [cargados, cargandoCatalogo]);

  const todas = datos?.animes ?? [];
  const filas = useMemo(() => filtrar(todas, filtros), [todas, filtros]);
  const a = useMemo(() => analizar(filas, peso), [filas, peso]);
  const opciones = useMemo(
    () => ({
      generos: [...new Set(todas.flatMap((f) => f.generos))].sort((x, y) =>
        x.localeCompare(y),
      ),
      decadas: [...new Set(todas.map((f) => decadaDe(f.anio)))].sort(),
    }),
    [todas],
  );
  const demandaGeneros = useMemo(
    () =>
      a.generos
        .filter((g) => g.n >= MIN_TITULOS_GRUPO)
        .sort((x, y) => y.audiencia - x.audiencia)
        .slice(0, 10),
    [a],
  );

  const alternar = (campo: keyof FiltrosDashboard, valor: string) =>
    setFiltros((f) => ({ ...f, [campo]: f[campo] === valor ? "" : valor }));
  const hayFiltros = Boolean(
    filtros.genero || filtros.formato || filtros.decada,
  );
  const clave = JSON.stringify([filtros, peso]);

  const pedirInforme = async () => {
    setAnalizando(true);
    setInforme(null);
    try {
      const res = await fetch("/api/dashboard/analisis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...filtros, peso }),
      });
      const d = (await res.json()) as { respuesta?: string; error?: string };
      setInforme({
        clave,
        texto: d.respuesta || d.error || "No se ha podido analizar.",
        error: !res.ok,
      });
    } catch {
      setInforme({
        clave,
        texto: "No hay conexión con el servidor.",
        error: true,
      });
    } finally {
      setAnalizando(false);
    }
  };

  if (todas.length === 0) {
    return (
      <p className="text-center text-[#9a94b0] py-24">
        {errorDatos
          ? "No se han podido cargar los datos. Recarga la página para volver a intentarlo."
          : "Cargando los datos del dashboard…"}
      </p>
    );
  }

  return (
    <div className="pt-8 pb-20">
      <button
        type="button"
        onClick={onVolver}
        className="mb-4 text-sm font-semibold text-[#9a94b0] hover:text-[#ece9f5]"
      >
        ← Volver al ranking
      </button>
      <h1 className="text-[clamp(1.8rem,4vw,2.6rem)] font-bold tracking-[-0.5px]">
        ¿Por qué animes apostar?
      </h1>
      <p className="text-[#9a94b0] max-w-[680px] mb-6">
        Cruza la calidad (nota) con la demanda (audiencia) de los animes mejor
        valorados para decidir de qué títulos traer merchandising.
      </p>

      {/* Filtros */}
      <div className="flex flex-wrap gap-2.5 mb-5">
        <select
          aria-label="Género"
          value={filtros.genero}
          onChange={(e) => setFiltros({ ...filtros, genero: e.target.value })}
          className={CLASE_SELECT}
        >
          <option value="">Todos los géneros</option>
          {opciones.generos.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <select
          aria-label="Formato"
          value={filtros.formato}
          onChange={(e) => setFiltros({ ...filtros, formato: e.target.value })}
          className={CLASE_SELECT}
        >
          <option value="">Todos los formatos</option>
          {FORMATOS.map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        <select
          aria-label="Década"
          value={filtros.decada}
          onChange={(e) => setFiltros({ ...filtros, decada: e.target.value })}
          className={CLASE_SELECT}
        >
          <option value="">Todas las décadas</option>
          {opciones.decadas.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        {hayFiltros ? (
          <button
            type="button"
            onClick={() => setFiltros(SIN_FILTROS)}
            className="px-3.5 py-2.5 text-sm font-semibold text-[#ff5c7a] hover:underline"
          >
            Quitar filtros
          </button>
        ) : null}
      </div>

      {a.total === 0 ? (
        <p className="text-center text-[#9a94b0] py-16">
          Ningún anime cumple esos filtros a la vez.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <Kpi
              valor={String(a.total)}
              nombre="Títulos analizados"
              nota={`de ${todas.length} en el catálogo`}
            />
            <Kpi
              valor={formatearDecimal(a.notaMedia, 2)}
              nombre="Nota media"
              nota="sobre 10"
            />
            <Kpi
              valor={formatearMiles(a.audienciaMediana)}
              nombre="Audiencia mediana"
              nota={datos?.definicionAudiencia ?? ""}
            />
            <Kpi
              valor={`${Math.round(a.cuotaTop10)} %`}
              nombre="Concentración"
              nota="de la audiencia, en los 10 más seguidos"
            />
          </div>

          <div
            role="group"
            aria-label="Secciones del dashboard"
            className="flex flex-wrap gap-2 mb-4"
          >
            {PESTANAS.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={pestana === t.id}
                onClick={() => setPestana(t.id)}
                className={`px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                  pestana === t.id
                    ? "bg-[#ff5c7a] border-[#ff5c7a] text-[#0f0d17]"
                    : "bg-[#1a1726] border-[#2f2944] hover:border-[#ff5c7a]"
                }`}
              >
                {t.nombre}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {pestana === "resumen" ? (
              <Panel
                titulo="Conclusiones"
                ayuda="Se recalculan con cada filtro."
                className="lg:col-span-2"
              >
                <ul className="list-disc pl-5 flex flex-col gap-2 max-w-[85ch]">
                  {conclusiones(a).map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
                <button
                  type="button"
                  disabled={analizando}
                  onClick={() => void pedirInforme()}
                  className="mt-5 px-4 py-2.5 rounded-[10px] bg-[#ff5c7a] text-[#0f0d17] font-semibold disabled:opacity-60"
                >
                  {analizando
                    ? "Kitsu está analizando (unos 10 segundos)…"
                    : "Pedir a Kitsu que lo interprete"}
                </button>
                {informe && informe.clave === clave ? (
                  <div
                    role={informe.error ? "alert" : "status"}
                    className="mt-4 max-w-[85ch]"
                  >
                    <p className="whitespace-pre-line">{informe.texto}</p>
                    {informe.error ? null : (
                      <p className="text-[#9a94b0] text-xs mt-2">
                        Texto generado con Gemini a partir de los indicadores de
                        esta página.
                      </p>
                    )}
                  </div>
                ) : null}
              </Panel>
            ) : null}

            {pestana === "generos" ? (
              <>
                <Panel
                  titulo="Géneros más presentes"
                  ayuda="Número de títulos. Haz clic para filtrar."
                >
                  <Barras
                    grupos={a.generos.slice(0, 10)}
                    medida="n"
                    seleccionado={filtros.genero}
                    onSelect={(g) => alternar("genero", g)}
                  />
                </Panel>
                <Panel
                  titulo="Géneros con más audiencia"
                  ayuda={`Usuarios del título mediano, en géneros con ${MIN_TITULOS_GRUPO} títulos o más.`}
                >
                  {demandaGeneros.length > 0 ? (
                    <Barras
                      grupos={demandaGeneros}
                      medida="audiencia"
                      seleccionado={filtros.genero}
                      onSelect={(g) => alternar("genero", g)}
                    />
                  ) : (
                    <p className="text-[#9a94b0]">
                      No hay géneros con títulos suficientes.
                    </p>
                  )}
                </Panel>
              </>
            ) : null}

            {pestana === "nota" ? (
              <Panel
                titulo="Nota y audiencia"
                ayuda="Arriba a la derecha están los títulos muy valorados y muy seguidos."
                className="lg:col-span-2"
              >
                <Dispersion filas={a.oportunidades} onOpenAnime={onOpenAnime} />
              </Panel>
            ) : null}

            {pestana === "epocas" ? (
              <>
                <Panel
                  titulo="Títulos por década"
                  ayuda="Año de estreno. Haz clic para filtrar."
                >
                  <Barras
                    grupos={a.decadas}
                    medida="n"
                    seleccionado={filtros.decada}
                    onSelect={(d) => alternar("decada", d)}
                  />
                </Panel>
                <Panel
                  titulo="Estudios con más títulos"
                  ayuda="Los 8 primeros de la selección."
                >
                  <Barras grupos={a.estudios.slice(0, 8)} medida="n" />
                </Panel>
              </>
            ) : null}

            {pestana === "indice" ? (
              <Panel
                titulo="Índice de oportunidad"
                ayuda="De 0 a 100: combina la posición de cada título en audiencia y en nota. Ajusta qué pesa más."
                className="lg:col-span-2"
              >
                <div className="flex flex-wrap items-center gap-4 mb-4">
                  <label className="flex flex-wrap items-center gap-3 text-sm">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      step={10}
                      value={peso}
                      onChange={(e) => setPeso(Number(e.target.value))}
                      className="w-48 accent-[#ff5c7a]"
                    />
                    Audiencia {peso} % · Nota {100 - peso} %
                  </label>
                  <button
                    type="button"
                    onClick={() => descargarCsv(a.oportunidades)}
                    className="sm:ml-auto px-3.5 py-2 rounded-[10px] border border-[#2f2944] hover:border-[#ff5c7a] text-sm font-semibold"
                  >
                    Descargar CSV
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm min-w-[560px]">
                    <thead className="text-[#9a94b0]">
                      <tr className="border-b border-[#2f2944]">
                        <th className="text-left font-semibold py-2">Anime</th>
                        <th className="text-right font-semibold">Índice</th>
                        <th className="text-right font-semibold">Nota</th>
                        <th className="text-right font-semibold">Audiencia</th>
                        <th className="text-right font-semibold">Año</th>
                      </tr>
                    </thead>
                    <tbody className="tabular-nums">
                      {a.oportunidades.slice(0, 12).map((o) => (
                        <tr key={o.id} className="border-b border-[#2f2944]/60">
                          <td className="py-2 pr-3">
                            <button
                              type="button"
                              onClick={() => onOpenAnime(o.id)}
                              className="text-left hover:text-[#ff5c7a] hover:underline"
                            >
                              {o.titulo}
                            </button>
                          </td>
                          <td className="text-right font-bold">{o.indice}</td>
                          <td className="text-right">
                            {o.nota == null ? "-" : formatearDecimal(o.nota)}
                          </td>
                          <td className="text-right">
                            {formatearMiles(o.audiencia ?? 0)}
                          </td>
                          <td className="text-right">{o.anio ?? "-"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Panel>
            ) : null}
          </div>
        </>
      )}

      <p className="text-[#9a94b0] text-sm mt-5 max-w-[85ch]">
        Fuente: {datos?.fuente}
        {datos?.actualizadoEn
          ? `, actualizado el ${new Date(datos.actualizadoEn).toLocaleString("es-ES", { dateStyle: "short", timeStyle: "short" })}`
          : ""}
        . La audiencia son {datos?.definicionAudiencia}: mide interés, no
        ventas. Un título puede tener varios géneros.
      </p>
    </div>
  );
}
