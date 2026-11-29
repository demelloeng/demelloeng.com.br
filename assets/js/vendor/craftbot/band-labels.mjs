// CraftBot (E:/craftbot), viewer/js/band-labels.js @ 2d52c09, MIT.
// Adapted: projected band anchor rendered as a DEMELLO label with name only.
const NAMES = ['Fundação', 'Pilares', 'Vigas', 'Lajes', 'Vedações', 'Cobertura', 'Instalações'];

export function bandLabels(host, bands, vector, camera) {
  host.replaceChildren(...bands.map(({ layer, min, max }) => {
    const label = document.createElement('span');
    label.textContent = NAMES[layer];
    const position = vector((min[0] + max[0]) / 2, max[2], -(min[1] + max[1]) / 2).project(camera);
    label.style.left = `${(position.x + 1) * 50}%`;
    label.style.top = `${(1 - position.y) * 50}%`;
    return label;
  }));
}
