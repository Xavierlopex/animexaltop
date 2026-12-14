import { formatearEuros, type LineaCarrito } from "../types";

interface CartDrawerProps {
  abierto: boolean;
  lineas: LineaCarrito[];
  onClose: () => void;
  onRemove: (index: number) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  abierto,
  lineas,
  onClose,
  onRemove,
  onCheckout,
}: CartDrawerProps) {
  const total = lineas.reduce((sum, l) => sum + l.precio * l.cantidad, 0);

  return (
    <aside
      className={`fixed top-0 right-0 h-full w-[min(380px,100%)] bg-[#1a1726] z-50 transition-transform duration-250 flex flex-col border-l border-[#2f2944] ${
        abierto ? "translate-x-0" : "translate-x-full"
      }`}
      aria-label="Tu carrito"
    >
      <header className="flex justify-between items-center px-[18px] py-4 border-b border-[#2f2944]">
        <strong className="text-[#ece9f5]">Tu carrito</strong>
        <button
          type="button"
          onClick={onClose}
          className="bg-[#231f33] border border-[#2f2944] text-[#ece9f5] px-3 py-1.5 rounded-[10px] font-semibold"
          aria-label="Cerrar carrito"
        >
          ✕
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-[18px] py-3">
        {lineas.length === 0 ? (
          <p className="text-[#9a94b0]">Tu carrito está vacío.</p>
        ) : (
          lineas.map((l, idx) => (
            <div
              key={`${l.id}-${l.talla || ""}`}
              className="grid grid-cols-[54px_1fr_auto] gap-2.5 items-center mb-3 text-[0.88rem]"
            >
              <div className="w-[54px] h-[54px] rounded-lg overflow-hidden bg-[#231f33]">
                {l.imagen ? (
                  <img
                    loading="lazy"
                    src={l.imagen}
                    alt={l.nombre}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div>
                <div className="text-[#ece9f5]">{l.nombre}</div>
                <small className="text-[#9a94b0]">
                  {l.talla ? `Talla ${l.talla} · ` : ""}
                  {l.cantidad} × {formatearEuros(l.precio)}
                </small>
              </div>
              <button
                type="button"
                onClick={() => onRemove(idx)}
                className="bg-transparent border-none text-[#9a94b0] hover:text-[#ece9f5] text-[1.1rem] px-1"
                aria-label={`Quitar ${l.nombre}`}
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>

      <footer className="px-[18px] py-4 border-t border-[#2f2944]">
        <div className="flex justify-between font-extrabold text-[1.1rem] mb-3">
          <span>Total</span>
          <span>{formatearEuros(total)}</span>
        </div>
        <button
          type="button"
          disabled={lineas.length === 0}
          onClick={onCheckout}
          className="w-full bg-[#ff5c7a] hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed transition-all text-white border-none py-[9px] px-4 rounded-[10px] font-semibold"
        >
          Finalizar compra
        </button>
      </footer>
    </aside>
  );
}
