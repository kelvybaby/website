import { $, small, reduce, sphere } from './dom';
import { rad, clamp, wrap, tilt } from './geometry';
import fragment from './globe.frag?raw';
import day from './maps/day.webp';
import night from './maps/night.webp';
import cloud from './maps/clouds.webp';

type Painter = (lon: number, lat: number, size: number) => void;
const maps = { day, night, cloud };
type Textures = Record<keyof typeof maps, HTMLImageElement>;
// Aim a grazing light toward the pointer, easing back when it leaves.
export const sun = { x: -0.68, y: 0.74 },
  aim = { ...sun };
function steerLight(e: PointerEvent) {
  if (
    document.querySelector('dialog[open]') ||
    e.pointerType !== 'mouse' ||
    reduce.matches ||
    small.matches
  )
    return;
  const r = sphere.getBoundingClientRect();
  aim.x = -0.68 + clamp((e.clientX - r.left - r.width / 2) / r.width, -1, 1) * 0.39;
  aim.y = 0.74 - clamp((e.clientY - r.top - r.height / 2) / r.height, -1, 1) * 0.36;
}
function resetLight() {
  aim.x = -0.68;
  aim.y = 0.74;
}
document.addEventListener('pointermove', steerLight);
document.addEventListener('pointerleave', resetLight);
export function updateLight(dt: number) {
  if (reduce.matches || small.matches) resetLight();
  for (const key of ['x', 'y'] as const) {
    const delta = aim[key] - sun[key];
    sun[key] += Math.abs(delta) < 0.0005 || reduce.matches ? delta : delta * (1 - Math.exp(-5 * dt));
  }
}

function gpu(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, images: Textures): Painter {
  const program = gl.createProgram();
  if (!program) throw Error('Cannot allocate WebGL program');
  const vertex = `#version 300 es
 out vec2 pos;
 void main(){
  vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
  pos=p*1.16;
  gl_Position=vec4(p,0.,1.);
 }`;
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) throw Error('Cannot allocate WebGL shader');
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(shader) ?? 'Shader error');
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(program) ?? 'Link error');
  gl.useProgram(program);
  const uniform = (name: string) => gl.getUniformLocation(program, name);
  Object.entries(images).forEach(([name, img], i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.uniform1i(uniform(name + 'Map'), i);
  });
  if (gl.getError() !== gl.NO_ERROR) throw Error('Texture allocation failed');
  const angle = uniform('angle'),
    lamp = uniform('lightXY'),
    diameter = uniform('diameter');
  gl.uniform1f(uniform('tilt'), tilt);
  return (lon, lat, size) => {
    const n = Math.min(1980, Math.round(1.16 * size * clamp(devicePixelRatio, 1.5, 2.5)));
    if (canvas.width !== n || canvas.height !== n) {
      canvas.width = canvas.height = n;
      gl.viewport(0, 0, n, n);
    }
    gl.uniform2f(lamp, sun.x, sun.y);
    gl.uniform1f(diameter, size);
    gl.uniform2f(angle, wrap(lon) * rad, lat * rad);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}
// Software renderer for browsers without WebGL. Cache geometry between turns.
function cpu(canvas: HTMLCanvasElement, day: HTMLImageElement, night: HTMLImageElement): Painter {
  const ctx = canvas.getContext('2d')!,
    n = 640,
    w = 2048,
    h = w / 2;
  canvas.width = canvas.height = n;
  const maps = [day, night].map((img) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const t = c.getContext('2d')!;
    t.drawImage(img, 0, 0, w, h);
    return t.getImageData(0, 0, w, h).data;
  });
  const out = ctx.createImageData(n, n),
    xmap = new Int32Array(n * n),
    ymap = xmap.slice(),
    light = new Float32Array(n * n);
  let last: number | undefined;
  return (lon, lat) => {
    if (last !== lat) {
      const c = Math.cos(lat * rad),
        s = Math.sin(lat * rad);
      for (let i = 0; i < n * n; i++) {
        const x = (((i % n) + 0.5) * 2) / n - 1,
          y = 1 - ((Math.floor(i / n) + 0.5) * 2) / n,
          z = Math.sqrt(1 - x * x - y * y);
        if (!z) {
          ymap[i] = -1;
          continue;
        }
        const a = x * Math.cos(tilt) - y * Math.sin(tilt),
          b = y * Math.cos(tilt) + x * Math.sin(tilt);
        xmap[i] = Math.floor(w * (0.5 + Math.atan2(a, z * c - b * s) / (2 * Math.PI)));
        ymap[i] = clamp(Math.floor(h * (0.5 - Math.asin(b * c + z * s) / Math.PI)), 0, h - 1) * w;
        const incidence = y * 0.74 - x * 0.68 + 0.24 * z;
        const t = clamp((incidence + 0.3) / 0.7, 0, 1);
        light[i] = 0.08 + t * t * (3 - 2 * t) * (0.41 + 0.65 * Math.max(0, incidence));
      }
      last = lat;
    }
    const shift = Math.round((lon * w) / 360);
    for (let i = 0; i < n * n; i++) {
      if (ymap[i] < 0) continue;
      const j = 4 * (ymap[i] + ((xmap[i] + shift) & (w - 1))),
        l = light[i];
      const city = Math.max(0, maps[1][j] - 17) * clamp(1.3 - 4 * l, 0, 1);
      out.data[i * 4] = maps[0][j] * l + city * 2.8;
      out.data[i * 4 + 1] = maps[0][j + 1] * l + city * 2;
      out.data[i * 4 + 2] = maps[0][j + 2] * (l + 0.03) + city * 1.25;
      out.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(out, 0, 0);
  };
}

export let paint: Painter = () => {};
async function load() {
  const images = {} as Textures;
  await Promise.all(
    (Object.keys(maps) as (keyof Textures)[]).map(async (key) => {
      const image = new Image();
      image.src = maps[key];
      await image.decode();
      images[key] = image;
    }),
  );
  const canvas = $<HTMLCanvasElement>('#sphere canvas');
  function init() {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: false,
      antialias: false,
      depth: false,
    });
    if (gl && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096) {
      try {
        paint = gpu(canvas, gl, images);
        return;
      } catch (err) {
        console.warn('Using Canvas globe', err);
      }
    }
    const replacement = document.createElement('canvas');
    replacement.className = 'software';
    canvas.replaceWith(replacement);
    paint = cpu(replacement, images.day, images.night);
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    paint = () => {};
  });
  canvas.addEventListener('webglcontextrestored', init);
  init();
  sphere.classList.add('ready');
}
load().catch((err) => {
  console.error(err);
  sphere.classList.add('unavailable');
});
