// =====================================================================
// Comparación de similitud entre obras — REGISTRA-IP · Práctica 6
//
// AVISO: esta es una SIMULACIÓN EDUCATIVA, no un algoritmo profesional de
// detección de plagio. Solo compara las palabras del título y la descripción;
// no analiza el archivo de la obra (imagen, audio, texto completo), no entiende
// sinónimos ni el orden de las palabras, y dos obras distintas con
// descripciones parecidas pueden salir "similares". Un sistema real usaría
// huellas digitales del archivo (hashes perceptuales, fingerprinting de audio),
// embeddings semánticos y revisión humana.
//
// Cálculo (índice de Jaccard sobre palabras clave):
//   1. Se une título + descripción de cada obra.
//   2. Se pasa a minúsculas, se quitan acentos y signos de puntuación.
//   3. Se descartan palabras vacías ("de", "la", "con"...) y palabras de
//      menos de 3 letras: quedan las PALABRAS CLAVE.
//   4. similitud = palabras clave en común / palabras clave únicas de ambas
//                = |A ∩ B| / |A ∪ B| × 100
//   Ejemplo: A = {cartel, festival, diseno}, B = {cartel, festival, musica}
//            en común = 2, únicas = 4  →  2 / 4 = 50 %
// =====================================================================

const PALABRAS_VACIAS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'a',
  'en', 'y', 'e', 'o', 'u', 'con', 'sin', 'por', 'para', 'sobre', 'entre', 'que',
  'se', 'su', 'sus', 'es', 'son', 'como', 'mas', 'muy', 'este', 'esta', 'estos',
  'estas', 'ese', 'esa', 'lo', 'le', 'les', 'mi', 'tu', 'desde', 'hasta', 'cada',
])

// Convierte un texto en su conjunto de palabras clave
export function palabrasClave(texto = '') {
  const palabras = texto
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita acentos: diseño -> diseno
    .toLowerCase()
    .split(/[^a-z0-9ñ]+/) // separa por cualquier cosa que no sea letra o número
    .filter((p) => p.length >= 3 && !PALABRAS_VACIAS.has(p))
  return new Set(palabras)
}

// Porcentaje de similitud (0-100) entre dos textos y las palabras que comparten
export function compararTextos(a, b) {
  const A = palabrasClave(a)
  const B = palabrasClave(b)
  const comunes = [...A].filter((p) => B.has(p))
  const unicas = new Set([...A, ...B])
  const porcentaje = unicas.size === 0 ? 0 : Math.round((comunes.length / unicas.size) * 100)
  return { porcentaje, comunes, totalUnicas: unicas.size }
}

// Texto que se compara de cada obra
export function textoDeObra(obra) {
  return `${obra.titulo} ${obra.descripcion ?? ''}`
}

// Las N obras más parecidas a `obra` (sin incluirse a sí misma)
export function obrasSimilares(obra, todas, n = 3) {
  return todas
    .filter((o) => o.folio !== obra.folio)
    .map((o) => {
      const { porcentaje, comunes, totalUnicas } = compararTextos(textoDeObra(obra), textoDeObra(o))
      return { obra: o, porcentaje, palabrasComunes: comunes, totalPalabrasUnicas: totalUnicas }
    })
    .sort((x, y) => y.porcentaje - x.porcentaje || x.obra.folio.localeCompare(y.obra.folio))
    .slice(0, n)
}
