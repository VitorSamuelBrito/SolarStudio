/** Unidade interna do editor: METROS (graus para ângulos). Conversões só passam por aqui. */
export const mmToM = (mm: number) => mm / 1000
export const mToMm = (m: number) => Math.round(m * 1000)
export const degToRad = (d: number) => (d * Math.PI) / 180
