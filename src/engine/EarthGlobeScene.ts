import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  COUNTRY_BORDER_SEGMENTS,
  REAL_WORLD_COUNTRIES,
  resolveCountryOwnership,
} from '../data/realWorldAtlas';
import {
  GEO_FEATURE_LINES,
  STRATEGIC_CHOKEPOINTS,
} from '../data/worldGeo';
import type { CampaignState, TerritoryState } from '../sim/types';

export interface GlobeHoverInfo {
  territoryId: string | null;
  name?: string;
  ownerName?: string;
  screenX: number;
  screenY: number;
}

const EARTH_RADIUS = 10;

export function latLngToVec3(lat: number, lng: number, radius = EARTH_RADIUS): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return new THREE.Vector3(x, y, z);
}

function getTerritoryLatLng(t: TerritoryState): { lat: number; lng: number } {
  if (t.fictionalXY) {
    const lng = (t.fictionalXY[0] / 1000) * 360 - 180;
    const lat = 90 - (t.fictionalXY[1] / 500) * 180;
    return { lat, lng };
  }
  return { lat: t.lat, lng: t.lng };
}

function createCloudTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Subtle deterministic atmospheric cloud wisps
  let seed = 918273;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 240; i++) {
    const x = rand() * w;
    const y = 30 + rand() * (h - 60);
    const rx = 18 + rand() * 75;
    const ry = 4 + rand() * 16;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, rx);
    grad.addColorStop(0, 'rgba(255,255,255,0.22)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function createEarthTextures(
  campaign: CampaignState,
  isSoftwareGl: boolean,
  maxAnisotropy: number
): {
  albedo: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = isSoftwareGl ? 2048 : 4096;
  const h = isSoftwareGl ? 1024 : 2048;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = w;
  albedoCanvas.height = h;
  const ctx = albedoCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rctx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  const toXY = (lng: number, lat: number): [number, number] => [
    ((lng + 180) / 360) * w,
    ((90 - lat) / 180) * h,
  ];

  // 1. Realistic bathymetric ocean gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, '#102840');
  oceanGrad.addColorStop(0.2, '#0a213b');
  oceanGrad.addColorStop(0.5, '#072442');
  oceanGrad.addColorStop(0.8, '#0a213b');
  oceanGrad.addColorStop(1, '#102840');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  // Specular ocean vs matte land roughness
  rctx.fillStyle = '#404040';
  rctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#141414';
  bctx.fillRect(0, 0, w, h);

  // Subtle lat/lng cartographic graticules
  ctx.strokeStyle = 'rgba(148, 197, 245, 0.08)';
  ctx.lineWidth = 1;
  for (let lng = -150; lng <= 150; lng += 30) {
    const [x] = toXY(lng, 0);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const [, y] = toXY(0, lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  if (campaign.worldMode === 'fictional') {
    for (const t of campaign.territories) {
      ctx.beginPath();
      t.polygon.forEach(([px, py], idx) => {
        const cx = (px / 1000) * w;
        const cy = (py / 500) * h;
        if (idx === 0) ctx.moveTo(cx, cy);
        else ctx.lineTo(cx, cy);
      });
      ctx.closePath();
      ctx.fillStyle = t.ownerId === 'player' ? '#b47824' : '#334d3a';
      ctx.fill();
      ctx.lineWidth = w / 650;
      ctx.strokeStyle = t.ownerId === 'player' ? '#fde047' : '#84b592';
      ctx.stroke();

      rctx.beginPath();
      t.polygon.forEach(([px, py], idx) => {
        const cx = (px / 1000) * w;
        const cy = (py / 500) * h;
        if (idx === 0) rctx.moveTo(cx, cy);
        else rctx.lineTo(cx, cy);
      });
      rctx.closePath();
      rctx.fillStyle = '#dcdcdc';
      rctx.fill();

      bctx.beginPath();
      t.polygon.forEach(([px, py], idx) => {
        const cx = (px / 1000) * w;
        const cy = (py / 500) * h;
        if (idx === 0) bctx.moveTo(cx, cy);
        else bctx.lineTo(cx, cy);
      });
      bctx.closePath();
      bctx.fillStyle = '#8a8a8a';
      bctx.fill();
    }
  } else {
    // Polar caps
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, h - Math.round(h * 0.045), w, Math.round(h * 0.045));
    ctx.fillStyle = 'rgba(203, 213, 225, 0.35)';
    ctx.fillRect(0, 0, w, Math.round(h * 0.025));

    // Biome latitude shading gradient for authentic physical relief under political tint
    const biomeGrad = ctx.createLinearGradient(0, 0, 0, h);
    biomeGrad.addColorStop(0.0, '#9aa8a3');
    biomeGrad.addColorStop(0.22, '#3d5841');
    biomeGrad.addColorStop(0.38, '#7a7554');
    biomeGrad.addColorStop(0.5, '#2b593a');
    biomeGrad.addColorStop(0.66, '#586944');
    biomeGrad.addColorStop(0.86, '#656e62');
    biomeGrad.addColorStop(1.0, '#b5c2cc');

    const territoryById = new Map(campaign.territories.map((t) => [t.id, t]));

    // Draw all 177 Real Natural Earth country polygons with era-accurate sovereign overlays!
    for (const country of REAL_WORLD_COUNTRIES) {
      const own = resolveCountryOwnership(country, campaign, territoryById);

      for (const ring of country.rings) {
        // Coastal shallow shelf glow
        ctx.beginPath();
        ring.forEach(([lng, lat], i) => {
          const [x, y] = toXY(lng, lat);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.lineWidth = w / 340;
        ctx.strokeStyle = 'rgba(34, 150, 190, 0.25)';
        ctx.stroke();

        // Physical terrain base
        ctx.fillStyle = biomeGrad;
        ctx.fill();

        // Political / Historical sovereign tint
        ctx.save();
        ctx.globalAlpha = own.isPlayer ? 0.56 : 0.36;
        ctx.fillStyle = own.fillColor;
        ctx.fill();
        ctx.restore();

        // Roughness & Elevation Bump
        rctx.beginPath();
        bctx.beginPath();
        ring.forEach(([lng, lat], i) => {
          const [x, y] = toXY(lng, lat);
          if (i === 0) {
            rctx.moveTo(x, y);
            bctx.moveTo(x, y);
          } else {
            rctx.lineTo(x, y);
            bctx.lineTo(x, y);
          }
        });
        rctx.closePath();
        rctx.fillStyle = '#dadada';
        rctx.fill();

        bctx.closePath();
        bctx.fillStyle = '#727272';
        bctx.fill();
      }
    }

    // Crisp international borders
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.52)';
    ctx.lineWidth = w / 1600;
    for (const seg of COUNTRY_BORDER_SEGMENTS) {
      ctx.beginPath();
      seg.coords.forEach(([lng, lat], i) => {
        const [x, y] = toXY(lng, lat);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }

    // Physical mountain ridges & major rivers
    for (const feat of GEO_FEATURE_LINES) {
      if (feat.kind === 'sea_lane' || feat.kind === 'desert') continue;
      ctx.beginPath();
      bctx.beginPath();
      feat.coords.forEach(([lng, lat], idx) => {
        const [x, y] = toXY(lng, lat);
        if (idx === 0) {
          ctx.moveTo(x, y);
          bctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
          bctx.lineTo(x, y);
        }
      });
      if (feat.kind === 'mountain') {
        ctx.strokeStyle = 'rgba(178, 170, 158, 0.65)';
        ctx.lineWidth = w / 220;
        ctx.lineCap = 'round';
        ctx.stroke();
        bctx.strokeStyle = '#ececec';
        bctx.lineWidth = w / 180;
        bctx.lineCap = 'round';
        bctx.stroke();
      } else if (feat.kind === 'river') {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = w / 900;
        ctx.stroke();
      }
    }
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.anisotropy = maxAnisotropy;

  return { albedo, roughness, bump };
}

export class EarthGlobeScene {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private controls: OrbitControls;
  private resizeObserver: ResizeObserver;
  private animId: number | null = null;
  private disposed = false;

  private globeMesh: THREE.Mesh;
  private cloudMesh: THREE.Mesh | null = null;
  private atmosphereMesh: THREE.Mesh;
  private markerGroup = new THREE.Group();
  private arcGroup = new THREE.Group();
  private selectionHalo: THREE.Mesh;

  private markerMeshes: THREE.Mesh[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private pointerDownPos = { x: 0, y: 0 };

  private cameraGoalPos: THREE.Vector3 | null = null;
  private lastVisualHash = '';
  private isSoftwareGl = false;

  private onSelectTerritory: (id: string) => void;
  private onHoverTerritory?: (info: GlobeHoverInfo) => void;

  private textures: {
    albedo?: THREE.CanvasTexture;
    roughness?: THREE.CanvasTexture;
    bump?: THREE.CanvasTexture;
    clouds?: THREE.CanvasTexture;
  } = {};
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private clock = new THREE.Clock();

  constructor(
    container: HTMLElement,
    initialCampaign: CampaignState,
    onSelectTerritory: (id: string) => void,
    onHoverTerritory?: (info: GlobeHoverInfo) => void
  ) {
    this.container = container;
    this.onSelectTerritory = onSelectTerritory;
    this.onHoverTerritory = onHoverTerritory;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });

    const gl = this.renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    this.isSoftwareGl = /SwiftShader|llvmpipe|softpipe/i.test(rendererStr);

    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.isSoftwareGl ? 1 : 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#040812');

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 220);
    const home = initialCampaign.territories.find((t) => t.id === initialCampaign.selectedTerritoryId);
    const startCoords = home ? getTerritoryLatLng(home) : initialCampaign.coordinates;
    const startPos = latLngToVec3(startCoords.lat, startCoords.lng, 26);
    this.camera.position.copy(startPos);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.enablePan = false;
    this.controls.minDistance = 11.8;
    this.controls.maxDistance = 46;
    this.controls.rotateSpeed = 0.65;
    this.controls.zoomSpeed = 1.05;

    const sunLight = new THREE.DirectionalLight('#fff5e4', 2.45);
    sunLight.position.set(28, 14, 24);
    this.scene.add(sunLight);

    const hemiLight = new THREE.HemisphereLight('#90b8e8', '#152036', 0.95);
    this.scene.add(hemiLight);

    this.createStarfield();

    const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createEarthTextures(initialCampaign, this.isSoftwareGl, maxAniso);

    const earthGeo = new THREE.SphereGeometry(
      EARTH_RADIUS,
      this.isSoftwareGl ? 48 : 80,
      this.isSoftwareGl ? 36 : 60
    );
    const earthMat = new THREE.MeshStandardMaterial({
      map: this.textures.albedo,
      roughnessMap: this.textures.roughness,
      bumpMap: this.textures.bump,
      bumpScale: 0.14,
      roughness: 0.76,
      metalness: 0.06,
    });
    this.globeMesh = new THREE.Mesh(earthGeo, earthMat);
    this.scene.add(this.globeMesh);

    if (!this.isSoftwareGl) {
      this.textures.clouds = createCloudTexture();
      const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.008, 64, 48);
      const cloudMat = new THREE.MeshStandardMaterial({
        map: this.textures.clouds,
        transparent: true,
        opacity: 0.45,
        depthWrite: false,
        roughness: 0.9,
      });
      this.cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
      this.scene.add(this.cloudMesh);
    }

    const atmoGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.028, 48, 36);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      side: THREE.BackSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.66 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(0.24, 0.62, 0.98, 0.55) * max(0.0, intensity);
        }
      `,
    });
    this.atmosphereMesh = new THREE.Mesh(atmoGeo, atmoMat);
    this.scene.add(this.atmosphereMesh);

    const haloGeo = new THREE.RingGeometry(0.32, 0.48, 32);
    const haloMat = new THREE.MeshBasicMaterial({
      color: '#fbbf24',
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
    });
    this.selectionHalo = new THREE.Mesh(haloGeo, haloMat);
    this.selectionHalo.visible = false;
    this.scene.add(this.selectionHalo);

    this.scene.add(this.markerGroup);
    this.scene.add(this.arcGroup);

    this.syncCampaign(initialCampaign);

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.addEventListener('pointermove', this.handlePointerMove);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.animate();
  }

  private createStarfield() {
    const count = 1100;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = 65 + ((i * 73) % 70);
      const theta = ((i * 137.5) % 360) * (Math.PI / 180);
      const phi = Math.acos(1 - 2 * ((i + 0.5) / count));
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#cbd5e1',
      size: 0.35,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.72,
    });
    this.scene.add(new THREE.Points(geo, mat));
  }

  public syncCampaign(campaign: CampaignState) {
    const warHash = (campaign.wars ?? [])
      .filter((w) => w.active)
      .map((w) => `${w.enemyId}:${(w.alliedEnemyIds ?? []).join(',')}`)
      .join(';');
    const visualHash = `${campaign.worldMode}:${campaign.nationId}:${campaign.year}:${warHash}:` +
      campaign.territories
        .map((t) => `${t.id}:${t.ownerId}:${t.deJureOwnerId}:${t.occupiedBy ?? ''}:${t.capturedByPlayer ? 1 : 0}`)
        .join('|');

    if (this.lastVisualHash !== visualHash) {
      this.lastVisualHash = visualHash;
      const mat = this.globeMesh.material as THREE.MeshStandardMaterial;
      this.textures.albedo?.dispose();
      this.textures.roughness?.dispose();
      this.textures.bump?.dispose();
      const maxAniso = this.isSoftwareGl ? 1 : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      const nextTex = createEarthTextures(campaign, this.isSoftwareGl, maxAniso);
      this.textures.albedo = nextTex.albedo;
      this.textures.roughness = nextTex.roughness;
      this.textures.bump = nextTex.bump;
      mat.map = nextTex.albedo;
      mat.roughnessMap = nextTex.roughness;
      mat.bumpMap = nextTex.bump;
      mat.needsUpdate = true;
    }

    while (this.markerGroup.children.length > 0) {
      const child = this.markerGroup.children[0] as THREE.Mesh;
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material?.dispose();
      this.markerGroup.remove(child);
    }
    while (this.arcGroup.children.length > 0) {
      const child = this.arcGroup.children[0] as THREE.Object3D;
      if (child instanceof THREE.Mesh || child instanceof THREE.Line) {
        child.geometry?.dispose();
        if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
        else child.material?.dispose();
      }
      this.arcGroup.remove(child);
    }
    this.markerMeshes = [];

    const markerGeo = new THREE.SphereGeometry(0.23, 16, 12);
    for (const t of campaign.territories) {
      const { lat, lng } = getTerritoryLatLng(t);
      const pos = latLngToVec3(lat, lng, EARTH_RADIUS + 0.14);
      const isPlayer = t.ownerId === 'player';
      const isSelected = t.id === campaign.selectedTerritoryId;

      const mat = new THREE.MeshStandardMaterial({
        color: isSelected ? '#fde047' : isPlayer ? '#f59e0b' : t.ownerColor,
        emissive: isSelected ? '#f59e0b' : isPlayer ? '#b45309' : '#0f172a',
        emissiveIntensity: isSelected ? 0.95 : isPlayer ? 0.45 : 0.2,
        roughness: 0.35,
        metalness: 0.25,
      });

      const mesh = new THREE.Mesh(markerGeo.clone(), mat);
      mesh.position.copy(pos);
      const scale = isSelected ? 1.45 : isPlayer ? 1.15 : 0.92;
      mesh.scale.setScalar(scale);
      mesh.userData = {
        territoryId: t.id,
        name: `${t.capital} (${t.name})`,
        ownerName: t.occupiedBy ? `${t.ownerName} (Captured)` : t.ownerName,
      };
      this.markerGroup.add(mesh);
      this.markerMeshes.push(mesh);

      if (isSelected) {
        this.selectionHalo.visible = true;
        this.selectionHalo.position.copy(latLngToVec3(lat, lng, EARTH_RADIUS + 0.16));
        this.selectionHalo.lookAt(this.selectionHalo.position.clone().multiplyScalar(2));
      }
    }
    markerGeo.dispose();

    // Subtle maritime chokepoint beacons (keep globe surface uncluttered by default)
    if (campaign.worldMode !== 'fictional') {
      const cpGeo = new THREE.OctahedronGeometry(0.13, 0);
      const cpMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
      for (const cp of STRATEGIC_CHOKEPOINTS) {
        const mesh = new THREE.Mesh(cpGeo, cpMat);
        mesh.position.copy(latLngToVec3(cp.lat, cp.lng, EARTH_RADIUS + 0.12));
        this.markerGroup.add(mesh);
      }
      cpGeo.dispose();
    }

    // 3D WWII-Style Battle Plan Spearheads & Frontline Defense Arcs
    for (const plan of campaign.battlePlans ?? []) {
      const from = campaign.territories.find((t) => t.id === plan.fromTerritoryId);
      const to = campaign.territories.find((t) => t.id === plan.toTerritoryId);
      if (!from || !to) continue;

      const c1 = getTerritoryLatLng(from);
      const c2 = getTerritoryLatLng(to);
      const startV = latLngToVec3(c1.lat, c1.lng, EARTH_RADIUS + 0.18);
      const endV = latLngToVec3(c2.lat, c2.lng, EARTH_RADIUS + 0.22);

      if (plan.type === 'defensive_frontline') {
        const ringGeo = new THREE.RingGeometry(0.45, 0.56, 24);
        const ringMat = new THREE.MeshBasicMaterial({
          color: '#38bdf8',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.85,
        });
        const shieldMesh = new THREE.Mesh(ringGeo, ringMat);
        shieldMesh.position.copy(startV);
        shieldMesh.lookAt(startV.clone().multiplyScalar(2));
        this.arcGroup.add(shieldMesh);
      } else {
        const mid = startV.clone().add(endV).multiplyScalar(0.5).normalize().multiplyScalar(EARTH_RADIUS + 1.45);
        const curve = new THREE.QuadraticBezierCurve3(startV, mid, endV);
        const pts = curve.getPoints(28);
        const lineGeo = new THREE.BufferGeometry().setFromPoints(pts);
        const color = plan.ownerId === 'player' ? '#fb923c' : '#ef4444';
        const lineMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
        this.arcGroup.add(new THREE.Line(lineGeo, lineMat));

        // 3D Spearhead Cone at target
        const coneGeo = new THREE.ConeGeometry(0.22, 0.52, 8);
        const coneMat = new THREE.MeshBasicMaterial({ color });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.copy(endV);
        const prevPt = pts[pts.length - 3] ?? startV;
        cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), endV.clone().sub(prevPt).normalize());
        this.arcGroup.add(cone);
      }
    }
  }

  public focusTerritory(t: TerritoryState) {
    const { lat, lng } = getTerritoryLatLng(t);
    const dist = this.camera.position.length();
    this.cameraGoalPos = latLngToVec3(lat, lng, Math.min(26, Math.max(15, dist)));
  }

  public zoomBy(factor: number) {
    const dist = this.camera.position.length();
    const targetDist = Math.max(11.8, Math.min(46, dist * factor));
    this.cameraGoalPos = this.camera.position.clone().normalize().multiplyScalar(targetDist);
  }

  public resetCamera(t?: TerritoryState) {
    if (t) {
      const { lat, lng } = getTerritoryLatLng(t);
      this.cameraGoalPos = latLngToVec3(lat, lng, 26);
    } else {
      this.cameraGoalPos = this.camera.position.clone().normalize().multiplyScalar(28);
    }
  }

  private handlePointerDown = (e: PointerEvent) => {
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.cameraGoalPos = null;
  };

  private handlePointerUp = (e: PointerEvent) => {
    const dist = Math.hypot(e.clientX - this.pointerDownPos.x, e.clientY - this.pointerDownPos.y);
    if (dist > 6) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.markerMeshes, false);
    if (hits.length > 0) {
      const tid = hits[0].object.userData?.territoryId as string | undefined;
      if (tid) {
        this.onSelectTerritory(tid);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent) => {
    if (!this.onHoverTerritory) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(this.pointer, this.camera);

    const hits = this.raycaster.intersectObjects(this.markerMeshes, false);
    if (hits.length > 0) {
      const ud = hits[0].object.userData;
      this.renderer.domElement.style.cursor = 'pointer';
      this.onHoverTerritory({
        territoryId: ud.territoryId,
        name: ud.name,
        ownerName: ud.ownerName,
        screenX: e.clientX - rect.left,
        screenY: e.clientY - rect.top,
      });
    } else {
      this.renderer.domElement.style.cursor = 'grab';
      this.onHoverTerritory({ territoryId: null, screenX: 0, screenY: 0 });
    }
  };

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private animate = () => {
    if (this.disposed) return;
    this.animId = requestAnimationFrame(this.animate);
    const dt = Math.min(0.05, this.clock.getDelta());

    if (this.cloudMesh) {
      this.cloudMesh.rotation.y += dt * 0.008;
    }

    if (this.cameraGoalPos) {
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, this.cameraGoalPos.x, 5, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, this.cameraGoalPos.y, 5, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, this.cameraGoalPos.z, 5, dt);
      if (this.camera.position.distanceTo(this.cameraGoalPos) < 0.08) {
        this.cameraGoalPos = null;
      }
    }

    if (this.selectionHalo.visible) {
      const pulse = 1 + Math.sin(this.clock.elapsedTime * 3.4) * 0.14;
      this.selectionHalo.scale.setScalar(pulse);
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  public dispose() {
    this.disposed = true;
    if (this.animId !== null) cancelAnimationFrame(this.animId);
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('pointermove', this.handlePointerMove);

    this.controls.dispose();
    this.textures.albedo?.dispose();
    this.textures.roughness?.dispose();
    this.textures.bump?.dispose();
    this.textures.clouds?.dispose();
    this.envRenderTarget?.dispose();
    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
        obj.geometry?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material?.dispose();
      }
    });
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
