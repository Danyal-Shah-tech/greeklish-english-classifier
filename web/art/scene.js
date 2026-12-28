// Everything lying on the table, seen from straight above. 1 unit = 100 px on the page.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const M = {
  steel: new THREE.MeshPhysicalMaterial({ color: '#cfd6df', roughness: 0.2, metalness: 1 }),
  brass: new THREE.MeshPhysicalMaterial({ color: '#e3b860', roughness: 0.25, metalness: 1 }),
  enamel: new THREE.MeshPhysicalMaterial({ color: '#f1f4fa', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.3 }),
  red: new THREE.MeshPhysicalMaterial({ color: '#b0170c', roughness: 0.55, specularIntensity: 0.18, envMapIntensity: 0.3 }),
  peel: new THREE.MeshPhysicalMaterial({ color: '#f7b500', roughness: 0.6, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
  olive: new THREE.MeshPhysicalMaterial({ color: '#4d5a1d', roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.12 }),
  pip: new THREE.MeshPhysicalMaterial({ color: '#f3ead0', roughness: 0.4 }),
};

/** Runs a profile around a rounded rectangle. Each step of the profile is [how far in, how high]. */
function around(profile, w, h, r, material, floor = false) {
  const turns = 24;
  const path = [];
  for (let corner = 0; corner < 4; corner++) {
    const [sx, sy] = [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ][corner];
    for (let i = 0; i <= turns; i++) {
      const a = ((corner + i / turns) * Math.PI) / 2;
      path.push([sx * (w / 2 - r), sy * (h / 2 - r), Math.cos(a), Math.sin(a)]);
    }
  }
  const n = path.length;
  const at = [];
  for (const [inset, z] of profile) for (const [x, y, c, s] of path) at.push(x + c * (r - inset), y + s * (r - inset), z);
  const faces = [];
  for (let k = 0; k + 1 < profile.length; k++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      faces.push(k * n + i, k * n + j, (k + 1) * n + j, k * n + i, (k + 1) * n + j, (k + 1) * n + i);
    }
  }
  if (floor) {
    const base = (profile.length - 1) * n;
    at.push(0, 0, profile.at(-1)[1]);
    for (let i = 0; i < n; i++) faces.push(at.length / 3 - 1, base + i, base + ((i + 1) % n));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.material.side = THREE.DoubleSide;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
const bead = (inset, z, r, from = -90, to = 270, steps = 28) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [inset + r - Math.cos(a) * r, z + Math.sin(a) * r];
  });

function put(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** The open tin. Its edges are the same all the way along, so the page can stretch it to any size. */
function tin(w, h) {
  const g = new THREE.Group();
  g.add(
    around(
      [
        [0.03, 0],
        [0.03, 0.9],
      ],
      w,
      h,
      0.62,
      M.steel,
    ),
  );
  g.add(around(bead(-0.03, 0.92, 0.1), w, h, 0.62, M.steel));
  g.add(
    around(
      [
        [0.15, 0.92],
        [0.17, 0.8],
        [0.18, 0.16],
        [0.2, 0.1],
        [0.25, 0.07],
        [0.34, 0.07],
        [0.37, 0.095],
        [0.41, 0.095],
        [0.44, 0.07],
      ],
      w,
      h,
      0.62,
      M.enamel,
      true,
    ),
  );
  return g;
}

/** The lid before it's opened: printed red, with two pressed ridges. */
function lid(w, h) {
  const g = new THREE.Group();
  const ridge = (inset, r) => bead(inset, 0, r, 180, 0, 14).map(([i, z]) => [i, Math.abs(z)]);
  g.add(around([[0, 0], ...ridge(0.1, 0.035), [0.24, 0], ...ridge(0.26, 0.045), [0.5, 0]], w, h, 0.5, M.red, true));
  return g;
}

/** The lid rolled up on its key. Straight in the middle, so it stretches sideways. */
function roll(length) {
  const g = new THREE.Group();
  const shape = [];
  const turns = 2.6;
  for (let i = 0; i <= 220; i++) {
    const a = (i / 220) * turns * Math.PI * 2;
    const r = 0.15 + 0.2 * (i / 220);
    shape.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const at = [];
  const faces = [];
  shape.forEach(([y, z]) => at.push(-length / 2, y, z, length / 2, y, z));
  for (let i = 0; i + 1 < shape.length; i++) faces.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const brass = M.brass.clone();
  brass.side = THREE.DoubleSide;
  put(g, geometry, brass, 0, 0, 0.36);
  for (const side of [-1, 1]) {
    for (const r of [0.33, 0.25, 0.17]) put(g, new THREE.TorusGeometry(r, 0.02, 10, 60).rotateY(Math.PI / 2), M.brass, (side * length) / 2, 0, 0.36);
  }
  // The key: a wire with a loop to turn.
  const wire = (points, closed = false) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(
        points.map((p) => new THREE.Vector3(...p)),
        closed,
      ),
      160,
      0.042,
      14,
      closed,
    );
  put(
    g,
    wire([
      [length / 2 - 0.4, 0, 0.36],
      [length / 2 + 0.2, 0, 0.36],
      [length / 2 + 0.34, 0, 0.36],
    ]),
    M.steel,
  );
  put(
    g,
    wire(
      [
        [length / 2 + 0.32, 0, 0.36],
        [length / 2 + 0.44, 0.24, 0.36],
        [length / 2 + 0.72, 0.27, 0.36],
        [length / 2 + 0.86, 0, 0.36],
        [length / 2 + 0.72, -0.27, 0.36],
        [length / 2 + 0.44, -0.24, 0.36],
      ],
      true,
    ),
    M.steel,
  );
  return g;
}

function lemonFace() {
  const size = 1024;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const c = canvas.getContext('2d');
  c.translate(size / 2, size / 2);
  c.fillStyle = '#fff6cf';
  c.fillRect(-size, -size, size * 2, size * 2);
  const random = (
    (seed) => () =>
      (seed = (seed * 16807) % 2147483647) / 2147483647
  )(41);
  const n = 10;
  for (let i = 0; i < n; i++) {
    c.save();
    c.rotate((i / n) * Math.PI * 2);
    const half = Math.PI / n - 0.035;
    const outer = 434;
    c.beginPath();
    c.moveTo(34, 0);
    c.lineTo(Math.cos(-half) * (outer - 40), Math.sin(-half) * (outer - 40));
    c.quadraticCurveTo(outer + 6, Math.sin(-half) * outer, outer, 0);
    c.quadraticCurveTo(outer + 6, Math.sin(half) * outer, Math.cos(half) * (outer - 40), Math.sin(half) * (outer - 40));
    c.closePath();
    const fill = c.createRadialGradient(0, 0, 40, 0, 0, outer);
    fill.addColorStop(0, '#ffe36a');
    fill.addColorStop(0.7, '#ffd52e');
    fill.addColorStop(1, '#ffdf57');
    c.fillStyle = fill;
    c.fill();
    c.clip();
    for (let k = 0; k < 120; k++) {
      const r = 70 + random() * 350;
      const a = (random() - 0.5) * half * 2;
      c.save();
      c.rotate(a);
      c.translate(r, 0);
      c.fillStyle = random() > 0.5 ? 'rgba(255,248,190,.45)' : 'rgba(244,178,0,.28)';
      c.beginPath();
      c.ellipse(0, 0, 16 + random() * 26, 3 + random() * 5, 0, 0, 7);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function lemon() {
  const g = new THREE.Group();
  const points = Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * (Math.PI / 2);
    return new THREE.Vector2(Math.cos(a) * 1.02, -Math.sin(a) * 1.1);
  });
  put(g, new THREE.LatheGeometry(points.reverse(), 96).rotateX(Math.PI / 2), M.peel);
  put(g, new THREE.TorusGeometry(0.99, 0.045, 20, 120), M.peel);
  const face = new THREE.MeshPhysicalMaterial({ map: lemonFace(), color: '#efe6d2', roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  put(g, new THREE.CircleGeometry(0.99, 120), face, 0, 0, 0.012);
  for (const [a, r] of [
    [0.6, 0.42],
    [3.1, 0.36],
    [4.6, 0.5],
  ]) {
    const pip = put(g, new THREE.SphereGeometry(0.05, 20, 16), M.pip, Math.cos(a) * r, Math.sin(a) * r, 0.025);
    pip.scale.set(1.7, 0.9, 0.6);
    pip.rotation.z = a;
  }
  g.position.z = 0.95;
  g.rotation.set(0.16, -0.2, 0.3);
  return g;
}
function olives() {
  const g = new THREE.Group();
  for (const [x, y, turn, size] of [
    [-0.42, 0.12, 0.5, 1],
    [0.34, -0.16, -0.7, 0.9],
  ]) {
    const olive = put(g, new THREE.SphereGeometry(0.33 * size, 48, 40), M.olive, x, y, 0.3 * size);
    olive.scale.set(1.32, 1, 1);
    olive.rotation.z = turn;
    const end = [x + Math.cos(turn) * 0.42 * size, y + Math.sin(turn) * 0.42 * size];
    put(g, new THREE.SphereGeometry(0.075 * size, 24, 20), new THREE.MeshPhysicalMaterial({ color: '#2b330d', roughness: 0.5 }), end[0], end[1], 0.32 * size);
  }
  return g;
}
function fork() {
  const s = new THREE.Shape();
  const right = [
    [0.075, -2.9],
    [0.13, -2.75],
    [0.12, -2.1],
    [0.06, -0.6],
    [0.065, 0.3],
    [0.2, 0.62],
    [0.27, 0.95],
    [0.27, 2.0],
  ];
  s.moveTo(0, -2.98);
  s.splineThru(right.map(([x, y]) => new THREE.Vector2(x, y)));
  s.lineTo(0.2, 2.02);
  s.lineTo(0.18, 1.15);
  s.quadraticCurveTo(0.14, 1.02, 0.1, 1.15);
  s.lineTo(0.09, 2.03);
  s.lineTo(0.02, 2.03);
  s.lineTo(0.0, 1.15);
  const left = s
    .getPoints(12)
    .reverse()
    .map((p) => new THREE.Vector2(-p.x, p.y));
  const whole = new THREE.Shape([...s.getPoints(12), ...left]);
  const geometry = new THREE.ExtrudeGeometry(whole, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.03, bevelSegments: 8, curveSegments: 24, steps: 1 });
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    p.setZ(i, p.getZ(i) + 0.05 + 0.1 * Math.max(0, 1 - ((y - 0.2) / 0.9) ** 2) + (y < -1 ? 0.025 * (-1 - y) : 0));
  }
  geometry.computeVertexNormals();
  const g = new THREE.Group();
  put(g, geometry, M.steel);
  return g;
}

const PICTURES = {
  tin: { size: [980, 740], build: () => tin(8, 5.4) },
  lid: { size: [780, 520], build: () => lid(7.8, 5.2), flat: true },
  roll: { size: [880, 150], build: () => roll(6.4) },
  lemon: { size: [330, 330], build: lemon },
  olives: { size: [230, 170], build: olives },
  fork: { size: [170, 640], build: fork },
};

export async function draw({ name, samples, scale }) {
  const { size, build, flat } = PICTURES[name];
  const [w, h] = size;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(scale);
  renderer.setSize(w, h);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.62;
  const camera = new THREE.OrthographicCamera(-w / 200, w / 200, h / 200, -h / 200, 0.1, 60);
  camera.position.set(0, 0, 30);
  scene.add(build());
  if (!flat) {
    const table = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.42, color: '#0b2257', toneMapped: false }));
    table.receiveShadow = true;
    scene.add(table);
  }
  // Window light from the top left, moved a little for every sample so its shadows are soft.
  const sun = new THREE.DirectionalLight('#fffaf0', 1.75);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 40 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, new THREE.AmbientLight('#dfe9ff', 0.4));

  const canvas = Object.assign(document.createElement('canvas'), { width: w * scale, height: h * scale });
  const c = canvas.getContext('2d', { willReadFrequently: true });
  const total = new Float32Array(w * scale * h * scale * 4);
  for (let i = 0; i < samples; i++) {
    const a = i * 2.399963;
    const r = Math.sqrt((i + 0.5) / samples) * 3.4;
    sun.position.set(-7 + Math.cos(a) * r, 9 + Math.sin(a) * r, 16);
    const dx = ((i * 0.754877) % 1) - 0.5;
    const dy = ((i * 0.56984) % 1) - 0.5;
    camera.setViewOffset(w * scale, h * scale, dx, dy, w * scale, h * scale);
    renderer.render(scene, camera);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(renderer.domElement, 0, 0);
    const { data } = c.getImageData(0, 0, canvas.width, canvas.height);
    for (let k = 0; k < data.length; k += 4) {
      const alpha = data[k + 3];
      total[k] += data[k] * alpha;
      total[k + 1] += data[k + 1] * alpha;
      total[k + 2] += data[k + 2] * alpha;
      total[k + 3] += alpha;
    }
  }
  const image = c.createImageData(canvas.width, canvas.height);
  for (let k = 0; k < total.length; k += 4) {
    const alpha = total[k + 3];
    if (!alpha) continue;
    for (let j = 0; j < 3; j++) image.data[k + j] = total[k + j] / alpha;
    image.data[k + 3] = alpha / samples;
  }
  c.putImageData(image, 0, 0);
  renderer.dispose();
  return canvas.toDataURL('image/png');
}
export const names = Object.keys(PICTURES);
