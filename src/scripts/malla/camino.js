/** Relaciones entre materias: qué necesita cada una, qué abre y toda su cadena hacia atrás */
export function crearMalla(asignaturas) {
  const porCodigo = new Map(asignaturas.map((a) => [a.codigo, a]));
  const previas = (codigo) => (porCodigo.get(codigo)?.prerrequisitos ?? []).map((c) => porCodigo.get(c)).filter(Boolean);
  const siguientes = (codigo) => asignaturas.filter((a) => a.prerrequisitos.includes(codigo));
  function cadena(codigo) {
    const vistas = new Map(), porVer = previas(codigo);
    while (porVer.length) {
      const a = porVer.shift();
      if (vistas.has(a.codigo)) continue;
      vistas.set(a.codigo, a);
      porVer.push(...previas(a.codigo));
    }
    return [...vistas.values()];
  }
  return { materia: (codigo) => porCodigo.get(codigo), previas, siguientes, cadena };
}
const PARTES = { plan: 'del plan', fundamentacion: 'de Fundamentación', disciplinar: 'del componente disciplinar' };
/** «70 % del plan aprobado» */
export const textoAvance = ({ componente, porcentaje }) => `${porcentaje} % ${PARTES[componente]} aprobado`;
/** Obligatorias primero, por semestre; luego las optativas por nombre */
export function ordenar(a, b) {
  if (a.obligatoria !== b.obligatoria) return a.obligatoria ? -1 : 1;
  return (a.semestre ?? 99) - (b.semestre ?? 99) || a.nombre.localeCompare(b.nombre, 'es');
}
