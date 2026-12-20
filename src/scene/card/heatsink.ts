import {
  BoxGeometry,
  CatmullRomCurve3,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Shape,
  TubeGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CHIP } from '../layout';
import { Materials } from '../materials';

const FINS = 118;
const LENGTH = 9.3;
const HEIGHT = 1.02;

/** Copper tubes that take the heat from the chip to 118 thin plates of aluminium. */
export function makeHeatsink(materials: Materials): Group {
  const group = new Group();

  const plate = new Shape();
  const z = 2.05;
  plate.moveTo(-z, 0.12);
  plate.lineTo(-z + 0.12, 0);
  plate.lineTo(z - 0.12, 0);
  plate.lineTo(z, 0.12);
  plate.lineTo(z, HEIGHT - 0.2);
  plate.lineTo(z - 0.2, HEIGHT);
  plate.lineTo(0.35, HEIGHT);
  plate.lineTo(0.2, HEIGHT - 0.12);
  plate.lineTo(-0.2, HEIGHT - 0.12);
  plate.lineTo(-0.35, HEIGHT);
  plate.lineTo(-z + 0.2, HEIGHT);
  plate.lineTo(-z, HEIGHT - 0.2);
  plate.closePath();
  const thin = new ExtrudeGeometry(plate, { depth: 0.012, bevelEnabled: false });
  const fins = new InstancedMesh(thin, materials.fin, FINS);
  // Each plate has a folded edge that keeps the distance to the next one.
  const folds = new InstancedMesh(new BoxGeometry(0.062, 0.012, 1.45), materials.fin, FINS * 2);
  const step = LENGTH / FINS;
  const turned = new Matrix4().makeRotationY(Math.PI / 2);
  for (let i = 0; i < FINS; i++) {
    const x = -LENGTH / 2 + i * step;
    fins.setMatrixAt(i, turned.clone().setPosition(x, 0.2, 0));
    folds.setMatrixAt(i * 2, new Matrix4().setPosition(x + 0.036, 0.2 + HEIGHT - 0.006, -1.1));
    folds.setMatrixAt(i * 2 + 1, new Matrix4().setPosition(x + 0.036, 0.2 + HEIGHT - 0.006, 1.1));
  }
  group.add(fins, folds);

  // Five pipes leave the base, bend and cross all the plates.
  for (let i = 0; i < 5; i++) {
    const side = i - 2;
    const right = i % 2 === 0 ? 1 : -1;
    const spread = side * 0.78;
    const near = side * 0.4;
    const end = LENGTH / 2 + 0.16 + Math.abs(side) * 0.05;
    const curve = new CatmullRomCurve3(
      [
        new Vector3(CHIP.x - right * 1.05, 0.1, near),
        new Vector3(CHIP.x, 0.1, near),
        new Vector3(CHIP.x + right * 1.05, 0.11, near),
        new Vector3(CHIP.x + right * 1.6, 0.2, near + (spread - near) * 0.35),
        new Vector3(CHIP.x + right * 2.2, 0.36, spread),
        new Vector3(right * (end - 0.75), 0.4, spread),
        new Vector3(right * (end - 0.18), 0.45, spread),
        new Vector3(right * end, 0.66, spread),
        new Vector3(right * (end - 0.18), 0.87, spread),
        new Vector3(right * (end - 0.75), 0.92, spread),
        new Vector3(-right * (end - 0.5), 0.92, spread),
        new Vector3(-right * (end - 0.1), 0.92, spread),
      ],
      false,
      'catmullrom',
      0.32,
    );
    group.add(new Mesh(new TubeGeometry(curve, 260, 0.105, 18), materials.copper));
  }

  const base = new Mesh(new RoundedBoxGeometry(2.5, 0.16, 2.3, 4, 0.03), materials.copper);
  base.position.set(CHIP.x, 0.02, 0);
  group.add(base);
  return group;
}
