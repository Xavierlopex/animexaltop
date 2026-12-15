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

export interface AnimesPaginadosResponse {
  animes: AnimeResumen[];
  total: number;
  paginas: number;
  pagina: number;
}

export interface AnimeDetalle extends AnimeResumen {
  titulo_japones: string | null;
  votos: number | null;
  popularidad: number | null;
  estado: string | null;
  temas: string[];
  demografia: string[];
  estudios: string[];
  sinopsis: string;
  trailer: string | null;
  url: string;
  recomendados: number[];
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

export interface ProductosPaginadosResponse {
  productos: Producto[];
  total: number;
  paginas: number;
  pagina: number;
}

export interface FichaAnimeResponse {
  anime: AnimeDetalle;
  recomendados: AnimeResumen[];
  productos: Producto[];
  productos_relacionados: Producto[];
}

export interface LineaCarrito {
  id: string;
  nombre: string;
  precio: number;
  imagen: string | null;
  cantidad: number;
  talla?: string;
}

export interface EstadoCarga {
  listo: boolean;
  cargando: boolean;
  cargados: number;
  total: number;
  error: string | null;
  fuente?: string | null;
}

export interface MensajeChat {
  id: string;
  rol: "user" | "bot";
  texto: string;
  error?: boolean;
  animes?: AnimeResumen[];
}

export const formatearEuros = (n: number): string =>
  n.toFixed(2).replace(".", ",") + " €";
