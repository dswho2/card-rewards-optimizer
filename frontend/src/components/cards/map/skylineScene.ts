import {
  Color, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial,
  NeutralToneMapping, OrthographicCamera, PCFShadowMap, Plane, PMREMGenerator, Scene, Shape, Vector3, WebGLRenderer,
  type BufferGeometry,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { glowColor, type MapProps } from './layout';
import { barHeight, FILL, TILE, type Point, type Stage } from './stage';

export type SceneProps = Pick<MapProps, 'columns' | 'rows' | 'pointed' | 'max'> & { stage: Stage; dark: boolean };

interface Bar {
  mesh: Mesh<BufferGeometry, MeshPhysicalMaterial>;
  height: number;
  targetHeight: number;
  targetColor: Color;
  light: number;
  targetLight: number;
  row: number;
  cardId: string;
}

export const keyOf = (category: string, cardId: string) => `${category}/${cardId}`;

/** A flat plate with rounded corners and a soft edge, its top at y = 0. */
function plate(width: number, depth: number, thickness: number, corner: number, bevel: number) {
  const [w, d] = [width / 2 - bevel, depth / 2 - bevel];
  const r = Math.max(1, corner - bevel);
  const shape = new Shape();
  shape.moveTo(-w + r, -d);
  shape.lineTo(w - r, -d);
  shape.absarc(w - r, -d + r, r, -Math.PI / 2, 0, false);
  shape.lineTo(w, d - r);
  shape.absarc(w - r, d - r, r, 0, Math.PI / 2, false);
  shape.lineTo(-w + r, d);
  shape.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI, false);
  shape.lineTo(-w, -d + r);
  shape.absarc(-w + r, -d + r, r, Math.PI, Math.PI * 1.5, false);
  const geometry = new ExtrudeGeometry(shape, {
    depth: thickness - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 16,
  });
  geometry.rotateX(Math.PI / 2);
  geometry.translate(0, -bevel, 0);
  return geometry;
}

/** Draws the 3D chart. It only runs while something is moving. */
export function createSkyline(
  canvas: HTMLCanvasElement,
  /** Called on every frame with where the middle of each bar's top is on screen. */
  onFrame: (topOf: (key: string) => Point | null) => void
) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.localClippingEnabled = true;

  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 0, -1, 1, 6000);
  const pmrem = new PMREMGenerator(renderer);
  const room = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = room.texture;
  pmrem.dispose();

  const sky = new HemisphereLight('#ffffff', '#2a2f3b', 1);
  const sun = new DirectionalLight('#ffffff', 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.5;
  const slabMaterial = new MeshPhysicalMaterial({ roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5 });
  const stripMaterial = new MeshStandardMaterial({ roughness: 0.6, transparent: true, opacity: 0 });
  const city = new Group();
  scene.add(sky, sun, city);

  // Bars slide up through the slab, which keeps their edges true at every height
  const aboveSlab = [new Plane(new Vector3(0, 1, 0), 0)];
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const bars = new Map<string, Bar>();
  let geometries: BufferGeometry[] = [];
  let strip: Mesh | null = null;
  let length = 0;
  let shape = '';
  let props: SceneProps | null = null;
  let frame = 0;
  let last = 0;

  const clear = () => {
    bars.forEach(({ mesh }) => mesh.material.dispose());
    bars.clear();
    city.clear();
    geometries.forEach((geometry) => geometry.dispose());
  };

  const build = ({ stage, columns, rows }: SceneProps) => {
    clear();
    const { width, height, origin, turn, pitch, cell, slab } = stage;
    renderer.setSize(width, height, false);
    Object.assign(camera, { left: -origin.x, right: width - origin.x, top: origin.y, bottom: origin.y - height });
    camera.position.set(Math.cos(pitch) * Math.sin(turn), Math.sin(pitch), Math.cos(pitch) * Math.cos(turn)).multiplyScalar(3000);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    const reach = Math.hypot(slab.width, slab.depth) / 2 + stage.tall;
    sun.position.set(-0.62, 1.25, 0.5).normalize().multiplyScalar(2000);
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 500, far: 3500 });
    sun.shadow.camera.updateProjectionMatrix();

    const side = cell * FILL;
    length = stage.tall + cell;
    const box = new RoundedBoxGeometry(side, length, side, 5, cell * 0.075);
    const base = plate(slab.width, slab.depth, slab.thickness, cell * 0.34, cell * 0.05);
    const lane = plate(slab.width - cell * 0.1, cell, 2, cell * 0.2, 0.5);
    geometries = [box, base, lane];

    const slabMesh = new Mesh(base, slabMaterial);
    slabMesh.receiveShadow = true;
    strip = new Mesh(lane, stripMaterial);
    strip.position.y = 0.6;
    strip.receiveShadow = true;
    city.add(slabMesh, strip);

    rows.forEach((row, index) => columns.forEach(({ card, at }) => {
      const material = new MeshPhysicalMaterial({
        roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.4, clippingPlanes: aboveSlab, clipShadows: true,
      });
      // Bars darken toward the slab, where neighbours keep the light out
      material.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader
          .replace('#include <common>', '#include <common>\nvarying float vUp;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = (modelMatrix * vec4(position, 1.0)).y;');
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying float vUp;')
          .replace(
            '#include <color_fragment>',
            `#include <color_fragment>\ndiffuseColor.rgb *= mix(0.5, 1.0, smoothstep(0.0, ${(cell * 0.9).toFixed(1)}, vUp + ${(cell * 0.2).toFixed(1)}));`
          );
      };
      const mesh = new Mesh(box, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.position.set(stage.columnX(at), -length, stage.rowZ(index));
      city.add(mesh);
      bars.set(keyOf(row.category, card.id), {
        mesh, height: 0, targetHeight: 0, targetColor: new Color(), light: 0, targetLight: 0, row: index, cardId: card.id,
      });
    }));
  };

  const draw = (now: number) => {
    frame = 0;
    if (!props) return;
    const { stage, columns, rows, pointed } = props;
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
    bars.forEach((bar) => {
      const column = placed.get(bar.cardId);
      if (!column) return;
      const { material, position } = bar.mesh;
      position.x = toward(position.x, stage.columnX(column.at), column.dragged ? follow : ease, 0.2);
      bar.height = toward(bar.height, bar.targetHeight, ease, 0.1);
      bar.light = toward(bar.light, bar.targetLight, ease, 0.004);
      position.y = bar.height - length / 2;
      const { r, g, b } = bar.targetColor;
      material.color.setRGB(
        toward(material.color.r, r, ease, 0.004), toward(material.color.g, g, ease, 0.004), toward(material.color.b, b, ease, 0.004)
      );
      material.emissive.copy(material.color).multiplyScalar(bar.light);
    });
    const active = rows.findIndex((row) => pointed && 'category' in pointed && row.category === pointed.category);
    if (strip) {
      const z = active >= 0 ? stage.rowZ(active) : strip.position.z;
      strip.position.z = stripMaterial.opacity < 0.02 ? z : toward(strip.position.z, z, ease, 0.2);
      stripMaterial.opacity = toward(stripMaterial.opacity, active >= 0 ? 1 : 0, ease, 0.01);
      strip.visible = stripMaterial.opacity > 0;
    }
    renderer.render(scene, camera);
    onFrame((key) => {
      const bar = bars.get(key);
      return bar ? stage.project(bar.mesh.position.x, bar.height, bar.mesh.position.z) : null;
    });
    if (moving) frame = requestAnimationFrame(draw);
    else last = 0;
  };

  return {
    update(next: SceneProps) {
      const { stage, columns, rows, pointed, dark, max } = next;
      props = next;
      const key = [stage.width, stage.height, stage.cell, rows.map((r) => r.category), columns.map(({ card }) => card.id)].join();
      if (key !== shape) {
        shape = key;
        build(next);
      }
      slabMaterial.color.set(dark ? '#262b36' : '#e3e7ee');
      stripMaterial.color.set(dark ? '#4a5266' : '#ffffff');
      sky.intensity = dark ? 0.9 : 1.7;
      sun.intensity = dark ? 2.2 : 2;
      scene.environmentIntensity = dark ? 0.35 : 0.6;
      const quiet = new Color(dark ? '#414a5d' : '#c5ccd9');
      const names = new Map(columns.map(({ card }) => [card.id, card.name]));
      bars.forEach((bar) => {
        const row = rows[bar.row];
        const wins = row.winners.includes(bar.cardId);
        const active = pointed !== null
          && ('category' in pointed ? pointed.category === row.category : pointed.cardId === bar.cardId);
        const aside = pointed !== null && !active;
        const color = new Color(glowColor(names.get(bar.cardId) ?? '', dark));
        bar.targetHeight = aside ? TILE * stage.cell : barHeight(row.percents.get(bar.cardId) ?? 0, max, stage);
        bar.targetColor = wins && !aside ? color : active ? quiet.clone().lerp(color, 0.5) : quiet;
        bar.targetLight = wins && !aside ? (dark ? 0.16 : 0.05) : 0;
      });
      if (!frame) frame = requestAnimationFrame(draw);
    },
    dispose() {
      cancelAnimationFrame(frame);
      clear();
      [slabMaterial, stripMaterial, room].forEach((item) => item.dispose());
      renderer.dispose();
    },
  };
}
