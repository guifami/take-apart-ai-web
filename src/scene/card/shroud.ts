import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Shape,
  TorusGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { BOARD } from '../layout';
import { Materials } from '../materials';
import { painted } from '../textures';
import { FAN_RADIUS } from './fans';

export const FAN_X = 2.42;

const outline = (length: number, depth: number, cut: number): Shape => {
  const x = length / 2;
  const z = depth / 2;
  const shape = new Shape();
  shape.moveTo(-x + cut, -z);
  shape.lineTo(x - cut * 1.9, -z);
  shape.lineTo(x, -z + cut * 1.3);
  shape.lineTo(x, z - cut);
  shape.lineTo(x - cut, z);
  shape.lineTo(-x + cut * 1.9, z);
  shape.lineTo(-x, z - cut * 1.3);
  shape.lineTo(-x, -z + cut);
  shape.closePath();
  return shape;
};

const circle = (x: number, radius: number): Path =>
  new Path().absarc(x, 0, radius, 0, Math.PI * 2, true);

/** The metal frame with two round openings. It only protects and looks good. */
export function makeShroud(materials: Materials): Group {
  const group = new Group();
  const length = BOARD.length + 0.3;
  const depth = BOARD.depth + 0.15;

  const face = outline(length, depth, 0.42);
  face.holes.push(circle(-FAN_X, FAN_RADIUS + 0.12), circle(FAN_X, FAN_RADIUS + 0.12));
  const plate = new Mesh(
    new ExtrudeGeometry(face, {
      depth: 0.12,
      bevelEnabled: true,
      bevelSize: 0.05,
      bevelThickness: 0.05,
      bevelSegments: 5,
      curveSegments: 96,
    }),
    materials.aluminium,
  );
  plate.rotation.x = Math.PI / 2;
  plate.position.y = 0.17;

  // A dark ring inside each opening.
  for (const x of [-FAN_X, FAN_X]) {
    const ring = new Shape().absarc(0, 0, FAN_RADIUS + 0.16, 0, Math.PI * 2);
    ring.holes.push(circle(0, FAN_RADIUS + 0.06));
    const wall = new Mesh(
      new ExtrudeGeometry(ring, { depth: 0.62, bevelEnabled: false, curveSegments: 96 }),
      materials.plastic,
    );
    wall.rotation.x = Math.PI / 2;
    wall.position.set(x, 0.1, 0);
    // The line of light around each fan. It does nothing for the AI, but every card has one.
    const led = new Mesh(new TorusGeometry(FAN_RADIUS + 0.1, 0.022, 12, 160), materials.led);
    led.rotation.x = Math.PI / 2;
    led.position.set(x, 0.19, 0);
    group.add(wall, led);
  }

  // Rails along both sides, with the fins showing under them.
  for (const side of [-1, 1]) {
    const rail = new Mesh(
      new RoundedBoxGeometry(length - 0.9, 0.34, 0.16, 4, 0.05),
      materials.aluminium,
    );
    rail.position.set(0, -0.12, side * (depth / 2 - 0.1));
    group.add(rail);
    for (const x of [-4.1, -0.9, 0.9, 4.1]) {
      const leg = new Mesh(new RoundedBoxGeometry(0.5, 0.95, 0.1, 3, 0.03), materials.anodized);
      leg.position.set(x, -0.62, side * (depth / 2 - 0.12));
      group.add(leg);
    }
  }
  const text = new Mesh(
    new PlaneGeometry(3.6, 0.22),
    new MeshStandardMaterial({
      map: painted(1440, 88, (pen) => {
        pen.fillStyle = '#24262a';
        pen.font = '800 70px "Hubot Sans Variable", sans-serif';
        pen.textBaseline = 'middle';
        pen.fillText('115.584 NÚMEROS PENSANDO', 6, 48);
      }),
      transparent: true,
      roughness: 0.5,
      metalness: 0.4,
    }),
  );
  text.position.set(-2.45, -0.11, depth / 2 - 0.015);
  group.add(text);

  // The bridge between the fans and its screws.
  const bridge = new Mesh(new RoundedBoxGeometry(0.62, 0.1, 2.3, 4, 0.04), materials.anodized);
  bridge.position.y = 0.19;
  group.add(plate, bridge);
  for (const [x, z] of [
    [-4.75, -1.8],
    [4.6, 1.85],
    [-4.6, 1.8],
    [4.7, -1.65],
    [0, -0.95],
    [0, 0.95],
  ]) {
    group.add(screw(materials, x, x === 0 ? 0.24 : 0.22, z));
  }
  return group;
}

export function screw(
  materials: Materials,
  x: number,
  y: number,
  z: number,
  radius = 0.085,
): Group {
  const group = new Group();
  const head = new Mesh(new CylinderGeometry(radius, radius * 1.08, 0.045, 32), materials.polished);
  const socket = new Mesh(
    new CylinderGeometry(radius * 0.52, radius * 0.52, 0.05, 6),
    materials.plastic,
  );
  socket.position.y = 0.002;
  group.add(head, socket);
  group.position.set(x, y, z);
  return group;
}

/** The plate that closes the back of the card. */
export function makeBackplate(materials: Materials): Group {
  const group = new Group();
  const shape = outline(BOARD.length + 0.1, BOARD.depth + 0.02, 0.3);
  for (let i = 0; i < 9; i++) {
    const slot = new Path();
    const x = 2.1 + i * 0.28;
    slot.moveTo(x, -1.2);
    slot.lineTo(x + 0.12, -1.2);
    slot.lineTo(x + 0.12 - 0.5, 1.2);
    slot.lineTo(x - 0.5, 1.2);
    slot.closePath();
    shape.holes.push(slot);
  }
  const plate = new Mesh(
    new ExtrudeGeometry(shape, {
      depth: 0.06,
      bevelEnabled: true,
      bevelSize: 0.02,
      bevelThickness: 0.02,
      bevelSegments: 3,
    }),
    materials.anodized,
  );
  plate.rotation.x = Math.PI / 2;
  group.add(plate);
  return group;
}
