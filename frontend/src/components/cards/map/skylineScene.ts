import {
  AdditiveBlending, BufferAttribute, CanvasTexture, Color, DirectionalLight, Group, HemisphereLight, LatheGeometry,
  Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NeutralToneMapping, OrthographicCamera, PCFShadowMap, Plane,
  PlaneGeometry, PMREMGenerator, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { glowColor, type MapLayout, type MapProps } from './layout';

/** How steeply the city is looked down on. */
const PITCH = (50 * Math.PI) / 180;
const FAR = 4000;

/**
 * Where things stand, in screen pixels. The camera has no perspective, so rows stay level,
 * columns stay straight under their cards, and equal towers look equal wherever they are.
 */
export interface Stage {
  /** Middle of a row on the ground. */
  rowY: (row: number) => number;
  columnX: (at: number) => number;
  rowHeight: number;
  /** The tallest tower, as seen. */
  tall: number;
  radius: number;
}

export function stageFor({ height, left, small, columnWidth, artWidth }: Omit<MapLayout, 'width' | 'scrolls'>, rows: number): Stage {
  const cards = artWidth / 1.586 + (small ? 14 : 20);
  // Towers stay about a row tall, so one never hides the best card in the row behind
  const rowHeight = (height - cards) / (rows + 1.05);
  const tall = rowHeight * 0.95;
  return {
    rowY: (row) => cards + tall + (row + 0.4) * rowHeight,
    columnX: (at) => left + (at + 0.5) * columnWidth,
    rowHeight,
    tall,
    radius: Math.min(columnWidth * 0.36, rowHeight * 0.4, 17),
  };
}

export type SceneProps = Pick<MapProps, 'columns' | 'rows' | 'pointed' | 'max' | 'layout'> & { stage: Stage; dark: boolean };

interface Tower {
  body: Mesh<LatheGeometry, MeshPhysicalMaterial>;
  glow: Mesh<PlaneGeometry, MeshBasicMaterial>;
  /** Heights as seen on screen. */
  height: number;
  targetHeight: number;
  targetColor: Color;
  light: number;
  targetLight: number;
  row: number;
  cardId: string;
}

export const keyOf = (category: string, cardId: string) => `${category}/${cardId}`;

/** On-screen height of a tower. One that has stepped aside is a disc on the ground. */
const DISC = 2;
export const towerHeight = (percent: number, max: number, stage: Stage) => (percent / max) * stage.tall;

/** The row at a point, going by where towers are headed, so it holds still while they move. */
export function skylineRowAt(x: number, y: number, { columns, rows, pointed, max, stage }: Omit<SceneProps, 'dark' | 'layout'>) {
  const chosen = pointed && 'category' in pointed ? pointed.category : null;
  // Front to back, since nearer towers cover farther ones
  for (let index = rows.length - 1; index >= 0; index -= 1) {
    const row = rows[index];
    if (chosen && chosen !== row.category) continue;
    const base = stage.rowY(index);
    const hit = columns.some(({ card, at }) => {
      if (!chosen && !row.winners.includes(card.id)) return false;
      const height = towerHeight(row.percents.get(card.id) ?? 0, max, stage);
      return Math.abs(x - stage.columnX(at)) < stage.radius && y < base + stage.radius * 0.7 && y > base - height - stage.radius * 0.7;
    });
    if (hit) return index;
  }
  return rows.findIndex((_, index) => Math.abs(y - stage.rowY(index)) <= stage.rowHeight / 2);
}

function softSpot(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ink = canvas.getContext('2d')!;
  const fade = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, 'rgba(255,255,255,1)');
  fade.addColorStop(0.35, 'rgba(255,255,255,0.4)');
  fade.addColorStop(0.7, 'rgba(255,255,255,0.08)');
  fade.addColorStop(1, 'rgba(255,255,255,0)');
  ink.fillStyle = fade;
  ink.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

/** Draws the skyline. It only runs while something is moving. */
export function createSkyline(
  canvas: HTMLCanvasElement,
  /** Called on every frame with where each tower is across the map, and how high its top is. */
  onFrame: (placeOf: (key: string) => { x: number; top: number } | null) => void
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, FAR * 2);
  const pmrem = new PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = room.texture;
  pmrem.dispose();

  const sky = new HemisphereLight('#ffffff', '#20242e', 1);
  const sun = new DirectionalLight('#ffffff', 1.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.radius = 5;
  sun.shadow.bias = -0.0008;
  sun.shadow.normalBias = 0.6;

  const shadow = new ShadowMaterial();
  const ground = new Mesh(new PlaneGeometry(1, 1), shadow);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  const city = new Group();
  scene.add(sky, sun, sun.target, ground, city);

  const spot = softSpot();
  // Towers slide up through the ground, which keeps their edges true at every height
  const aboveGround = [new Plane(new Vector3(0, 1, 0), 0)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const towers = new Map<string, Tower>();
  let body: LatheGeometry | null = null;
  let pool: PlaneGeometry | null = null;
  let shape = '';
  let length = 0;
  let props: SceneProps | null = null;
  let frame = 0;
  let last = 0;

  /** Screen y to depth along the ground, and seen height to true height. */
  const toZ = (y: number) => y / Math.sin(PITCH);
  const toHeight = (seen: number) => seen / Math.cos(PITCH);

  const clear = () => {
    towers.forEach((tower) => {
      tower.body.material.dispose();
      tower.glow.material.dispose();
    });
    towers.clear();
    city.clear();
    body?.dispose();
    pool?.dispose();
  };

  const build = ({ stage, columns, rows, layout }: SceneProps) => {
    clear();
    const { radius } = stage;
    const { width, height } = layout;
    renderer.setSize(width, height, false);
    // Screen pixel (x, y) is the ground point (x, 0, toZ(y))
    camera.right = width;
    camera.bottom = -height;
    camera.position.set(0, Math.sin(PITCH) * FAR, Math.cos(PITCH) * FAR);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    const middle = new Vector3(width / 2, 0, toZ(height / 2));
    const reach = Math.hypot(width, toZ(height)) / 2 + 100;
    sun.target.position.copy(middle);
    sun.position.copy(middle).add(new Vector3(-0.55, 1, 0.42).multiplyScalar(1200));
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 100, far: 3000 });
    sun.shadow.camera.updateProjectionMatrix();
    ground.scale.set(width * 1.2, toZ(height) * 1.2, 1);
    ground.position.copy(middle);

    // A cylinder with a softly rounded rim
    length = toHeight(stage.tall) + 40;
    const rim = radius * 0.22;
    const outline = [new Vector2(0.001, 0), new Vector2(radius, 0), new Vector2(radius, length - rim)];
    for (let i = 1; i <= 8; i += 1) {
      const turn = (i / 8) * (Math.PI / 2);
      outline.push(new Vector2(radius - rim + Math.cos(turn) * rim, length - rim + Math.sin(turn) * rim));
    }
    outline.push(new Vector2(0.001, length));
    body = new LatheGeometry(outline, 56);
    // Brightest at the top, fading toward the ground
    const positions = body.getAttribute('position');
    const shades = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i += 1) {
      const down = Math.max(0, length - rim - positions.getY(i)) / toHeight(stage.tall);
      shades.fill(down === 0 ? 1.25 : 0.6 * (1 - 0.72 * Math.min(1, down)), i * 3, i * 3 + 3);
    }
    body.setAttribute('color', new BufferAttribute(shades, 3));
    pool = new PlaneGeometry(radius * 7.5, radius * 7.5);

    rows.forEach((row, index) => columns.forEach(({ card, at }) => {
      const material = new MeshPhysicalMaterial({
        vertexColors: true, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.35, clippingPlanes: aboveGround,
      });
      // The light inside fades toward the ground along with the colour
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <emissivemap_fragment>', 'totalEmissiveRadiance *= vColor.rgb;'
        );
      };
      const mesh = new Mesh(body!, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      const glow = new Mesh(pool!, new MeshBasicMaterial({
        map: spot, transparent: true, depthWrite: false, opacity: 0, blending: AdditiveBlending,
      }));
      glow.rotation.x = -Math.PI / 2;
      mesh.position.set(stage.columnX(at), 0, toZ(stage.rowY(index)));
      glow.position.set(stage.columnX(at), 0.5, toZ(stage.rowY(index)));
      city.add(mesh, glow);
      towers.set(keyOf(row.category, card.id), {
        body: mesh, glow, height: 0, targetHeight: 0, targetColor: new Color(), light: 0, targetLight: 0, row: index, cardId: card.id,
      });
    }));
  };

  const draw = (now: number) => {
    frame = 0;
    if (!props) return;
    const { stage, columns, dark } = props;
    const seconds = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    const ease = reduced.matches ? 1 : 1 - Math.exp(-seconds * 12);
    const follow = reduced.matches ? 1 : 1 - Math.exp(-seconds * 40);
    let moving = false;
    const toward = (from: number, to: number, by: number, close: number) => {
      if (Math.abs(to - from) < close) return to;
      moving = true;
      return from + (to - from) * by;
    };
    const placed = new Map(columns.map((column) => [column.card.id, column]));
    towers.forEach((tower) => {
      const column = placed.get(tower.cardId);
      if (!column) return;
      const { material, position } = tower.body;
      position.x = toward(position.x, stage.columnX(column.at), column.dragged ? follow : ease, 0.2);
      tower.height = toward(tower.height, tower.targetHeight, ease, 0.1);
      tower.light = toward(tower.light, tower.targetLight, ease, 0.004);
      position.y = toHeight(tower.height) - length;
      const { r, g, b } = tower.targetColor;
      material.color.setRGB(
        toward(material.color.r, r, ease, 0.004), toward(material.color.g, g, ease, 0.004), toward(material.color.b, b, ease, 0.004)
      );
      material.emissive.copy(material.color).multiplyScalar(tower.light * (dark ? 0.6 : 0.3));
      tower.glow.position.x = position.x;
      tower.glow.material.color.copy(material.color);
      tower.glow.material.opacity = tower.light * 0.6;
      tower.glow.visible = dark && tower.light > 0.01;
    });
    renderer.render(scene, camera);
    onFrame((key) => {
      const tower = towers.get(key);
      return tower ? { x: tower.body.position.x, top: stage.rowY(tower.row) - tower.height } : null;
    });
    if (moving) frame = requestAnimationFrame(draw);
    else last = 0;
  };

  return {
    update(next: SceneProps) {
      const { stage, columns, rows, pointed, dark, layout, max } = next;
      props = next;
      const key = [
        layout.width, layout.height, layout.columnWidth, rows.map((row) => row.category), columns.map(({ card }) => card.id),
      ].join();
      if (key !== shape) {
        shape = key;
        build(next);
      }
      shadow.opacity = dark ? 0.4 : 0.14;
      sky.intensity = dark ? 0.7 : 2.2;
      sun.intensity = dark ? 1.4 : 1.8;
      scene.environmentIntensity = dark ? 0.25 : 0.6;
      const quiet = new Color(dark ? '#3a4050' : '#c3c9d6');
      const names = new Map(columns.map(({ card }) => [card.id, card.name]));
      towers.forEach((tower) => {
        const row = rows[tower.row];
        const wins = row.winners.includes(tower.cardId);
        const active = pointed !== null
          && ('category' in pointed ? pointed.category === row.category : pointed.cardId === tower.cardId);
        const aside = pointed !== null && !active;
        const color = new Color(glowColor(names.get(tower.cardId) ?? '', dark));
        tower.targetHeight = aside || (!pointed && !wins) ? DISC : towerHeight(row.percents.get(tower.cardId) ?? 0, max, stage);
        tower.targetColor = wins && !aside ? color : quiet.clone().lerp(color, active ? 0.5 : aside ? 0.04 : 0.1);
        tower.targetLight = wins && !aside ? 1 : 0;
      });
      if (!frame) frame = requestAnimationFrame(draw);
    },
    dispose() {
      cancelAnimationFrame(frame);
      clear();
      [ground.geometry, shadow, spot, room].forEach((item) => item.dispose());
      renderer.dispose();
    },
  };
}
