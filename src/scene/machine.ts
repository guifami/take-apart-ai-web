import {
  Box3,
  Euler,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  Vector3,
} from 'three';
import { MEMORIES as MEMORY_IDS, PARTS, PartId, Place, isMemory } from '../app/domain/parts';
import { makeRotor } from './card/fans';
import { makeHeatsink } from './card/heatsink';
import { makeBoard, makeCable, makeChip, makeMemory, makePower } from './card/electronics';
import { FAN_X, makeBackplate, makeShroud } from './card/shroud';
import { CHIP, FLOOR, MEMORIES, PHASES } from './layout';
import { Materials } from './materials';

interface Node {
  group: Group;
  /** Where it sits when the card is closed. */
  home: Vector3;
  /** How far it goes up when the card is open. */
  lift: number;
  /** The order of the layers: to see one, everything above it has to leave. */
  layer: number;
  /** Where it lies after being pulled out. */
  floor: Vector3;
  turn: Euler;
  /** Its middle, seen from its own origin. */
  middle: Vector3;
  /** From 0, in place, to 1, on the floor. */
  gone: number;
  raised: number;
  shake: number;
}

const REST = 0.04;

/** The card as a machine: each part knows how to leave and how to come back. */
export class Machine {
  readonly group = new Group();
  readonly cores: Mesh<never, MeshBasicMaterial>[];
  readonly heat: MeshBasicMaterial;
  readonly leds: MeshStandardMaterial;
  private readonly rotors: Group[] = [];
  private readonly nodes = new Map<PartId, Node>();
  private readonly back: Group;
  private open = 0;
  private spin = 0;

  constructor(materials: Materials) {
    this.group.add(makeBoard(materials));
    this.back = makeBackplate(materials);
    this.group.add(this.back);

    const chip = makeChip(materials);
    this.cores = chip.cores as unknown as Mesh<never, MeshBasicMaterial>[];
    this.heat = chip.heat;
    this.add(
      'chip',
      chip.group,
      [CHIP.x, REST, CHIP.z],
      0.75,
      1,
      [4.6, FLOOR + 0.02, 3.6],
      [0, 0.5, 0],
    );
    MEMORY_IDS.forEach((id, i) => {
      const spot = MEMORIES[i];
      const memory = makeMemory(materials, i);
      memory.children.forEach((child) => {
        child.rotation.y = spot.turned && child.rotation.x === 0 ? Math.PI / 2 : 0;
        child.rotation.z = spot.turned && child.rotation.x !== 0 ? Math.PI / 2 : 0;
      });
      this.add(
        id,
        memory,
        [spot.x, REST, spot.z],
        0.5,
        1,
        [-5 + i * 1.04, FLOOR + 0.02, 3.5 + ((i * 7) % 3) * 0.3],
        [0, ((i * 5) % 7) * 0.2 - 0.6, 0],
      );
    });
    this.add(
      'power',
      makePower(materials, PHASES.slice(4)),
      [0, REST, 0],
      0.5,
      1,
      [7, FLOOR + 0.02, 2.4],
      [0, -0.5, 0],
    );
    this.add(
      'cable',
      makeCable(materials),
      [2.6, REST, -1.98],
      0,
      0,
      [4.2, FLOOR + 1.5, -4.6],
      [0, -0.3, 0.12],
    );
    this.add(
      'heatsink',
      makeHeatsink(materials),
      [0, 0.24, 0],
      1.75,
      2,
      [-7, FLOOR + 0.12, -4.6],
      [0, 1.15, 0],
    );
    const fans = new Group();
    for (const x of [-FAN_X, FAN_X]) {
      const rotor = makeRotor(materials);
      rotor.position.x = x;
      this.rotors.push(rotor);
      fans.add(rotor);
    }
    this.add('fans', fans, [0, 1.8, 0], 2.7, 3, [1.4, FLOOR + 0.22, -5.6], [0, 0.2, 0]);
    this.leds = materials.led;
    this.add(
      'shroud',
      makeShroud(materials),
      [0, 1.92, 0],
      3.7,
      4,
      [-1.4, FLOOR + 2.2, -8.6],
      [1.22, 0, 0],
    );

    this.group.traverse((object: Object3D) => {
      if (object instanceof Mesh && !(object.material instanceof MeshBasicMaterial)) {
        object.castShadow = object.receiveShadow = true;
      }
    });
  }

  private add(
    id: PartId,
    group: Group,
    home: number[],
    lift: number,
    layer: number,
    floor: number[],
    turn: number[],
  ): void {
    const middle =
      id === 'cable'
        ? new Vector3(0, 0.2, 0)
        : new Box3().setFromObject(group).getCenter(new Vector3());
    group.traverse((object) => (object.userData['part'] = id));
    this.nodes.set(id, {
      group,
      home: new Vector3(...home),
      lift,
      layer,
      floor: new Vector3(...floor),
      turn: new Euler(...(turn as [number, number, number])),
      middle,
      gone: 0,
      raised: 0,
      shake: 0,
    });
    this.group.add(group);
  }

  /** The middle of a part, in the world. */
  middle(place: Place, into: Vector3): Vector3 {
    const node = place === 'board' ? undefined : this.nodes.get(place);
    return node ? node.group.localToWorld(into.copy(node.middle)) : into.set(0, 0, 0);
  }

  /** Makes a part tremble while it is being pulled. */
  strain(id: PartId, amount: number): void {
    this.nodes.get(id)!.shake = amount;
  }

  move(
    time: number,
    delta: number,
    ease: (speed: number) => number,
    state: { removed: ReadonlySet<PartId>; focus: Place | null; open: number; wind: number },
  ): void {
    const { removed, focus } = state;
    this.open += (state.open - this.open) * ease(4);
    this.back.position.y = -0.12 - this.open * 1.15;

    const inspected =
      focus === null ? undefined : focus === 'board' ? 0 : this.nodes.get(focus)!.layer;
    for (const id of PARTS) {
      const node = this.nodes.get(id)!;
      const out = removed.has(id) ? 1 : 0;
      node.gone += (out - node.gone) * ease(out ? 3.4 : 4.2);
      // The parts above the one being inspected go up, out of the photograph.
      const covers = inspected !== undefined && node.layer > inspected && !out ? 1 : 0;
      node.raised += (covers - node.raised) * ease(3.6);

      const g = Math.abs(node.gone - out) < 0.0005 ? (node.gone = out) : node.gone;
      const inspectLift = focus === id || (inspected === 1 && node.layer === 1) ? 0.12 : 0;
      const height =
        node.home.y +
        node.lift * this.open * (inspected !== undefined && node.layer <= 1 ? 0.25 : 1) +
        inspectLift +
        node.raised * (9 + node.layer * 1.6);
      // Leaves upwards and only then goes to the side, in an arc.
      const aside = g * g * (3 - 2 * g);
      const arc = Math.sin(g * Math.PI) * (node.layer === 0 ? 0.3 : 2.2);
      const { position, rotation } = node.group;
      position.set(
        node.home.x + (node.floor.x - node.home.x) * aside,
        height + (node.floor.y - height) * aside + arc,
        node.home.z + (node.floor.z - node.home.z) * aside,
      );
      if (id === 'power') {
        position.x -= node.middle.x * aside;
        position.z -= node.middle.z * aside;
      }
      rotation.set(node.turn.x * aside, node.turn.y * aside, node.turn.z * aside);
      if (node.shake > 0) {
        position.y += node.shake * 0.5;
        rotation.z += Math.sin(time * 60) * 0.012 * node.shake * (isMemory(id) ? 3 : 1);
        node.shake = Math.max(0, node.shake - delta * 4);
      }
    }
    this.spin += state.wind * delta * 11;
    this.rotors.forEach((rotor, i) => (rotor.rotation.y = -this.spin * (i ? 1 : -1) * -1 + i));
  }
}
