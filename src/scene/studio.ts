import {
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PMREMGenerator,
  PlaneGeometry,
  Scene,
  SpotLight,
  Texture,
  WebGLRenderer,
} from 'three';
import { FLOOR } from './layout';
import { grain } from './textures';

/** Under these lights it looks like the yellow of the page, #ffc629. */
const PAPER = '#dda800';

/** What the metals reflect: a dark room with big softboxes and a yellow floor. */
function reflections(renderer: WebGLRenderer): Texture {
  const room = new Scene();
  const walls = new Mesh(
    new BoxGeometry(40, 22, 40),
    new MeshBasicMaterial({ color: '#6f6a62', side: BackSide }),
  );
  room.add(walls);
  const panel = (
    color: string,
    strength: number,
    w: number,
    h: number,
    x: number,
    y: number,
    z: number,
  ) => {
    const mesh = new Mesh(
      new PlaneGeometry(w, h),
      new MeshBasicMaterial({ color: new Color(color).multiplyScalar(strength), side: 2 }),
    );
    mesh.position.set(x, y, z);
    mesh.lookAt(0, 0, 0);
    room.add(mesh);
  };
  panel('#ffffff', 9, 15, 9, -3, 10.5, 5);
  panel('#fff3dd', 6, 3, 14, -18, 4, 6);
  panel('#e9f1ff', 5, 3, 14, 18, 4, 2);
  panel('#ffffff', 4, 22, 2.4, 0, 8, -18);
  panel('#17141a', 1, 9, 6, 8, 10.4, -4);
  panel('#17141a', 1, 6, 10, -10, 4, -17);
  panel('#d9a441', 0.55, 40, 40, 0, -10.5, 0);
  const generator = new PMREMGenerator(renderer);
  const { texture } = generator.fromScene(room, 0.02);
  generator.dispose();
  return texture;
}

/** Paper that comes down the wall and becomes the floor without a corner, as in product photographs. */
function backdrop(): BufferGeometry {
  const profile: [number, number][] = [
    [60, FLOOR],
    [0, FLOOR],
    [-9, FLOOR],
  ];
  const radius = 9;
  for (let i = 1; i <= 24; i++) {
    const angle = (i / 24) * (Math.PI / 2);
    profile.push([-9 - Math.sin(angle) * radius, FLOOR + radius - Math.cos(angle) * radius]);
  }
  profile.push([-18, 70]);
  const points: number[] = [];
  const faces: number[] = [];
  profile.forEach(([z, y]) => points.push(-120, y, z, 120, y, z));
  for (let i = 0; i < profile.length - 1; i++) {
    const a = i * 2;
    faces.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
  geometry.setAttribute(
    'uv',
    new Float32BufferAttribute(
      points.flatMap((_, i) =>
        i % 3 === 0 ? [points[i] / 10, (points[i + 2] - points[i + 1]) / 10] : [],
      ),
      2,
    ),
  );
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

export class Studio {
  readonly group = new Group();
  private readonly wall: Mesh;
  private readonly key = new SpotLight('#fff3e2', 1, 0, 0.9, 1, 0);
  private readonly rim = new DirectionalLight('#dfe9ff', 1);
  private readonly sky = new HemisphereLight('#fff4de', '#ffb700', 1);
  private readonly paper = new MeshStandardMaterial({
    color: PAPER,
    roughness: 1,
    envMapIntensity: 0.45,
    bumpMap: grain(8, 110, 150, 3),
    bumpScale: 0.15,
  });

  constructor(
    private readonly scene: Scene,
    renderer: WebGLRenderer,
    shadowSize: number,
  ) {
    scene.environment = reflections(renderer);
    this.wall = new Mesh(backdrop(), this.paper);
    this.wall.receiveShadow = true;
    this.key.position.set(-9, 22, 11);
    this.key.target.position.set(0, 0, 0);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(shadowSize, shadowSize);
    this.key.shadow.camera.near = 8;
    this.key.shadow.camera.far = 48;
    this.key.shadow.bias = -0.0004;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 4;
    this.rim.position.set(12, 7, -12);
    this.group.add(this.wall, this.key, this.key.target, this.rim, this.sky);
    scene.add(this.group);
    this.light(1);
  }

  /** Keeps the paper behind the card, wherever the camera goes. */
  face(turn: number): void {
    this.wall.rotation.y = turn;
  }

  /** From 0, with the lights off, to 1. */
  light(amount: number): void {
    this.key.intensity = 0.22 + 2.32 * amount;
    this.rim.intensity = 0.2 + 0.7 * amount;
    this.sky.intensity = 0.02 + 0.3 * amount;
    this.scene.environmentIntensity = 0.42 + 0.3 * amount;
    this.paper.color.set('#2a1f4a').lerp(new Color(PAPER), amount);
  }
}
