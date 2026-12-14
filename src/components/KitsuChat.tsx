import { useEffect, useRef, useState, type FormEvent } from "react";
import type { AnimeDetalle, MensajeChat } from "../types";

interface KitsuChatProps {
  animeAbierto: AnimeDetalle | null;
  abierto: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelectAnime: (id: number) => void;
  promptExterno: { id: number; texto: string } | null;
}

const SUGERENCIAS_RAPIDAS = [
  "¿Cuál es el mejor anime de acción?",
  "Recomiéndame algo corto para un finde",
  "Quiero un anime de romance",
];

export function KitsuChat({
  animeAbierto,
  abierto,
  onToggle,
  onClose,
  onSelectAnime,
  promptExterno,
}: KitsuChatProps) {
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [entrada, setEntrada] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mostrarRapidas, setMostrarRapidas] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const lastExternalId = useRef<number | null>(null);
  const mensajesRef = useRef<MensajeChat[]>([]);
  mensajesRef.current = mensajes;

  useEffect(() => {
    if (abierto && mensajes.length === 0) {
      setMensajes([
        {
          id: "bienvenida",
          rol: "bot",
          texto:
            "¡Hola! Soy Kitsu 🦊. Te ayudo a encontrar tu próximo anime y el merch perfecto. ¿Qué te apetece ver?",
        },
      ]);
    }
    if (abierto) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [abierto, mensajes.length]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [mensajes, enviando]);

  const enviarMensaje = async (textoRaw: string) => {
    const texto = textoRaw.trim();
    if (!texto || enviando) return;

    const userMsg: MensajeChat = {
      id: `u-${Date.now()}`,
      rol: "user",
      texto,
    };

    const historialPrevio = mensajesRef.current
      .filter((m) => m.id !== "bienvenida" && !m.error)
      .map((m) => ({ rol: m.rol, texto: m.texto }));
    const historialEnviar = [...historialPrevio, { rol: "user" as const, texto }];

    setMensajes((prev) => [...prev, userMsg]);
    setMostrarRapidas(false);
    setEnviando(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          historial: historialEnviar,
          anime_id: animeAbierto?.id ?? null,
        }),
      });
      const data = (await res.json()) as {
        respuesta?: string;
        animes?: MensajeChat["animes"];
        error?: string;
      };
      if (!res.ok || data.error) {
        throw new Error(data.error || `Error ${res.status}`);
      }
      setMensajes((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          rol: "bot",
          texto: data.respuesta || "No he podido generar una respuesta.",
          animes: data.animes,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setMensajes((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          rol: "bot",
          texto: "Error: " + msg,
          error: true,
        },
      ]);
    } finally {
      setEnviando(false);
    }
  };

  useEffect(() => {
    if (
      promptExterno &&
      promptExterno.id !== lastExternalId.current &&
      abierto
    ) {
      lastExternalId.current = promptExterno.id;
      void enviarMensaje(promptExterno.texto);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promptExterno, abierto]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const val = entrada;
    setEntrada("");
    void enviarMensaje(val);
  };

  const subtitulo = animeAbierto
    ? `Viendo: ${animeAbierto.titulo_ingles || animeAbierto.titulo}`
    : "Asistente de AnimeXalTop · Gemini";

  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-label="Abrir chat"
        className="fixed right-5 bottom-5 z-60 w-[60px] h-[60px] rounded-full bg-[#ff5c7a] hover:brightness-110 transition-all border-none text-white text-[1.6rem] shadow-[0_8px_24px_rgba(255,92,122,0.4)] flex items-center justify-center"
      >
        💬
      </button>

      {abierto ? (
        <div className="fixed right-5 bottom-[92px] z-60 w-[min(380px,calc(100%-40px))] h-[min(540px,calc(100%-120px))] bg-[#1a1726] border border-[#2f2944] rounded-2xl flex flex-col overflow-hidden shadow-[0_20px_50px_rgba(0,0,0,0.5)]">
          <div className="px-4 py-3 bg-[#231f33] flex justify-between items-center">
            <div className="min-w-0 pr-2">
              <strong className="text-[#ece9f5]">Kitsu 🦊</strong>
              <small className="text-[#9a94b0] block text-[0.75rem] truncate">
                {subtitulo}
              </small>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar chat"
              className="bg-transparent border-none text-[#9a94b0] hover:text-[#ece9f5] text-[1.2rem]"
            >
              ✕
            </button>
          </div>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto p-3.5 flex flex-col gap-2.5"
          >
            {mensajes.map((m) => (
              <div key={m.id} className="flex flex-col gap-2">
                <div
                  className={`max-w-[85%] px-3 py-[9px] rounded-[14px] text-[0.9rem] whitespace-pre-wrap break-words ${
                    m.rol === "user"
                      ? "self-end bg-[#ff5c7a] text-white rounded-br-[4px]"
                      : m.error
                      ? "self-start bg-[#4a1f28] text-[#ece9f5] rounded-bl-[4px]"
                      : "self-start bg-[#231f33] text-[#ece9f5] rounded-bl-[4px]"
                  }`}
                >
                  {m.texto}
                </div>

                {m.animes && m.animes.length > 0 ? (
                  <div className="flex gap-2 flex-wrap self-start">
                    {m.animes.map((a) => {
                      const titulo = a.titulo_ingles || a.titulo;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => onSelectAnime(a.id)}
                          className="flex gap-2 items-center bg-[#0f0d17] hover:border-[#ff5c7a] transition-colors border border-[#2f2944] rounded-[10px] py-1 pl-1 pr-2.5 text-[0.8rem] text-[#ece9f5] text-left"
                        >
                          {a.imagen ? (
                            <img
                              loading="lazy"
                              src={a.imagen}
                              alt={titulo}
                              className="w-7 h-10 object-cover rounded-[5px]"
                            />
                          ) : null}
                          <span className="max-w-[160px] truncate">{titulo}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ))}

            {enviando ? (
              <div className="self-start max-w-[85%] px-3 py-[9px] rounded-[14px] rounded-bl-[4px] bg-[#231f33] text-[#9a94b0] text-[0.9rem]">
                Escribiendo…
              </div>
            ) : null}
          </div>

          {mostrarRapidas ? (
            <div className="flex gap-1.5 flex-wrap px-3.5 pb-2">
              {SUGERENCIAS_RAPIDAS.map((txt) => (
                <button
                  key={txt}
                  type="button"
                  onClick={() => void enviarMensaje(txt)}
                  className="bg-[#0f0d17] hover:border-[#ff5c7a] transition-colors border border-[#2f2944] text-[#9a94b0] hover:text-[#ece9f5] text-[0.76rem] py-1 px-2.5 rounded-full"
                >
                  {txt}
                </button>
              ))}
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="flex gap-2 p-2.5 border-t border-[#2f2944]"
          >
            <input
              ref={inputRef}
              value={entrada}
              onChange={(e) => setEntrada(e.target.value)}
              placeholder="Pregúntame sobre anime..."
              autoComplete="off"
              className="flex-1 bg-[#0f0d17] border border-[#2f2944] focus:border-[#ff5c7a] outline-none text-[#ece9f5] py-2.5 px-3 rounded-[10px] text-[0.9rem]"
            />
            <button
              type="submit"
              disabled={enviando}
              className="bg-[#ff5c7a] hover:brightness-110 disabled:opacity-60 border-none text-white rounded-[10px] px-3.5 font-semibold"
            >
              Enviar
            </button>
          </form>
        </div>
      ) : null}
    </>
  );
}
