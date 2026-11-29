import { buildingSpec, generate } from '../../orcamento-src/src/maquete5_building.mjs';

import { ROTULOS } from './hero-maquetes-config.mjs';
export { DURACAO, MEIO, INICIO_VIDEO } from './hero-maquetes-config.mjs';

const services = Object.freeze(['ARQUITETURA', 'ESTRUTURAL', 'HIDROSSANITARIO', 'ELETRICA']);
export const MODELOS = [
  { label: ROTULOS[0], input: { typology: 'PREDIO', floors: 8, areaTotal: 1728, standard: null, services } },
  { label: ROTULOS[1], input: { typology: 'CASA', floors: 2, areaTotal: 320, standard: 'Alto', services } },
];

export function modelos() {
  return MODELOS.map(({ label, input }) => ({ label, ...generate(buildingSpec(input)) }));
}
