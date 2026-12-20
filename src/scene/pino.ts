import {
  CanvasTexture,
  CapsuleGeometry,
  CylinderGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  SRGBColorSpace,
  SphereGeometry,
  Texture,
  TorusGeometry,
  Vector2,
} from 'three';
import type { Mood } from '../app/domain/mood';
import { Materials } from './materials';
import { painted } from './textures';

const LIGHT = '#7df3ff';

/** The eyes and the mouth, drawn on the visor as on a small screen. */
class Face {
  private readonly canvas = document.createElement('canvas');
  readonly texture: CanvasTexture;
  private drawn = '';

  constructor() {
    this.canvas.width = 512;
    this.canvas.height = 320;
    this.texture = new CanvasTexture(this.canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  draw(mood: Mood, open: number, lookX: number, lookY: number, mouth: number): void {
    const key = [
      mood,
      open.toFixed(1),
      lookX.toFixed(2),
      lookY.toFixed(2),
      mouth.toFixed(1),
    ].join();
    if (key === this.drawn) {
      return;
    }
    this.drawn = key;
    const pen = this.canvas.getContext('2d')!;
    pen.clearRect(0, 0, 512, 320);
    pen.fillStyle = '#05070c';
    pen.fillRect(0, 0, 512, 320);
    pen.fillStyle = pen.strokeStyle = mood === 'alarmed' ? '#ff9b6b' : LIGHT;
    pen.shadowColor = pen.fillStyle;
    pen.shadowBlur = 22;
    pen.lineWidth = 17;
    pen.lineCap = 'round';
    const x = lookX * 34;
    const y = lookY * 22;
    for (const side of [-1, 1]) {
      const cx = 256 + side * 88 + x;
      const cy = 138 + y;
      pen.beginPath();
      if (mood === 'happy' && open > 0.5) {
        pen.arc(cx, cy + 18, 36, Math.PI * 1.08, Math.PI * 1.92);
        pen.stroke();
      } else if (mood === 'asleep' || open < 0.15) {
        pen.moveTo(cx - 32, cy + 8);
        pen.lineTo(cx + 32, cy + 8);
        pen.stroke();
      } else {
        const wide = mood === 'alarmed' ? 1.22 : mood === 'curious' && side === 1 ? 1.16 : 1;
        pen.ellipse(cx, cy, 31 * wide, 43 * wide * open, 0, 0, Math.PI * 2);
        pen.fill();
        pen.shadowBlur = 0;
        pen.fillStyle = '#ffffff';
        pen.beginPath();
        pen.arc(cx + 10, cy - 16 * open, 9, 0, 7);
        pen.fill();
        pen.fillStyle = mood === 'alarmed' ? '#ff9b6b' : LIGHT;
        pen.shadowBlur = 22;
        if (mood === 'sad' || mood === 'alarmed') {
          pen.beginPath();
          pen.moveTo(cx - side * 34, cy - 74);
          pen.lineTo(cx + side * 30, cy - 56);
          pen.lineWidth = 12;
          pen.stroke();
          pen.lineWidth = 17;
        }
      }
    }
    const mx = 256 + x * 1.1;
    const my = 226 + y * 0.8;
    pen.lineWidth = 12;
    pen.beginPath();
    if (mouth > 0.12) {
      pen.ellipse(mx, my, 20 - mouth * 4, 5 + mouth * 17, 0, 0, Math.PI * 2);
      pen.fill();
    } else if (mood === 'sad' || mood === 'alarmed') {
      pen.arc(mx, my + 22, 22, Math.PI * 1.2, Math.PI * 1.8);
      pen.stroke();
    } else if (mood === 'asleep') {
      pen.arc(mx, my, 8, 0, 7);
      pen.stroke();
    } else {
      pen.arc(mx, my - 14, 23, Math.PI * 0.2, Math.PI * 0.8);
      pen.stroke();
    }
    // Pink cheeks.
    pen.shadowBlur = 0;
    pen.fillStyle = 'rgba(255, 110, 120, 0.55)';
    for (const side of [-1, 1]) {
      pen.beginPath();
      pen.ellipse(256 + side * 166 + x * 0.6, 206 + y * 0.6, 24, 13, 0, 0, 7);
      pen.fill();
    }
    this.texture.needsUpdate = true;
  }
}

/** Pino, the robot who explains the card. About two units tall, floating. */
export class Pino {
  readonly group = new Group();
  private readonly body = new Group();
  private readonly head = new Group();
  private readonly arms: Group[] = [];
  private readonly face = new Face();
  private readonly bulb: MeshStandardMaterial;
  private readonly antenna = new Group();
  private readonly lookNow = new Vector2();
  private blinkAt = 2;
  private hop = 0;

  constructor(materials: Materials) {
    const shell = new MeshPhysicalMaterial({
      color: '#e9e6df',
      roughness: 0.34,
      clearcoat: 0.8,
      clearcoatRoughness: 0.12,
    });
    const coral = new MeshPhysicalMaterial({
      color: '#ff5a3c',
      roughness: 0.3,
      clearcoat: 0.8,
      clearcoatRoughness: 0.15,
    });
    const dark = new MeshPhysicalMaterial({ color: '#1a1b20', roughness: 0.35, clearcoat: 0.5 });

    const skull = new Mesh(new SphereGeometry(0.78, 64, 48), shell);
    skull.scale.set(1.16, 0.95, 0.98);
    // The visor is a slice of a slightly larger sphere, so the screen is curved like the head.
    const visor = new Mesh(
      slice(0.8),
      new MeshPhysicalMaterial({
        color: '#05070c',
        emissive: '#ffffff',
        emissiveMap: this.face.texture,
        emissiveIntensity: 1.25,
        roughness: 0.16,
        envMapIntensity: 0.35,
        clearcoat: 0.3,
        clearcoatRoughness: 0.1,
        alphaMap: rounded(0.07),
        alphaTest: 0.5,
        alphaToCoverage: true,
      }),
    );
    visor.scale.set(1.16, 0.95, 0.992);
    const rubber = new Mesh(
      slice(0.792),
      new MeshPhysicalMaterial({
        color: '#2a2b31',
        roughness: 0.5,
        alphaMap: rounded(0.02),
        alphaTest: 0.5,
        alphaToCoverage: true,
      }),
    );
    rubber.scale.copy(visor.scale);
    this.head.add(skull, visor, rubber);
    for (const side of [-1, 1]) {
      const ear = new Mesh(new CylinderGeometry(0.25, 0.28, 0.14, 48), coral);
      ear.rotation.z = Math.PI / 2;
      ear.position.set(side * 0.9, 0, 0);
      const cap = new Mesh(new SphereGeometry(0.15, 32, 24), shell);
      cap.scale.x = 0.45;
      cap.position.set(side * 0.97, 0, 0);
      this.head.add(ear, cap);
    }
    // The antenna is a row of golden pins, like the ones of a chip. That is where the name comes from.
    const socket = new Mesh(new CylinderGeometry(0.17, 0.2, 0.08, 40), dark);
    this.antenna.add(socket);
    for (const [x, tall] of [
      [-0.09, 0.2],
      [0, 0.34],
      [0.09, 0.2],
    ]) {
      const pin = new Mesh(new CapsuleGeometry(0.026, tall, 6, 14), materials.gold);
      pin.position.set(x, 0.04 + tall / 2, 0);
      this.antenna.add(pin);
    }
    this.bulb = new MeshStandardMaterial({
      color: '#ffa51f',
      emissive: '#ff8a00',
      emissiveIntensity: 0.6,
      roughness: 0.3,
    });
    const tip = new Mesh(new SphereGeometry(0.062, 24, 18), this.bulb);
    tip.position.y = 0.42;
    this.antenna.add(tip);
    this.antenna.position.y = 0.73;
    this.head.add(this.antenna);
    this.head.position.y = 0.62;

    const belly = new Mesh(
      new LatheGeometry(
        Array.from({ length: 33 }, (_, i) => {
          const t = (i / 32) * Math.PI;
          return new Vector2(
            Math.max(0.0001, Math.sin(t) ** 0.8 * (0.47 + 0.09 * Math.cos(t))),
            -Math.cos(t) * 0.46,
          );
        }),
        64,
      ),
      shell,
    );
    belly.position.y = -0.5;
    const collar = new Mesh(new TorusGeometry(0.27, 0.055, 16, 64), coral);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = -0.11;
    const badge = new Mesh(new CylinderGeometry(0.13, 0.13, 0.03, 40), this.bulb);
    badge.rotation.x = Math.PI / 2 - 0.12;
    badge.position.set(0, -0.42, 0.475);
    this.body.add(belly, collar, badge);

    for (const side of [-1, 1]) {
      const arm = new Group();
      const upper = new Mesh(new CapsuleGeometry(0.1, 0.26, 8, 24), shell);
      upper.position.y = -0.18;
      const hand = new Mesh(new SphereGeometry(0.135, 32, 24), coral);
      hand.position.y = -0.42;
      arm.add(upper, hand);
      arm.position.set(side * 0.43, -0.3, 0.04);
      arm.rotation.z = side * 0.5;
      this.arms.push(arm);
      this.body.add(arm);
    }
    const jet = new Mesh(new CylinderGeometry(0.16, 0.1, 0.1, 40), dark);
    jet.position.y = -0.97;
    const flame = new Mesh(
      new SphereGeometry(0.085, 24, 18),
      new MeshBasicMaterial({ color: LIGHT }),
    );
    flame.position.y = -1.03;
    flame.scale.y = 0.6;
    this.body.add(jet, flame);

    // Nobody sees it, but it catches the clicks that would pass between the head and the body.
    const touch = new Mesh(
      new CapsuleGeometry(0.5, 1.2, 4, 16),
      new MeshBasicMaterial({ visible: false }),
    );
    this.group.add(this.body, this.head, touch);
    this.group.traverse((object: Object3D) => {
      object.castShadow = object instanceof Mesh;
      object.userData['pino'] = true;
    });
  }

  /** A small jump, for when somebody touches the robot. */
  jump(): void {
    this.hop = 1;
  }

  /**
   * @param look where the eyes go, from -1 to 1 in both directions
   * @param point the direction of the arm that points, or null with the arms at rest
   */
  move(
    time: number,
    delta: number,
    mood: Mood,
    talking: boolean,
    look: Vector2,
    point: Vector2 | null,
    calm: boolean,
  ): void {
    const ease = 1 - Math.exp(-delta * 8);
    this.lookNow.lerp(look, ease);
    this.hop = Math.max(0, this.hop - delta * 1.6);
    const bob = calm ? 0 : Math.sin(time * 1.9) * 0.07;
    const jump = Math.sin(this.hop * Math.PI) * 0.45;
    this.body.position.y = bob + jump;
    this.head.position.y = 0.62 + jump + (calm ? 0 : Math.sin(time * 1.9 - 0.35) * 0.08);
    const nervous = mood === 'alarmed' && !calm ? Math.sin(time * 34) * 0.025 : 0;
    this.head.rotation.set(
      this.lookNow.y * 0.3 + (mood === 'sad' ? 0.2 : mood === 'asleep' ? 0.32 : 0),
      this.lookNow.x * 0.55 + nervous,
      (mood === 'curious' ? -0.2 : 0) + (calm ? 0 : Math.sin(time * 0.8) * 0.035),
    );
    this.body.rotation.y = this.lookNow.x * 0.25;
    this.body.rotation.z = calm ? 0 : Math.sin(time * 1.1) * 0.04;
    this.antenna.rotation.z = calm ? 0 : Math.sin(time * 5) * 0.03 + this.hop * 0.3;
    this.bulb.emissiveIntensity =
      mood === 'asleep' ? 0 : 0.7 + (talking ? Math.sin(time * 16) * 0.5 : 0);

    if (time > this.blinkAt + 0.16) {
      this.blinkAt = time + 1.6 + ((time * 7.3) % 2.8);
    }
    const open = time > this.blinkAt ? Math.abs((time - this.blinkAt) / 0.08 - 1) : 1;
    const mouth = talking ? Math.abs(Math.sin(time * 11) * Math.sin(time * 4.3 + 1)) : 0;
    this.face.draw(mood, Math.min(1, open), this.lookNow.x, this.lookNow.y, mouth);

    this.arms.forEach((arm, i) => {
      const side = i ? 1 : -1;
      let z = side * (0.62 + (calm ? 0 : Math.sin(time * 1.9 + i) * 0.08));
      let x = 0;
      if (point && Math.sign(point.x || 1) === side) {
        z = Math.atan2(point.x, -point.y);
        x = -0.35;
      } else if (mood === 'alarmed') {
        z = side * 2.5 + (calm ? 0 : Math.sin(time * 22 + i) * 0.2);
      } else if (mood === 'happy' && talking) {
        z = side * (1.9 + (calm ? 0 : Math.sin(time * 9) * 0.35)) * (i ? 1 : 0.35);
      }
      arm.rotation.z += (z - arm.rotation.z) * ease;
      arm.rotation.x += (x - arm.rotation.x) * ease;
    });
  }
}

const slice = (radius: number): SphereGeometry =>
  new SphereGeometry(radius, 96, 64, Math.PI / 2 - 1, 2, Math.PI / 2 - 0.6, 1.2);

/** A rectangle with very round corners, to cut the screen. */
const rounded = (margin: number): Texture =>
  painted(
    512,
    320,
    (pen) => {
      pen.fillStyle = '#000000';
      pen.fillRect(0, 0, 512, 320);
      pen.fillStyle = '#ffffff';
      pen.beginPath();
      pen.roundRect(
        512 * margin,
        320 * margin * 1.3,
        512 * (1 - 2 * margin),
        320 * (1 - 2.6 * margin),
        128,
      );
      pen.fill();
    },
    false,
  );
