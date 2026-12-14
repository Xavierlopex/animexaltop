import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, CreditCard, Lock, ShieldAlert, Truck } from "lucide-react";
import { formatearEuros, type LineaCarrito } from "../types";

interface CheckoutModalProps {
  abierto: boolean;
  lineas: LineaCarrito[];
  onClose: () => void;
  onClearCart: () => void;
}

interface DatosEnvio {
  nombre: string;
  email: string;
  direccion: string;
  ciudad: string;
  codigoPostal: string;
  pais: string;
}

interface ConfirmacionPedido {
  numeroPedido: string;
  items: LineaCarrito[];
  envio: DatosEnvio;
  subtotal: number;
  costeEnvio: number;
  total: number;
}

const TARJETAS_PRUEBA = new Set([
  "4242424242424242",
  "5555555555554444",
]);

function luhnValido(numero: string): boolean {
  if (!/^\d{16}$/.test(numero)) return false;
  let suma = 0;
  let alternar = false;
  for (let i = numero.length - 1; i >= 0; i--) {
    let n = Number(numero[i]);
    if (alternar) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    suma += n;
    alternar = !alternar;
  }
  return suma % 10 === 0;
}

function detectarMarcaTarjeta(digitos: string): "Visa" | "Mastercard" | null {
  if (!digitos) return null;
  if (digitos.startsWith("4")) return "Visa";
  if (/^5[1-5]/.test(digitos) || /^2(2[2-9]|[3-6]|7[01]|720)/.test(digitos)) {
    return "Mastercard";
  }
  if (digitos.startsWith("5")) return "Mastercard";
  return null;
}

function formatearNumeroTarjeta(valor: string): string {
  const soloDigitos = valor.replace(/\D/g, "").slice(0, 16);
  return soloDigitos.replace(/(.{4})/g, "$1 ").trim();
}

function formatearCaducidad(valor: string): string {
  const soloDigitos = valor.replace(/\D/g, "").slice(0, 4);
  if (soloDigitos.length <= 2) return soloDigitos;
  return `${soloDigitos.slice(0, 2)}/${soloDigitos.slice(2)}`;
}

function validarCaducidad(mmAa: string): string | null {
  const match = mmAa.match(/^(\d{2})\/(\d{2})$/);
  if (!match) return "Usa el formato MM/AA";
  const mes = Number(match[1]);
  const anio = 2000 + Number(match[2]);
  if (mes < 1 || mes > 12) return "Mes no válido (01-12)";

  const ahora = new Date();
  const mesActual = ahora.getMonth() + 1;
  const anioActual = ahora.getFullYear();

  if (anio < anioActual || (anio === anioActual && mes < mesActual)) {
    return "La tarjeta está caducada";
  }
  return null;
}

function generarNumeroPedido(): string {
  const num = Math.floor(100000 + Math.random() * 900000);
  return `AXT-${num}`;
}

export function CheckoutModal({
  abierto,
  lineas,
  onClose,
  onClearCart,
}: CheckoutModalProps) {
  const [paso, setPaso] = useState<"envio" | "pago" | "procesando" | "confirmacion">("envio");

  // Paso 1: Datos de envío
  const [envio, setEnvio] = useState<DatosEnvio>({
    nombre: "",
    email: "",
    direccion: "",
    ciudad: "",
    codigoPostal: "",
    pais: "España",
  });
  const [erroresEnvio, setErroresEnvio] = useState<Partial<Record<keyof DatosEnvio, string>>>({});

  // Paso 2: Datos de tarjeta (efímeros, nunca enviados ni guardados)
  const [titular, setTitular] = useState("");
  const [numeroTarjeta, setNumeroTarjeta] = useState("");
  const [caducidad, setCaducidad] = useState("");
  const [cvc, setCvc] = useState("");
  const [erroresPago, setErroresPago] = useState<{
    titular?: string;
    numero?: string;
    caducidad?: string;
    cvc?: string;
  }>({});

  const [confirmacion, setConfirmacion] = useState<ConfirmacionPedido | null>(null);

  // Reiniciar estado efímero de pago al abrir/cerrar
  useEffect(() => {
    if (!abierto) {
      setPaso("envio");
      setErroresEnvio({});
      setTitular("");
      setNumeroTarjeta("");
      setCaducidad("");
      setCvc("");
      setErroresPago({});
      setConfirmacion(null);
    }
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && paso !== "procesando") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [abierto, paso, onClose]);

  if (!abierto) return null;

  const subtotal = lineas.reduce((sum, l) => sum + l.precio * l.cantidad, 0);
  const costeEnvio = subtotal >= 50 ? 0 : 4.99;
  const total = subtotal + costeEnvio;
  const digitosTarjeta = numeroTarjeta.replace(/\D/g, "");
  const marcaTarjeta = detectarMarcaTarjeta(digitosTarjeta);

  const validarEnvio = (e: FormEvent) => {
    e.preventDefault();
    const errs: Partial<Record<keyof DatosEnvio, string>> = {};
    if (!envio.nombre.trim()) errs.nombre = "Introduce tu nombre";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(envio.email.trim())) {
      errs.email = "Introduce un email válido";
    }
    if (!envio.direccion.trim()) errs.direccion = "Introduce la dirección";
    if (!envio.ciudad.trim()) errs.ciudad = "Introduce la ciudad";
    if (!envio.codigoPostal.trim()) errs.codigoPostal = "Introduce el código postal";
    if (!envio.pais.trim()) errs.pais = "Introduce el país";

    setErroresEnvio(errs);
    if (Object.keys(errs).length === 0) {
      if (!titular.trim()) {
        setTitular(envio.nombre.trim());
      }
      setPaso("pago");
    }
  };

  const rellenarTarjetaPrueba = () => {
    setTitular((prev) => prev.trim() || envio.nombre.trim() || "Usuario Demo");
    setNumeroTarjeta("4242 4242 4242 4242");
    setCaducidad("12/29");
    setCvc("123");
    setErroresPago({});
  };

  const handlePagar = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof erroresPago = {};

    if (!titular.trim()) {
      errs.titular = "Introduce el titular de la tarjeta";
    }

    if (digitosTarjeta.length !== 16) {
      errs.numero = "Introduce los 16 dígitos de la tarjeta";
    } else if (!luhnValido(digitosTarjeta)) {
      errs.numero = "Número de tarjeta no válido";
    } else if (!TARJETAS_PRUEBA.has(digitosTarjeta)) {
      errs.numero = "En modo demo solo se aceptan tarjetas de prueba";
    }

    const errCad = validarCaducidad(caducidad.trim());
    if (errCad) errs.caducidad = errCad;

    if (!/^\d{3}$/.test(cvc.trim())) {
      errs.cvc = "El CVC debe tener 3 dígitos";
    }

    setErroresPago(errs);
    if (Object.keys(errs).length > 0) return;

    // Capturar snapshot del pedido sin datos sensibles de tarjeta
    const snapshot: ConfirmacionPedido = {
      numeroPedido: generarNumeroPedido(),
      items: lineas.map((l) => ({ ...l })),
      envio: { ...envio },
      subtotal,
      costeEnvio,
      total,
    };

    // Limpiar datos de tarjeta inmediatamente de memoria
    setTitular("");
    setNumeroTarjeta("");
    setCaducidad("");
    setCvc("");
    setPaso("procesando");

    setTimeout(() => {
      setConfirmacion(snapshot);
      onClearCart();
      setPaso("confirmacion");
    }, 2000);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && paso !== "procesando") onClose();
      }}
      className="fixed inset-0 bg-black/75 z-60 overflow-y-auto px-4 py-8 flex items-start justify-center"
      role="dialog"
      aria-modal="true"
      aria-label="Proceso de compra"
    >
      <div className="w-full max-w-[640px] bg-[#1a1726] border border-[#2f2944] rounded-[18px] overflow-hidden relative shadow-2xl my-auto">
        {paso !== "procesando" ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar checkout"
            className="absolute top-3.5 right-3.5 bg-[#231f33] hover:bg-[#2f2944] text-[#ece9f5] border border-[#2f2944] w-9 h-9 rounded-full flex items-center justify-center z-10"
          >
            ✕
          </button>
        ) : null}

        {/* Cabecera pasos */}
        {(paso === "envio" || paso === "pago") && (
          <div className="px-6 pt-5 pb-4 border-b border-[#2f2944]">
            <h2 className="text-xl font-bold text-[#ece9f5] pr-10">
              Finalizar compra
            </h2>
            <div className="flex items-center gap-3 mt-3 text-xs font-semibold">
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border ${
                  paso === "envio"
                    ? "bg-[#ff5c7a] border-[#ff5c7a] text-white"
                    : "bg-[#231f33] border-[#2f2944] text-[#5ed39a]"
                }`}
              >
                <Truck className="w-3.5 h-3.5" />
                1. Datos de envío
              </span>
              <span className="text-[#9a94b0]">→</span>
              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border ${
                  paso === "pago"
                    ? "bg-[#ff5c7a] border-[#ff5c7a] text-white"
                    : "bg-[#231f33] border-[#2f2944] text-[#9a94b0]"
                }`}
              >
                <CreditCard className="w-3.5 h-3.5" />
                2. Pago (modo demo)
              </span>
            </div>
          </div>
        )}

        {/* PASO 1: ENVÍO */}
        {paso === "envio" && (
          <form onSubmit={validarEnvio} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                  Nombre completo
                </label>
                <input
                  type="text"
                  value={envio.nombre}
                  onChange={(e) => setEnvio({ ...envio, nombre: e.target.value })}
                  placeholder="Laura García"
                  className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm"
                />
                {erroresEnvio.nombre ? (
                  <p className="text-xs text-[#ff5c7a] mt-1">{erroresEnvio.nombre}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={envio.email}
                  onChange={(e) => setEnvio({ ...envio, email: e.target.value })}
                  placeholder="laura@ejemplo.com"
                  className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm"
                />
                {erroresEnvio.email ? (
                  <p className="text-xs text-[#ff5c7a] mt-1">{erroresEnvio.email}</p>
                ) : null}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                Dirección
              </label>
              <input
                type="text"
                value={envio.direccion}
                onChange={(e) => setEnvio({ ...envio, direccion: e.target.value })}
                placeholder="Calle Mayor 15, 3º B"
                className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm"
              />
              {erroresEnvio.direccion ? (
                <p className="text-xs text-[#ff5c7a] mt-1">{erroresEnvio.direccion}</p>
              ) : null}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                  Ciudad
                </label>
                <input
                  type="text"
                  value={envio.ciudad}
                  onChange={(e) => setEnvio({ ...envio, ciudad: e.target.value })}
                  placeholder="Madrid"
                  className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm"
                />
                {erroresEnvio.ciudad ? (
                  <p className="text-xs text-[#ff5c7a] mt-1">{erroresEnvio.ciudad}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                  Código postal
                </label>
                <input
                  type="text"
                  value={envio.codigoPostal}
                  onChange={(e) =>
                    setEnvio({ ...envio, codigoPostal: e.target.value })
                  }
                  placeholder="28001"
                  className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm"
                />
                {erroresEnvio.codigoPostal ? (
                  <p className="text-xs text-[#ff5c7a] mt-1">
                    {erroresEnvio.codigoPostal}
                  </p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                  País
                </label>
                <input
                  type="text"
                  value={envio.pais}
                  onChange={(e) => setEnvio({ ...envio, pais: e.target.value })}
                  placeholder="España"
                  className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm"
                />
                {erroresEnvio.pais ? (
                  <p className="text-xs text-[#ff5c7a] mt-1">{erroresEnvio.pais}</p>
                ) : null}
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[10px] bg-[#231f33] border border-[#2f2944] text-sm font-semibold text-[#ece9f5]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-[10px] bg-[#ff5c7a] hover:brightness-110 text-sm font-semibold text-white transition-all"
              >
                Continuar al pago
              </button>
            </div>
          </form>
        )}

        {/* PASO 2: PAGO DEMO */}
        {paso === "pago" && (
          <form onSubmit={handlePagar} className="p-6 space-y-5">
            {/* Aviso bien visible */}
            <div className="bg-[#ffb547]/12 border border-[#ffb547]/50 rounded-xl p-3.5 text-sm text-[#ece9f5]">
              <div className="flex items-start gap-2.5">
                <ShieldAlert className="w-5 h-5 text-[#ffb547] shrink-0 mt-0.5" />
                <div className="space-y-2 flex-1">
                  <p className="leading-snug">
                    <strong className="text-[#ffb547]">Modo demostración:</strong>{" "}
                    no introduzcas una tarjeta real. Usa la tarjeta de prueba{" "}
                    <code className="bg-[#0f0d17] px-1.5 py-0.5 rounded text-[#ffb547] font-mono">
                      4242 4242 4242 4242
                    </code>
                    , cualquier fecha futura y cualquier CVC.
                  </p>
                  <button
                    type="button"
                    onClick={rellenarTarjetaPrueba}
                    className="bg-[#231f33] hover:border-[#ffb547] border border-[#ffb547]/50 text-[#ffb547] text-xs font-bold px-3 py-1.5 rounded-lg transition-colors"
                  >
                    Rellenar tarjeta de prueba
                  </button>
                </div>
              </div>
            </div>

            {/* Formulario tarjeta */}
            <div className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                  Titular de la tarjeta
                </label>
                <input
                  type="text"
                  autoComplete="off"
                  value={titular}
                  onChange={(e) => setTitular(e.target.value)}
                  placeholder="Nombre del titular"
                  className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm"
                />
                {erroresPago.titular ? (
                  <p className="text-xs text-[#ff5c7a] mt-1">{erroresPago.titular}</p>
                ) : null}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                  Número de tarjeta
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={numeroTarjeta}
                    onChange={(e) =>
                      setNumeroTarjeta(formatearNumeroTarjeta(e.target.value))
                    }
                    placeholder="4242 4242 4242 4242"
                    className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] pl-3 pr-24 py-2.5 rounded-[10px] text-sm font-mono tracking-wider"
                  />
                  {marcaTarjeta ? (
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[0.72rem] font-bold px-2 py-0.5 rounded bg-[#231f33] border border-[#2f2944] text-[#ffb547]">
                      {marcaTarjeta}
                    </span>
                  ) : null}
                </div>
                {erroresPago.numero ? (
                  <p className="text-xs text-[#ff5c7a] mt-1">{erroresPago.numero}</p>
                ) : null}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                    Caducidad (MM/AA)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={caducidad}
                    onChange={(e) =>
                      setCaducidad(formatearCaducidad(e.target.value))
                    }
                    placeholder="12/29"
                    maxLength={5}
                    className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm font-mono"
                  />
                  {erroresPago.caducidad ? (
                    <p className="text-xs text-[#ff5c7a] mt-1">
                      {erroresPago.caducidad}
                    </p>
                  ) : null}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#9a94b0] mb-1">
                    CVC (3 dígitos)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    value={cvc}
                    onChange={(e) =>
                      setCvc(e.target.value.replace(/\D/g, "").slice(0, 3))
                    }
                    placeholder="123"
                    maxLength={3}
                    className="w-full bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] px-3 py-2.5 rounded-[10px] text-sm font-mono"
                  />
                  {erroresPago.cvc ? (
                    <p className="text-xs text-[#ff5c7a] mt-1">{erroresPago.cvc}</p>
                  ) : null}
                </div>
              </div>
            </div>

            {/* Resumen del pedido */}
            <div className="bg-[#14111f] border border-[#2f2944] rounded-xl p-4 space-y-2 text-sm">
              <div className="font-bold text-[#ece9f5] mb-2">
                Resumen del pedido
              </div>
              <div className="max-h-28 overflow-y-auto space-y-1 pr-1 text-xs text-[#cfcae0]">
                {lineas.map((l) => (
                  <div
                    key={`${l.id}-${l.talla || ""}`}
                    className="flex justify-between gap-2"
                  >
                    <span className="truncate">
                      {l.cantidad}× {l.nombre}
                      {l.talla ? ` (${l.talla})` : ""}
                    </span>
                    <span className="shrink-0 font-semibold">
                      {formatearEuros(l.precio * l.cantidad)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="border-t border-[#2f2944] pt-2 mt-2 space-y-1 text-xs">
                <div className="flex justify-between text-[#9a94b0]">
                  <span>Subtotal</span>
                  <span>{formatearEuros(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#9a94b0]">
                  <span>Envío (gratis desde 50 €)</span>
                  <span className={costeEnvio === 0 ? "text-[#5ed39a] font-semibold" : ""}>
                    {costeEnvio === 0 ? "Gratis" : formatearEuros(costeEnvio)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-[#ece9f5] pt-1">
                  <span>Total</span>
                  <span>{formatearEuros(total)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 pt-1">
              <button
                type="button"
                onClick={() => setPaso("envio")}
                className="px-4 py-2.5 rounded-[10px] bg-[#231f33] border border-[#2f2944] text-sm font-semibold text-[#ece9f5]"
              >
                Volver
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#ff5c7a] hover:brightness-110 text-sm font-bold text-white transition-all"
              >
                <Lock className="w-4 h-4" />
                Pagar {formatearEuros(total)}
              </button>
            </div>
          </form>
        )}

        {/* PROCESANDO (2s) */}
        {paso === "procesando" && (
          <div className="p-12 flex flex-col items-center justify-center text-center space-y-4">
            <div className="w-12 h-12 rounded-full border-4 border-[#ff5c7a] border-t-transparent animate-spin" />
            <div className="text-lg font-bold text-[#ece9f5]">
              Procesando pago...
            </div>
            <p className="text-sm text-[#9a94b0]">
              Verificando tarjeta de prueba en modo demostración
            </p>
          </div>
        )}

        {/* CONFIRMACIÓN */}
        {paso === "confirmacion" && confirmacion && (
          <div className="p-6 space-y-5">
            <div className="flex flex-col items-center text-center pt-2">
              <CheckCircle2 className="w-12 h-12 text-[#5ed39a] mb-2" />
              <h2 className="text-xl font-bold text-[#ece9f5]">
                ¡Pedido confirmado!{" "}
                <span className="text-sm font-normal text-[#9a94b0]">
                  (simulación)
                </span>
              </h2>
              <p className="text-sm text-[#9a94b0] mt-1">
                Número de pedido:{" "}
                <strong className="text-[#ffb547] font-mono">
                  {confirmacion.numeroPedido}
                </strong>
              </p>
            </div>

            <div className="bg-[#14111f] border border-[#2f2944] rounded-xl p-4 space-y-3 text-sm">
              <div>
                <div className="text-xs uppercase tracking-wider text-[#9a94b0] font-bold mb-1">
                  Envío a
                </div>
                <div className="text-[#ece9f5]">
                  {confirmacion.envio.nombre} · {confirmacion.envio.email}
                </div>
                <div className="text-xs text-[#9a94b0]">
                  {confirmacion.envio.direccion}, {confirmacion.envio.codigoPostal}{" "}
                  {confirmacion.envio.ciudad}, {confirmacion.envio.pais}
                </div>
              </div>

              <div className="border-t border-[#2f2944] pt-2 space-y-1 text-xs text-[#cfcae0]">
                {confirmacion.items.map((l) => (
                  <div
                    key={`${l.id}-${l.talla || ""}`}
                    className="flex justify-between gap-2"
                  >
                    <span className="truncate">
                      {l.cantidad}× {l.nombre}
                      {l.talla ? ` (Talla ${l.talla})` : ""}
                    </span>
                    <span className="shrink-0">
                      {formatearEuros(l.precio * l.cantidad)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-[#2f2944] pt-2 space-y-1 text-xs">
                <div className="flex justify-between text-[#9a94b0]">
                  <span>Subtotal</span>
                  <span>{formatearEuros(confirmacion.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#9a94b0]">
                  <span>Envío</span>
                  <span>
                    {confirmacion.costeEnvio === 0
                      ? "Gratis"
                      : formatearEuros(confirmacion.costeEnvio)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-[#ece9f5] pt-1">
                  <span>Total pagado (simulación)</span>
                  <span className="text-[#5ed39a]">
                    {formatearEuros(confirmacion.total)}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 rounded-[10px] bg-[#ff5c7a] hover:brightness-110 text-white font-semibold text-sm transition-all"
            >
              Seguir explorando
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
