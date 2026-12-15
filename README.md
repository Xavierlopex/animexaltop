# AnimeXalTop

**AnimeXalTop** es una aplicación web full-stack en español que reúne el ranking de los mejores animes con datos de MyAnimeList vía API Jikan (y AniList como respaldo), un **dashboard interactivo** que cruza calidad y demanda para decidir de qué títulos traer merchandising, un motor de recomendaciones personalizadas (*«Si te gusta X, te recomendamos»*), una tienda de merchandising temático (sudaderas, figuras, pósters, manga, jarras y mochilas), un proceso de checkout en modo demostración y a **Kitsu**, un asistente conversacional impulsado por Gemini.

🌐 **Web publicada:** [https://animexaltop.ai.studio](https://animexaltop.ai.studio)

---

## Funcionalidades

| Funcionalidad | Descripción |
| :--- | :--- |
| **Podio Top 3 y Ranking completo** | Muestra los 3 animes mejor valorados en el podio y un ranking paginado de 20 en 20 con carga progresiva en segundo plano y caché de 24 horas en memoria. |
| **Dashboard de oportunidades** | Se abre con el botón de la portada. Cuadro de mando interactivo por pestañas ([/#dashboard](https://animexaltop.ai.studio/#dashboard)): indicadores, géneros, décadas, estudios, dispersión nota-audiencia, índice de oportunidad con pesos ajustables, conclusiones automáticas, interpretación con Gemini y descarga en CSV. |
| **Buscador, filtros y ordenación** | Búsqueda en tiempo real por título, filtro por géneros traducidos al español y ordenación por mejor nota, popularidad o año de estreno. |
| **Recomendaciones *«Si te gusta X»*** | Calcula los 6 animes más afines por similitud de géneros, temas, demografía y estudio de animación, evitando repetir temporadas de la misma saga. |
| **Ficha modal y merchandising** | Al seleccionar un anime se muestra su ficha completa, tráiler, recomendaciones y la sección *«Llévate algo de [anime]»* con sus 6 artículos (Sudadera con tallas S/M/L/XL, Figura, Póster, Manga Tomo 1, Jarra y Mochila). |
| **Tienda AnimeXalTop** | Sección dedicada con todos los artículos del catálogo, chips para filtrar por tipo (*Sudaderas, Figuras, Pósters, Manga, Jarras, Mochilas*) y paginación de 20 en 20. |
| **Carrito y Checkout Demo** | Carrito persistido en `localStorage` (incluyendo talla en sudaderas) y flujo de compra en 2 pasos (envío + tarjeta de prueba con validación Luhn, caducidad y CVC). |
| **Asistente Kitsu (Gemini)** | Chatbot flotante conectado a Gemini en el servidor con el catálogo completo como contexto y conocimiento de la ficha abierta, mostrando tarjetas clicables de los animes mencionados. |

---

## Tecnologías

| Tecnología | Uso en el proyecto |
| :--- | :--- |
| **React** | Interfaz de usuario modular basada en componentes funcionales y hooks. |
| **TypeScript** | Tipado estático en frontend y backend. |
| **Vite** | Entorno de desarrollo rápido y empaquetado de producción del cliente. |
| **Express** | Servidor HTTP que expone la API REST, gestiona la caché y sirve la SPA. |
| **Gemini API** | Motor de IA (`@google/genai`) ejecutado en el servidor para el asistente Kitsu. |
| **Jikan** | API pública con datos de MyAnimeList para obtener el Top 200 de animes . |
| **AniList** | API pública de respaldo: se usa automáticamente si Jikan no responde. La app indica siempre qué fuente está usando. |

---

## Cómo ejecutarlo en local

1. **Clonar el repositorio e instalar dependencias:**

   ```bash
   npm install
   ```

2. **Configurar las variables de entorno:**

   Crea un archivo `.env` en la raíz del proyecto a partir de `.env.example` y añade tu clave de Gemini:

   ```env
   GEMINI_API_KEY=tu_clave_de_gemini_aqui
   ```

3. **Iniciar el servidor de desarrollo:**

   ```bash
   npm run dev
   ```

   La aplicación quedará disponible en `http://localhost:3000`.

---

## Endpoints de la API

| Método y ruta | Parámetros / Cuerpo | Descripción |
| :--- | :--- | :--- |
| `GET /api/animes` | `?pagina=N&q=...&genero=...&orden=nota\|popularidad\|anio` | Devuelve el listado paginado (20 por página) con `{ animes, total, paginas, pagina }` aplicando búsqueda, género y orden sobre todo el catálogo. |
| `GET /api/generos` | — | Devuelve la lista de géneros ordenados por frecuencia en el catálogo. |
| `GET /api/animes/:id` | `:id` (ID de anime) | Devuelve la ficha detallada del anime, sus 6 recomendaciones, sus 6 productos y productos relacionados. |
| `GET /api/productos` | `?tipo=...&pagina=N` | Devuelve los artículos de la tienda paginados (20 por página) y filtrables por tipo (`Sudadera`, `Figura`, `Póster`, `Manga`, `Jarra`, `Mochila`). |
| `GET /api/dashboard` | — | Devuelve los datos del análisis (nota, audiencia, formato, año, géneros y estudios), la fuente y la fecha de actualización. |
| `POST /api/dashboard/analisis` | `{ genero, formato, decada, peso }` | Calcula los indicadores de esa selección y devuelve la interpretación de Gemini. |
| `POST /api/chat` | `{ historial, anime_id }` | Envía la conversación al asistente Kitsu en el servidor (Gemini) y devuelve `{ respuesta, animes }`. |

---

## Estructura de carpetas

```text
├── .env.example             # Plantilla de variables de entorno (GEMINI_API_KEY)
├── .gitignore               # Ignora node_modules, dist y archivos .env*
├── index.html               # Documento HTML principal y metadatos
├── package.json             # Dependencias y scripts (dev, build, start, lint)
├── server.ts                # Servidor Express + Vite y rutas /api/*
├── server/
│   ├── gemini.ts            # Integración server-side con Gemini para Kitsu
│   └── jikan.ts             # Descarga progresiva, caché 24h, recomendaciones y productos
├── src/
│   ├── App.tsx              # Componente principal, cabecera, podio, ranking y estado global
│   ├── index.css            # Estilos base y configuración de Tailwind CSS
│   ├── main.tsx             # Punto de entrada de React
│   ├── analitica.ts         # Cálculo de indicadores, índice y conclusiones del dashboard
│   ├── types.ts             # Tipos TypeScript compartidos en el cliente
│   └── components/
│       ├── AnimeCard.tsx    # Tarjeta de anime en el ranking y recomendaciones
│       ├── AnimeModal.tsx   # Ficha modal con info, productos y recomendados
│       ├── CartDrawer.tsx   # Panel lateral del carrito de compra
│       ├── CheckoutModal.tsx# Checkout de 2 pasos en modo demostración
│       ├── DashboardView.tsx# Cuadro de mando interactivo
│       ├── KitsuChat.tsx    # Widget flotante del asistente Kitsu
│       ├── ProductCard.tsx  # Tarjeta de producto con selector de talla en sudaderas
│       └── TiendaView.tsx   # Vista completa de la tienda con filtros y paginación
├── tsconfig.json            # Configuración de TypeScript
└── vite.config.ts           # Configuración de Vite
```

---

## Avisos importantes

> **Modo demostración (Pago simulado):** El proceso de compra es únicamente una simulación educativa. Solo acepta las tarjetas de prueba `4242 4242 4242 4242` y `5555 5555 5555 4444`. **Los datos de tarjeta no se envían al servidor ni se guardan en ningún sitio** (tampoco en `localStorage` ni en la consola del navegador).

> **Propiedad de los datos y artículos:** Los artículos de la tienda son ficticios y de ejemplo. Toda la información, puntuaciones, sinopsis e imágenes de los animes pertenecen a sus respectivos autores y propietarios de derechos, obtenidos a través de MyAnimeList o AniList.

### Cómo se calcula el índice de oportunidad

Cada título recibe su percentil de audiencia y su percentil de nota dentro de la selección. El índice (0-100) es la media de ambos, por defecto con un 60 % de audiencia y un 40 % de nota. La audiencia mide interés en una comunidad online, **no ventas**.

---

## Autor

**Xavier López González** — [https://github.com/Xavierlopex](https://github.com/Xavierlopex)  
Proyecto final del curso **IFCD99** de programación en IA y Big Data.
