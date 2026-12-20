import {
  AdditiveBlending,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  HalfFloatType,
  NeutralToneMapping,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Points,
  PointsMaterial,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { PartId, Place, isMemory, memoryId } from '../app/domain/parts';
import type { Frame, Scene as Show, SceneEvents, SceneState } from '../app/ports/theater';
import { CHIP, MEMORIES } from './layout';
import { Machine } from './machine';
import { makeMaterials } from './materials';
import { Pino } from './pino';
import { Studio } from './studio';
import { postcard } from './postcard';
import { glow } from './textures';

interface View {
  radius: number;
  turn: number;
  tilt: number;
}

const HOME: View = { radius: 25, turn: -0.36, tilt: 0.98 };
const VIEWS: Record<string, View> = {
  board: { radius: 19, turn: -0.15, tilt: 0.62 },
  shroud: { radius: 21, turn: -0.3, tilt: 0.95 },
  fans: { radius: 19, turn: -0.3, tilt: 0.75 },
  heatsink: { radius: 17, turn: -0.62, tilt: 1.02 },
  power: { radius: 9.5, turn: 0.5, tilt: 0.88 },
  chip: { radius: 8.5, turn: -0.35, tilt: 0.74 },
  memory: { radius: 7.5, turn: -0.4, tilt: 0.8 },
  cable: { radius: 13, turn: 0.75, tilt: 1 },
};
const PULSES = 16;
/** From the jet to the antenna, with some air around. */
const PINO_HEIGHT = 3;
const PULL_DISTANCE = 90;

export class Stage implements Show {
  private readonly renderer: WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly bloom: UnrealBloomPass;
  private readonly occlusion: GTAOPass | null = null;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(26, 1, 0.5, 160);
  private readonly studio: Studio;
  private readonly machine: Machine;
  private readonly pino: Pino;
  private readonly pulses: Points<BufferGeometry, PointsMaterial>;
  private readonly smoke: Points<BufferGeometry, PointsMaterial>;
  private readonly ray = new Raycaster();
  private readonly pointer = new Vector2(0, 0);
  private readonly target = new Vector3(0, 0.6, 0);
  private readonly view: View = { ...HOME };
  private readonly wanted: View = { ...HOME };
  private readonly pinoPlace = new Vector2();
  private readonly aborter = new AbortController();
  private readonly resize: ResizeObserver;
  private frame: Frame = { left: 0, top: 0, right: 0, bottom: 0, perch: { x: 0, y: 0, height: 1 } };
  private width = 1;
  private height = 1;
  private light = 1;
  private wind = 0;
  private time = 0;
  private last = 0;
  private landed = false;
  private visible = true;
  private slow = 0;
  private sharpness: number;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private state: SceneState,
    private readonly events: SceneEvents,
  ) {
    const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 800;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
    });
    this.sharpness = Math.min(devicePixelRatio, phone ? 2 : 1.75);
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFShadowMap;

    const materials = makeMaterials();
    this.studio = new Studio(this.scene, this.renderer, phone ? 1024 : 2048);
    this.machine = new Machine(materials);
    this.pino = new Pino(materials);
    const light = glow();
    this.pulses = cloud(
      MEMORIES.length * PULSES,
      new PointsMaterial({
        map: light,
        color: new Color('#ff8d4a').multiplyScalar(2),
        size: 0.3,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        opacity: 0.9,
      }),
    );
    this.smoke = cloud(
      26,
      new PointsMaterial({
        map: light,
        color: '#6d6468',
        size: 2.2,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      }),
    );
    this.scene.add(this.machine.group, this.pino.group, this.pulses, this.smoke);

    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    if (!phone) {
      this.occlusion = new GTAOPass(this.scene, this.camera);
      this.occlusion.updateGtaoMaterial({
        radius: 0.55,
        distanceExponent: 1.4,
        thickness: 1.2,
        scale: 1.15,
        samples: 12,
      });
      this.composer.addPass(this.occlusion);
    }
    this.bloom = new UnrealBloomPass(new Vector2(256, 256), 0, 0.55, 0.75);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.listen();
    this.resize = new ResizeObserver(() => this.fit());
    this.resize.observe(canvas);
    this.fit();
    this.renderer.setAnimationLoop((now: number) => this.draw(now));
  }

  update(state: SceneState): void {
    if (state.focus !== this.state.focus) {
      const view =
        state.focus === null ? HOME : VIEWS[isMemory(state.focus) ? 'memory' : state.focus];
      Object.assign(this.wanted, view);
      // After many turns by hand, goes back by the shortest way.
      const circle = Math.PI * 2;
      this.view.turn -= Math.round((this.view.turn - view.turn) / circle) * circle;
    }
    this.state = state;
  }

  /** Tells which part of the screen is free, so that the card stays in the middle of it. */
  setFrame(frame: Frame): void {
    this.frame = frame;
    this.fit();
  }

  /** A square picture of this moment, with what the AI wrote. */
  async photograph(story: string): Promise<Blob> {
    const { frame } = this;
    const side = 1200;
    this.frame = {
      left: 0,
      top: 130,
      right: 60,
      bottom: 330,
      perch: { x: 1010, y: 240, height: 330 },
    };
    this.resizeTo(side, side, 1);
    this.compose(0, () => 1);
    const picture = postcard(this.canvas, side, story, this.state);
    this.frame = frame;
    this.renderer.setPixelRatio(this.sharpness);
    this.fit();
    this.compose(0, () => 1);
    return new Promise((resolve, reject) =>
      picture.toBlob(
        (blob) => (blob ? resolve(blob) : reject(new Error('No picture'))),
        'image/png',
      ),
    );
  }

  dispose(): void {
    this.renderer.setAnimationLoop(null);
    this.aborter.abort();
    this.resize.disconnect();
    this.composer.dispose();
    this.renderer.dispose();
  }

  private fit(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (clientWidth && clientHeight) {
      this.resizeTo(clientWidth, clientHeight, this.sharpness);
    }
  }

  private resizeTo(width: number, height: number, sharpness: number): void {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(sharpness);
    this.renderer.setSize(width, height, false);
    this.composer.setPixelRatio(sharpness);
    this.composer.setSize(width, height);
    this.camera.aspect = width / height;
    const { left, right, top, bottom } = this.frame;
    this.camera.setViewOffset(width, height, (right - left) / 2, (bottom - top) / 2, width, height);
  }

  /** How far the camera has to be for the card to fit in the free space. */
  private distance(): number {
    const { left, right, top, bottom } = this.frame;
    const freeWidth = Math.max(200, this.width - left - right);
    const freeHeight = Math.max(160, this.height - top - bottom);
    return Math.max((0.7 * this.height) / freeHeight, (1.04 * this.height) / freeWidth);
  }

  private listen(): void {
    const { signal } = this.aborter;
    const touches = new Map<number, Vector2>();
    let moved = 0;
    let pulled: PartId | null = null;
    let up = 0;
    let pinch = 0;

    const aim = (event: PointerEvent) => {
      const box = this.canvas.getBoundingClientRect();
      this.pointer.set(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2,
      );
    };
    this.canvas.addEventListener(
      'pointerdown',
      (event) => {
        aim(event);
        this.canvas.setPointerCapture(event.pointerId);
        touches.set(event.pointerId, new Vector2(event.clientX, event.clientY));
        moved = up = pinch = 0;
        const hit = this.hit();
        pulled =
          hit !== null &&
          hit !== 'pino' &&
          hit !== 'board' &&
          hit === this.state.focus &&
          !this.state.removed.has(hit)
            ? hit
            : null;
      },
      { signal },
    );
    addEventListener(
      'pointermove',
      (event) => {
        aim(event);
        const before = touches.get(event.pointerId);
        if (!before) {
          if (event.target === this.canvas) {
            this.canvas.style.cursor = this.hit() ? 'pointer' : 'grab';
          }
          return;
        }
        const dx = event.clientX - before.x;
        const dy = event.clientY - before.y;
        before.set(event.clientX, event.clientY);
        moved += Math.abs(dx) + Math.abs(dy);
        if (touches.size === 2) {
          const [a, b] = [...touches.values()];
          const distance = a.distanceTo(b);
          if (pinch) {
            this.zoom(pinch / distance);
          }
          pinch = distance;
        } else if (pulled) {
          up = Math.max(0, up - dy);
          this.machine.strain(pulled, Math.min(1, up / PULL_DISTANCE));
          if (up > PULL_DISTANCE) {
            this.events.pull(pulled);
            pulled = null;
          }
        } else {
          this.wanted.turn -= dx * 0.006;
          this.wanted.tilt = Math.min(1.5, Math.max(0.12, this.wanted.tilt - dy * 0.005));
        }
      },
      { signal },
    );
    const release = (event: PointerEvent) => {
      if (touches.delete(event.pointerId) && event.type === 'pointerup' && moved < 8) {
        aim(event);
        const hit = this.hit();
        if (hit === 'pino') {
          this.pino.jump();
          this.events.poke();
        } else {
          this.events.pick(hit);
        }
      }
      pulled = null;
    };
    addEventListener('pointerup', release, { signal });
    addEventListener('pointercancel', release, { signal });
    this.canvas.addEventListener(
      'wheel',
      (event) => {
        event.preventDefault();
        this.zoom(Math.exp(event.deltaY * 0.0012));
      },
      { signal, passive: false },
    );
    document.addEventListener('visibilitychange', () => (this.visible = !document.hidden), {
      signal,
    });
  }

  private zoom(by: number): void {
    this.wanted.radius = Math.min(34, Math.max(5, this.wanted.radius * by));
  }

  private hit(): Place | 'pino' | null {
    this.ray.setFromCamera(this.pointer, this.camera);
    const [first] = this.ray.intersectObjects([this.pino.group, this.machine.group], true);
    let object: Object3D | null = first?.object ?? null;
    if (object?.userData['pino']) {
      return 'pino';
    }
    while (object) {
      if (object.userData['part']) {
        return object.userData['part'] as PartId;
      }
      if (object === this.machine.group) {
        return 'board';
      }
      object = object.parent;
    }
    return null;
  }

  private draw(now: number): void {
    const delta = Math.min(0.05, (now - this.last) / 1000);
    this.slow += ((now - this.last > 34 ? 1 : 0) - this.slow) * 0.02;
    this.last = now;
    if (!this.visible) {
      return;
    }
    this.time += delta;
    this.lighten();
    this.compose(delta, (speed) => (this.state.calm ? 1 : 1 - Math.exp(-delta * speed)));
  }

  /** @param ease how much of the way to walk now, from 0 to 1, for something that moves at this speed */
  private compose(delta: number, ease: (speed: number) => number): void {
    const { state, time, machine } = this;

    this.light += ((state.dark ? 0 : 1) - this.light) * ease(3);
    this.studio.light(this.light);
    this.bloom.strength = (1 - this.light) * 0.42;
    this.bloom.enabled = this.light < 0.97;
    machine.leds.emissiveIntensity = state.clock > 0 ? 0.5 + state.clock * (1 - this.light) * 6 : 0;
    this.wind += (state.wind - this.wind) * ease(1.1);
    machine.move(time, delta, ease, { ...state, wind: state.calm ? 0 : this.wind });

    this.aimCamera(ease);
    this.glowCores(ease(7));
    this.movePulses(time);
    this.moveSmoke(delta);
    this.movePino(time, delta, ease);
    this.composer.render(delta);
  }

  /** On a slow computer, gives up the costly shadows first and the sharpness later. */
  private lighten(): void {
    if (this.slow < 0.75 || this.time < 4) {
      return;
    }
    this.slow = 0;
    this.time = 0;
    if (this.occlusion?.enabled) {
      this.occlusion.enabled = false;
    } else if (this.sharpness > 1) {
      this.sharpness = Math.max(1, this.sharpness * 0.75);
      this.fit();
    }
  }

  private aimCamera(ease: (speed: number) => number): void {
    const { focus, open, removed } = this.state;
    const spread = removed.size > 0 ? 1 : 0;
    const wanted = new Vector3(0, 0.45 + open * 1.5 - spread * 1.6, 0);
    if (focus !== null && focus !== 'board') {
      this.machine.middle(focus, wanted);
    }
    this.target.lerp(wanted, ease(3.2));
    this.view.turn += (this.wanted.turn - this.view.turn) * ease(5);
    this.view.tilt += (this.wanted.tilt - this.view.tilt) * ease(5);
    const wide = focus === null ? 1 + open * 0.16 + spread * 0.26 : 1;
    this.view.radius +=
      (this.wanted.radius * wide * this.distance() - this.view.radius) * ease(3.4);
    const { radius, turn, tilt } = this.view;
    const sway = this.state.calm ? 0 : Math.sin(this.time * 0.25) * 0.03;
    this.camera.position.set(
      this.target.x + radius * Math.sin(tilt) * Math.sin(turn + sway),
      this.target.y + radius * Math.cos(tilt),
      this.target.z + radius * Math.sin(tilt) * Math.cos(turn + sway),
    );
    this.camera.lookAt(this.target);
    this.studio.face(turn);
    this.camera.updateMatrixWorld();
  }

  private glowCores(ease: number): void {
    const { heads, clock, heat, removed } = this.state;
    const alive = clock > 0 && !removed.has('chip');
    this.machine.cores.forEach(({ material }, i) => {
      const flicker = this.state.calm ? 1 : 0.75 + 0.25 * Math.sin(this.time * (5 + i) + i * 2);
      const strength = alive
        ? (0.1 + 0.5 * (heads[i] ?? 0)) * flicker * (1.35 - this.light * 0.5)
        : 0;
      material.opacity += (strength - material.opacity) * ease;
    });
    const hot = removed.has('chip') ? 0 : Math.max(0, heat - 0.7) * 2.6;
    this.machine.heat.opacity += (hot - this.machine.heat.opacity) * ease;
  }

  /** The numbers that leave the memories and go to the chip. */
  private movePulses(time: number): void {
    const { clock, removed, calm, focus, open } = this.state;
    const where = this.pulses.geometry.getAttribute('position');
    const lit = clock > 0 && !removed.has('chip') && !calm;
    const closed = focus === null && open < 0.2 && !removed.has('heatsink');
    const start = new Vector3();
    const end = new Vector3();
    this.machine.middle('chip', end);
    MEMORIES.forEach((memory, m) => {
      const here = lit && !closed && !removed.has(memoryId(m));
      for (let i = 0; i < PULSES; i++) {
        const way = (time * (0.35 + clock * 0.75) + i / PULSES + m * 0.13) % 1;
        const spread = ((i * 7) % PULSES) / PULSES - 0.5;
        start.set(
          memory.x + (memory.turned ? 0.3 : spread * 0.6),
          0.09,
          memory.z + (memory.turned ? spread * 0.6 : -Math.sign(memory.z) * 0.3),
        );
        const goalX = memory.turned
          ? CHIP.x - 0.95
          : CHIP.x + (memory.x - CHIP.x) * 0.62 + spread * 0.5;
        const goalZ = memory.turned
          ? CHIP.z + (memory.z - CHIP.z) * 0.8 + spread * 0.5
          : Math.sign(memory.z) * 0.95;
        where.setXYZ(
          m * PULSES + i,
          start.x + (goalX - start.x) * way,
          here ? 0.09 + way * Math.max(0, end.y - 0.1) : -60,
          start.z + (goalZ - start.z) * way,
        );
      }
    });
    where.needsUpdate = true;
    this.pulses.material.opacity = 0.55 + (1 - this.light) * 0.45;
    this.pulses.material.size = 0.15 + (1 - this.light) * 0.13;
  }

  private moveSmoke(delta: number): void {
    const amount = this.state.calm ? 0 : Math.max(0, this.state.heat - 0.72) * 1.6;
    const { material, geometry } = this.smoke;
    material.opacity += (Math.min(0.34, amount) - material.opacity) * Math.min(1, delta * 2);
    this.smoke.visible = material.opacity > 0.005;
    const where = geometry.getAttribute('position');
    for (let i = 0; i < where.count; i++) {
      let y = where.getY(i) + delta * (0.7 + (i % 5) * 0.16);
      if (y > 6.5 || y < 0.1) {
        y = 0.2 + (i % 7) * 0.1;
        where.setX(i, CHIP.x + Math.sin(i * 12.9) * 0.9);
        where.setZ(i, Math.cos(i * 7.7) * 0.8);
      }
      where.setXYZ(
        i,
        where.getX(i) + Math.sin(this.time * 0.8 + i) * delta * 0.25,
        y,
        where.getZ(i),
      );
    }
    where.needsUpdate = true;
  }

  /** Pino lives on the screen, not in the room: wherever the camera goes, the robot is there. */
  private movePino(time: number, delta: number, ease: (speed: number) => number): void {
    const { width, height } = this;
    const { focus, mood, talking, calm } = this.state;
    const { perch } = this.frame;
    const here = new Vector2((perch.x / width) * 2 - 1, 1 - (perch.y / height) * 2);
    const toPart =
      focus === null ? null : this.machine.middle(focus, new Vector3()).project(this.camera);
    const way = toPart && new Vector2(toPart.x, toPart.y).sub(here);
    if (way) {
      // Leans towards what it is talking about.
      here.addScaledVector(way, 0.07);
    }
    if (!this.landed) {
      this.landed = true;
      // Comes flying from above the stage.
      this.pinoPlace.copy(here).y += calm ? 0 : 1.6;
    }
    this.pinoPlace.lerp(here, ease(5));
    const depth = this.view.radius * 0.6;
    const { group } = this.pino;
    group.position
      .set(this.pinoPlace.x, this.pinoPlace.y, 0.5)
      .unproject(this.camera)
      .sub(this.camera.position)
      .normalize()
      .multiplyScalar(depth)
      .add(this.camera.position);
    const tall = 2 * depth * Math.tan((this.camera.fov * Math.PI) / 360);
    group.scale.setScalar(((perch.height / height) * tall) / PINO_HEIGHT);
    group.quaternion.copy(this.camera.quaternion);

    const look = way ? way.clone() : this.pointer.clone().sub(here);
    look.set(Math.max(-1, Math.min(1, look.x * 1.3)), Math.max(-1, Math.min(1, -look.y * 1.3)));
    const point = way ? way.multiply(new Vector2(width / height, 1)) : null;
    this.pino.move(time, delta, mood, talking, look, point, calm);
  }
}

function cloud(count: number, material: PointsMaterial): Points<BufferGeometry, PointsMaterial> {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}
