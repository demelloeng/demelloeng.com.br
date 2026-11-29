// CraftBot (E:/craftbot), viewer/js/animations.js @ 2d52c09, MIT.
// Adapted: Three instancing, Y-up, one signed transition, no viewer dependencies.
export const STAGGER = 0.6;
export const LIFT = 2.2;

export function patchAnimation(material, uniforms) {
  const previous = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ':hero';
  material.onBeforeCompile = function (shader, renderer) {
    previous.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform float uSpawn;
uniform float uKnoll;
attribute float aSpawn;
attribute vec3 aFromP;
attribute vec3 aToP;
attribute vec4 aFromQ;
attribute vec4 aToQ;
attribute vec2 aDelay;
vec3 cbRotate(vec4 q, vec3 v) {
  return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v);
}
float cbU() {
  bool returning = uKnoll < 0.0;
  float delay = returning ? aDelay.y : aDelay.x;
  float t = smoothstep(0.0, 1.0, (abs(uKnoll) - delay * ${STAGGER}) / ${1 - STAGGER});
  return returning ? 1.0 - t : t;
}
vec4 cbQ(float u) {
  return normalize(mix(aFromQ, dot(aFromQ, aToQ) < 0.0 ? -aToQ : aToQ, u));
}`)
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
transformedNormal = normalMatrix * cbRotate(cbQ(cbU()), inverse(normalMatrix) * transformedNormal);`)
      .replace('#include <project_vertex>', `
float cbT = cbU();
vec3 cbPosition = (instanceMatrix * vec4(transformed, 1.0)).xyz;
float cbScale = smoothstep(0.0, 0.52, uSpawn - aSpawn);
cbPosition = cbRotate(cbQ(cbT), cbPosition * cbScale);
cbPosition += mix(aFromP, aToP, cbT) + vec3(0.0, ${LIFT} * sin(3.14159265 * cbT), 0.0);
vec4 mvPosition = modelViewMatrix * vec4(cbPosition, 1.0);
gl_Position = projectionMatrix * mvPosition;`);
  };
}
