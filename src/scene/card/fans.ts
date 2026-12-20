import {
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  TorusGeometry,
  Vector2,
} from 'three';
import { Materials } from '../materials';
import { painted } from '../textures';

const HUB = 0.62;
const TIP = 1.72;
const BLADES = 11;

/** One curved blade, with thickness, swept like the ones that cut the air in silence. */
function blade(): BufferGeometry {
  const around = 10;
  const along = 18;
  const points: number[] = [];
  const faces: number[] = [];
  for (const side of [0, 1]) {
    for (let i = 0; i <= along; i++) {
      const r = HUB - 0.04 + (TIP - HUB + 0.04) * (i / along);
      const grown = i / along;
      const sweep = -0.62 * grown ** 1.6;
      const width = 0.44 + 0.16 * Math.sin(grown * Math.PI * 0.8);
      const rise = 0.34 - 0.13 * grown;
      for (let j = 0; j <= around; j++) {
        const c = j / around - 0.5;
        const angle = sweep + c * width * (1.12 - grown * 0.32);
        const camber = 0.07 * (1 - 4 * c * c);
        const thin = 0.016 * (1 - 1.2 * Math.abs(c)) + 0.004;
        points.push(
          Math.cos(angle) * r,
          -c * rise + camber + (side ? -thin : thin),
          Math.sin(angle) * r,
        );
      }
    }
  }
  const row = around + 1;
  const back = row * (along + 1);
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < around; j++) {
      const a = i * row + j;
      faces.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
      faces.push(
        back + a,
        back + a + row,
        back + a + 1,
        back + a + 1,
        back + a + row,
        back + a + row + 1,
      );
    }
  }
  for (let i = 0; i < along; i++) {
    for (const j of [0, around]) {
      const a = i * row + j;
      faces.push(a, a + row, back + a, a + row, back + a + row, back + a);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

const badge = () =>
  painted(512, 512, (pen) => {
    pen.fillStyle = '#ff5b3e';
    pen.fillRect(0, 0, 512, 512);
    pen.translate(256, 256);
    pen.fillStyle = '#fff6e6';
    for (let i = 0; i < 3; i++) {
      pen.rotate((Math.PI * 2) / 3);
      pen.beginPath();
      pen.arc(0, -96, 56, 0, 7);
      pen.fill();
    }
  });

/** The rotor spins around its own y axis. */
export function makeRotor(materials: Materials): Group {
  const rotor = new Group();
  const blades = new InstancedMesh(blade(), materials.blade, BLADES);
  for (let i = 0; i < BLADES; i++) {
    blades.setMatrixAt(i, new Matrix4().makeRotationY((i / BLADES) * Math.PI * 2));
  }
  const ring = new Mesh(new TorusGeometry(TIP, 0.028, 10, 120), materials.blade);
  ring.rotation.x = Math.PI / 2;
  ring.scale.z = 3;
  const hub = new Mesh(
    new LatheGeometry(
      [
        [0, 0.2],
        [0.42, 0.2],
        [0.54, 0.17],
        [0.61, 0.1],
        [0.63, 0],
        [0.63, -0.2],
        [0, -0.2],
      ].map(([x, y]) => new Vector2(x, y)),
      72,
    ),
    materials.plastic,
  );
  const sticker = new Mesh(
    new CylinderGeometry(0.4, 0.4, 0.012, 64),
    new MeshPhysicalMaterial({
      map: badge(),
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    }),
  );
  sticker.position.y = 0.205;
  // Nobody sees it, but whoever clicks between two blades wants the fan.
  const touch = new Mesh(
    new CylinderGeometry(TIP, TIP, 0.02, 48),
    new MeshBasicMaterial({ visible: false }),
  );
  rotor.add(blades, ring, hub, sticker, touch);
  return rotor;
}

export const FAN_RADIUS = TIP;
