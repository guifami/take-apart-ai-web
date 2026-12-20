import {
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Quaternion,
  Shape,
  ShapeGeometry,
  TubeGeometry,
  Vector3,
  AdditiveBlending,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BOARD, CHIP, FLOOR, MEMORIES, PHASES, dice } from '../layout';
import { Materials } from '../materials';
import { boardImages, dieImage, label, painted } from '../textures';

const TOP = BOARD.thickness / 2;

function boardShape(): Shape {
  const x = BOARD.length / 2;
  const z = BOARD.depth / 2;
  const shape = new Shape();
  shape.moveTo(-x, -z);
  shape.lineTo(x, -z);
  shape.lineTo(x, z);
  shape.lineTo(1.28, z);
  shape.lineTo(1.28, z + 0.42);
  shape.lineTo(1.2, z + 0.5);
  shape.lineTo(-1.82, z + 0.5);
  shape.lineTo(-1.9, z + 0.42);
  shape.lineTo(-1.9, z + 0.1);
  shape.lineTo(-2.08, z + 0.1);
  shape.lineTo(-2.08, z + 0.42);
  shape.lineTo(-2.16, z + 0.5);
  shape.lineTo(-2.72, z + 0.5);
  shape.lineTo(-2.8, z + 0.42);
  shape.lineTo(-2.8, z);
  shape.lineTo(-x, z);
  shape.closePath();
  for (const [px, pz] of [
    [-4.6, -1.95],
    [4.75, -1.95],
    [4.75, 1.95],
    [-4.6, 1.95],
  ]) {
    shape.holes.push(new Path().absarc(px, pz, 0.06, 0, Math.PI * 2, true));
  }
  return shape;
}

const place = (x: number, y: number, z: number, turn = 0, scale = 1): Matrix4 =>
  new Matrix4().compose(
    new Vector3(x, y, z),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), turn),
    new Vector3(scale, scale, scale),
  );

function crowd(
  geometry: ConstructorParameters<typeof InstancedMesh>[0],
  material: Material,
  spots: Matrix4[],
): InstancedMesh {
  const mesh = new InstancedMesh(geometry, material, spots.length);
  spots.forEach((spot, i) => mesh.setMatrixAt(i, spot));
  return mesh;
}

/** The circuit board with everything that never leaves it. */
export function makeBoard(materials: Materials): Group {
  const group = new Group();
  const shape = boardShape();
  const body = new Mesh(
    new ExtrudeGeometry(shape, { depth: BOARD.thickness - 0.004, bevelEnabled: false }),
    materials.fiber,
  );
  body.rotation.x = Math.PI / 2;
  body.position.y = TOP - 0.002;
  group.add(body);

  const images = boardImages();
  const print = new MeshPhysicalMaterial({
    map: images.color,
    bumpMap: images.bump,
    bumpScale: 1.6,
    roughnessMap: images.surface,
    metalnessMap: images.surface,
    roughness: 1,
    metalness: 1,
    clearcoat: 0.35,
    clearcoatRoughness: 0.32,
  });
  const cover = new ShapeGeometry(shape);
  const where = cover.getAttribute('position');
  const uv = cover.getAttribute('uv');
  for (let i = 0; i < where.count; i++) {
    uv.setXY(i, where.getX(i) / BOARD.length + 0.5, 0.5 - where.getY(i) / BOARD.depth);
  }
  const top = new Mesh(cover, print);
  // The shape is drawn with z growing to the front, so the face is mirrored to look up.
  top.scale.z = -1;
  top.rotation.x = Math.PI / 2;
  top.position.y = TOP + 0.001;
  (top.material as Material).side = 2;
  group.add(top);

  // Gold contacts.
  const contacts: Matrix4[] = [];
  for (let i = 0; i < 49; i++) {
    contacts.push(place(-1.86 + i * 0.0635 + 0.05, 0, BOARD.depth / 2 + 0.27));
  }
  for (let i = 0; i < 10; i++) {
    contacts.push(place(-2.74 + i * 0.0635 + 0.02, 0, BOARD.depth / 2 + 0.27));
  }
  group.add(crowd(new BoxGeometry(0.043, BOARD.thickness + 0.008, 0.36), materials.gold, contacts));

  // Hundreds of tiny capacitors and resistors.
  const random = dice(77);
  const light: Matrix4[] = [];
  const dark: Matrix4[] = [];
  const ends: Matrix4[] = [];
  const part = (x: number, z: number, turn: number, black: boolean) => {
    const y = TOP + 0.024;
    (black ? dark : light).push(place(x, y, z, turn));
    for (const side of [-1, 1]) {
      ends.push(
        place(x + Math.cos(turn) * side * 0.042, y, z - Math.sin(turn) * side * 0.042, turn),
      );
    }
  };
  const taken = (x: number, z: number) =>
    Math.abs(x - CHIP.x) < 1.2 && Math.abs(z) < 1.2
      ? true
      : MEMORIES.some((m) => Math.abs(m.x - x) < 0.52 && Math.abs(m.z - z) < 0.5) ||
        PHASES.some((p) => Math.abs(p.x - x) < 0.48 && Math.abs(p.z - z) < 0.4);
  for (let i = 0; i < 26; i++) {
    part(CHIP.x - 1.14 + i * 0.091, -1.2, Math.PI / 2, false);
    part(CHIP.x - 1.14 + i * 0.091, 1.2, Math.PI / 2, false);
  }
  for (const memory of MEMORIES) {
    for (let i = 0; i < 5; i++) {
      const offset = -0.24 + i * 0.12;
      if (memory.turned) {
        part(memory.x - 0.5, memory.z + offset, 0, i % 2 === 0);
      } else {
        part(memory.x + offset, memory.z + Math.sign(memory.z) * 0.44, Math.PI / 2, i % 2 === 0);
      }
    }
  }
  for (let group = 0; group < 44; group++) {
    const x = -4.7 + random() * 1.75;
    const z = -1.7 + random() * 3.4;
    const turn = random() > 0.5 ? 0 : Math.PI / 2;
    const count = 2 + Math.floor(random() * 4);
    for (let i = 0; i < count; i++) {
      part(x + (turn ? i * 0.085 : 0), z + (turn ? 0 : i * 0.085), turn, random() > 0.45);
    }
  }
  for (let i = 0; i < 90; i++) {
    const x = 1.2 + random() * 3.6;
    const z = -1.9 + random() * 3.7;
    if (!taken(x, z) && z < 1.15) {
      part(x, z, random() > 0.5 ? 0 : Math.PI / 2, random() > 0.5);
    }
  }
  const small = new RoundedBoxGeometry(0.07, 0.046, 0.05, 2, 0.008);
  group.add(crowd(small, materials.ceramic, light), crowd(small, materials.resin, dark));
  group.add(crowd(new RoundedBoxGeometry(0.026, 0.05, 0.054, 2, 0.008), materials.polished, ends));

  // Helper chips with metal legs.
  const legs: Matrix4[] = [];
  for (const [x, z, w, d] of [
    [-3.9, -0.1, 0.62, 0.62],
    [-3.45, 1.25, 0.42, 0.34],
    [-3.35, -1.25, 0.36, 0.36],
    [4.35, 1.0, 0.36, 0.3],
  ]) {
    const chip = new Mesh(new RoundedBoxGeometry(w, 0.1, d, 3, 0.015), materials.epoxy);
    chip.position.set(x, TOP + 0.07, z);
    group.add(chip);
    for (let i = 0; i < Math.floor(w / 0.06); i++) {
      for (const side of [-1, 1]) {
        legs.push(place(x - w / 2 + 0.04 + i * 0.06, TOP + 0.025, z + side * (d / 2 + 0.03)));
      }
    }
  }
  group.add(crowd(new BoxGeometry(0.026, 0.02, 0.08), materials.polished, legs));
  group.add(makeBracket(materials), makePower(materials, PHASES.slice(0, 4)));
  return group;
}

/** The steel plate with the video outputs. */
function makeBracket(materials: Materials): Group {
  const group = new Group();
  const plate = new Shape();
  plate.moveTo(-2.35, -0.35);
  plate.lineTo(2.35, -0.35);
  plate.lineTo(2.35, 1.75);
  plate.lineTo(-2.35, 1.75);
  plate.closePath();
  for (const z of [-1.55, -0.55, 0.45, 1.45]) {
    const port = new Path();
    port.moveTo(z - 0.36, 0.08);
    port.lineTo(z + 0.36, 0.08);
    port.lineTo(z + 0.36, 0.4);
    port.lineTo(z - 0.36, 0.4);
    port.closePath();
    plate.holes.push(port);
  }
  for (let i = 0; i < 13; i++) {
    const slot = new Path();
    const z = -1.98 + i * 0.33;
    slot.absellipse(z, 1.12, 0.1, 0.4, 0, Math.PI * 2, true);
    plate.holes.push(slot);
  }
  const steel = new Mesh(
    new ExtrudeGeometry(plate, {
      depth: 0.035,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2,
    }),
    materials.steel,
  );
  steel.rotation.y = -Math.PI / 2;
  steel.position.x = -5.1;
  const tab = new Mesh(new RoundedBoxGeometry(0.62, 0.04, 4.7, 2, 0.015), materials.steel);
  tab.position.set(-5.4, 1.76, 0);
  group.add(steel, tab);
  for (const z of [-1.55, -0.55, 0.45, 1.45]) {
    const shell = new Mesh(new RoundedBoxGeometry(0.72, 0.3, 0.7, 3, 0.03), materials.polished);
    shell.position.set(-4.78, 0.22, z);
    const inside = new Mesh(new BoxGeometry(0.1, 0.2, 0.56), materials.plastic);
    inside.position.set(-5.13, 0.24, z);
    group.add(shell, inside);
  }
  return group;
}

export interface ChipModel {
  group: Group;
  /** One light for each attention head, in the order of the model: layer by layer. */
  cores: Mesh<PlaneGeometry, MeshBasicMaterial>[];
  heat: MeshBasicMaterial;
}

/** The processor without its lid, with the silicon showing. */
export function makeChip(materials: Materials): ChipModel {
  const group = new Group();
  const size = CHIP.size;
  const base = new Mesh(new RoundedBoxGeometry(size, 0.07, size, 3, 0.02), materials.substrate);
  base.position.y = 0.035;
  group.add(base);

  const frame = new Shape();
  const half = size / 2 - 0.04;
  frame.moveTo(-half, -half);
  frame.lineTo(half, -half);
  frame.lineTo(half, half);
  frame.lineTo(-half, half);
  frame.closePath();
  const inner = new Path();
  const gap = half - 0.17;
  inner.moveTo(-gap, -gap);
  inner.lineTo(-gap, gap);
  inner.lineTo(gap, gap);
  inner.lineTo(gap, -gap);
  inner.closePath();
  frame.holes.push(inner);
  const ring = new Mesh(
    new ExtrudeGeometry(frame, {
      depth: 0.05,
      bevelEnabled: true,
      bevelSize: 0.012,
      bevelThickness: 0.012,
      bevelSegments: 3,
    }),
    materials.polished,
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.135;
  group.add(ring);

  const image = dieImage();
  const dieMaterial = materials.die;
  dieMaterial.map = image;
  const edge = new MeshPhysicalMaterial({ color: '#3b3f4c', metalness: 0.8, roughness: 0.2 });
  const die = new Mesh(new BoxGeometry(1.3, 0.07, 1.14), [
    edge,
    edge,
    dieMaterial,
    edge,
    edge,
    edge,
  ]);
  die.position.y = 0.105;
  group.add(die);

  const spots: Matrix4[] = [];
  for (let i = 0; i < 12; i++) {
    for (const side of [-1, 1]) {
      spots.push(place(-0.66 + i * 0.12, 0.09, side * 0.72, Math.PI / 2));
      spots.push(place(side * 0.78, 0.09, -0.62 + i * 0.113, 0));
    }
  }
  group.add(crowd(new RoundedBoxGeometry(0.07, 0.04, 0.045, 2, 0.008), materials.ceramic, spots));

  const cells = painted(128, 210, (pen) => {
    const light = pen.createRadialGradient(64, 105, 8, 64, 105, 118);
    light.addColorStop(0, '#ffffff');
    light.addColorStop(1, '#4a2a08');
    pen.fillStyle = light;
    pen.fillRect(0, 0, 128, 210);
    pen.fillStyle = 'rgba(0, 0, 0, 0.5)';
    for (let i = 0; i < 128; i += 8) {
      pen.fillRect(i, 0, 2, 210);
    }
    for (let i = 0; i < 210; i += 8) {
      pen.fillRect(0, i, 128, 2);
    }
  });
  const cores: ChipModel['cores'] = [];
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column < 4; column++) {
      const light = new Mesh(
        new PlaneGeometry(0.262, 0.44),
        new MeshBasicMaterial({
          map: cells,
          color: '#ff8a3d',
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: true,
        }),
      );
      light.rotation.x = -Math.PI / 2;
      light.position.set(-0.427 + column * 0.282, 0.1425, -0.245 + row * 0.49);
      cores.push(light);
      group.add(light);
    }
  }
  const heat = new MeshBasicMaterial({
    color: '#ff3a12',
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const hot = new Mesh(new PlaneGeometry(1.3, 1.14), heat);
  hot.rotation.x = -Math.PI / 2;
  hot.position.y = 0.1415;
  group.add(hot);
  return { group, cores, heat };
}

export function makeMemory(materials: Materials, index: number): Group {
  const group = new Group();
  const body = new Mesh(new RoundedBoxGeometry(0.8, 0.13, 0.62, 4, 0.018), materials.epoxy);
  body.position.y = 0.075;
  const top = new Mesh(
    new PlaneGeometry(0.77, 0.59),
    new MeshStandardMaterial({
      map: label([`MEM ${index + 1}`, '1 de cada 8', 'números']),
      roughness: 0.6,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    }),
  );
  top.rotation.x = -Math.PI / 2;
  top.position.y = 0.1415;
  group.add(body, top);
  return group;
}

/** The coils, transistors and capacitors that calm the electricity down before the chip. */
export function makePower(materials: Materials, phases: typeof PHASES): Group {
  const group = new Group();
  const coils: Matrix4[] = [];
  const switches: Matrix4[] = [];
  const cans: Matrix4[] = [];
  const lids: Matrix4[] = [];
  for (const phase of phases) {
    coils.push(place(phase.x, 0.2, phase.z));
    switches.push(
      place(phase.x + 0.55, 0.03, phase.z - 0.14),
      place(phase.x + 0.55, 0.03, phase.z + 0.17),
    );
    for (const z of [-0.16, 0.16]) {
      cans.push(place(phase.x + 0.98, 0.17, phase.z + z));
      lids.push(place(phase.x + 0.98, 0.335, phase.z + z));
    }
  }
  group.add(crowd(new RoundedBoxGeometry(0.52, 0.4, 0.52, 4, 0.04), materials.ferrite, coils));
  group.add(crowd(new RoundedBoxGeometry(0.3, 0.06, 0.26, 2, 0.012), materials.epoxy, switches));
  group.add(crowd(new CylinderGeometry(0.135, 0.135, 0.33, 40), materials.polished, cans));
  const lid = painted(128, 128, (pen) => {
    pen.fillStyle = '#d9dbdc';
    pen.fillRect(0, 0, 128, 128);
    pen.fillStyle = '#6a4bd8';
    pen.fillRect(0, 0, 128, 44);
    pen.fillStyle = '#33363a';
    pen.font = '700 26px sans-serif';
    pen.textAlign = 'center';
    pen.fillText('560', 64, 78);
    pen.fillText('6.3v', 64, 104);
  });
  group.add(
    crowd(
      new CylinderGeometry(0.124, 0.13, 0.012, 40),
      new MeshStandardMaterial({ map: lid, roughness: 0.35, metalness: 0.3 }),
      lids,
    ),
  );
  for (const phase of phases) {
    const mark = new Mesh(
      new PlaneGeometry(0.4, 0.2),
      new MeshStandardMaterial({
        map: painted(160, 80, (pen) => {
          pen.fillStyle = '#b9bbb8';
          pen.font = '700 58px "Mona Sans Variable", sans-serif';
          pen.textAlign = 'center';
          pen.fillText('R22', 80, 62);
        }),
        transparent: true,
        roughness: 0.6,
      }),
    );
    mark.rotation.x = -Math.PI / 2;
    mark.position.set(phase.x, 0.403, phase.z);
    group.add(mark);
  }
  return group;
}

/** The plug with twelve sleeved wires that leave the photo on the right. */
export function makeCable(materials: Materials): Group {
  const group = new Group();
  const socket = new Mesh(new RoundedBoxGeometry(1.25, 0.34, 0.42, 4, 0.03), materials.plastic);
  socket.position.set(0, 0.19, 0);
  const clip = new Mesh(new RoundedBoxGeometry(0.3, 0.08, 0.5, 3, 0.02), materials.plastic);
  clip.position.set(0, 0.39, -0.06);
  group.add(socket, clip);
  const coral = materials.sleeve.clone();
  coral.color = new Color('#ff6433');
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 6; i++) {
      const x = -0.5 + i * 0.2;
      const y = 0.11 + row * 0.17;
      const curve = new CatmullRomCurve3([
        new Vector3(x, y, -0.15),
        new Vector3(x, y, -0.6),
        new Vector3(x + 0.1, y + 0.06, -1.1),
        new Vector3(x * 0.8 + 0.9, y - 0.35, -2.2),
        new Vector3(x * 0.7 + 2.4, FLOOR + 1.2 + row * 0.16, -3.2 - i * 0.05),
        new Vector3(x * 0.7 + 4.8, FLOOR + 0.2 + row * 0.16, -3.2 - i * 0.13),
        new Vector3(x * 0.7 + 11, FLOOR + 0.12 + row * 0.16, -1.2 - i * 0.18),
        new Vector3(x * 0.7 + 34, FLOOR + 0.12 + row * 0.16, 3 - i * 0.18),
      ]);
      group.add(
        new Mesh(
          new TubeGeometry(curve, 140, 0.082, 12),
          (i + row) % 3 === 1 ? coral : materials.sleeve,
        ),
      );
    }
  }
  return group;
}
