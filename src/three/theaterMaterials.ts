import * as THREE from 'three';

export function createBrushedSteelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#5a6575';
    ctx.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y += 2) {
      const shade = 82 + Math.floor(Math.random() * 24);
      ctx.fillStyle = `rgb(${shade}, ${shade + 6}, ${shade + 14})`;
      ctx.fillRect(0, y, 256, 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDeckGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0c1118';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle metallic deck plates
    ctx.strokeStyle = '#1a2433';
    ctx.lineWidth = 3;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Corner bolt marks
    ctx.fillStyle = '#243145';
    for (let x = 10; x < 512; x += 64) {
      for (let y = 10; y < 512; y += 64) {
        ctx.fillRect(x, y, 3, 3);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface TheaterMaterials {
  steel: THREE.MeshPhysicalMaterial;
  darkAlloy: THREE.MeshStandardMaterial;
  bulkhead: THREE.MeshStandardMaterial;
  floor: THREE.MeshStandardMaterial;
  drape: THREE.MeshStandardMaterial;
  skin: THREE.MeshStandardMaterial;
  bone: THREE.MeshStandardMaterial;
  heart: THREE.MeshPhysicalMaterial;
  vessel: THREE.MeshPhysicalMaterial;
  hemorrhage: THREE.MeshPhysicalMaterial;
  galleryGlass: THREE.MeshPhysicalMaterial;
  silhouette: THREE.MeshStandardMaterial;
  lampEmissive: THREE.MeshStandardMaterial;
  screenEmissive: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createTheaterMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): TheaterMaterials {
  const steelTex = createBrushedSteelTexture(maxAnisotropy);
  const deckTex = createDeckGridTexture(maxAnisotropy);

  const steel = new THREE.MeshPhysicalMaterial({
    color: 0xb6c2d1,
    map: steelTex,
    metalness: 0.92,
    roughness: 0.22,
    anisotropy: 0.75,
    clearcoat: 0.25,
  });

  const darkAlloy = new THREE.MeshStandardMaterial({
    color: 0x1a222d,
    metalness: 0.8,
    roughness: 0.38,
  });

  const bulkhead = new THREE.MeshStandardMaterial({
    color: 0x111722,
    metalness: 0.45,
    roughness: 0.65,
  });

  const floor = new THREE.MeshStandardMaterial({
    map: deckTex,
    metalness: 0.55,
    roughness: 0.48,
  });

  const drape = new THREE.MeshStandardMaterial({
    color: 0x0f2730,
    metalness: 0.05,
    roughness: 0.88,
  });

  const skin = new THREE.MeshStandardMaterial({
    color: 0xc29b8b,
    metalness: 0.04,
    roughness: 0.68,
  });

  const bone = new THREE.MeshStandardMaterial({
    color: 0xd8d0c4,
    metalness: 0.06,
    roughness: 0.55,
  });

  const heart = new THREE.MeshPhysicalMaterial({
    color: 0x7c1728,
    emissive: 0x22040a,
    metalness: 0.08,
    roughness: 0.24,
    clearcoat: 0.85,
    clearcoatRoughness: 0.14,
  });

  const vessel = new THREE.MeshPhysicalMaterial({
    color: 0x991b32,
    metalness: 0.05,
    roughness: 0.28,
    clearcoat: 0.7,
  });

  const hemorrhage = new THREE.MeshPhysicalMaterial({
    color: 0x6b0612,
    emissive: 0x1a0003,
    metalness: 0.1,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.88,
  });

  const galleryGlass = new THREE.MeshPhysicalMaterial({
    color: 0x2b4b66,
    metalness: 0.2,
    roughness: 0.08,
    transmission: 0,
    transparent: true,
    opacity: isSoftwareGl ? 0.24 : 0.28,
    ior: 1.5,
    depthWrite: false,
  });

  const silhouette = new THREE.MeshStandardMaterial({
    color: 0x090d14,
    metalness: 0.1,
    roughness: 0.85,
  });

  const lampEmissive = new THREE.MeshStandardMaterial({
    color: 0xe6f8ff,
    emissive: 0xbfefff,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 128;
  const sCtx = screenCanvas.getContext('2d');
  if (sCtx) {
    sCtx.fillStyle = '#060c12';
    sCtx.fillRect(0, 0, 256, 128);
    sCtx.strokeStyle = '#22d3ee';
    sCtx.lineWidth = 3;
    sCtx.beginPath();
    sCtx.moveTo(0, 64);
    sCtx.lineTo(70, 64);
    sCtx.lineTo(84, 24);
    sCtx.lineTo(98, 96);
    sCtx.lineTo(112, 64);
    sCtx.lineTo(256, 64);
    sCtx.stroke();
  }
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screenEmissive = new THREE.MeshBasicMaterial({ map: screenTex });

  return {
    steel,
    darkAlloy,
    bulkhead,
    floor,
    drape,
    skin,
    bone,
    heart,
    vessel,
    hemorrhage,
    galleryGlass,
    silhouette,
    lampEmissive,
    screenEmissive,
    dispose: () => {
      steelTex.dispose();
      deckTex.dispose();
      screenTex.dispose();
      [
        steel,
        darkAlloy,
        bulkhead,
        floor,
        drape,
        skin,
        bone,
        heart,
        vessel,
        hemorrhage,
        galleryGlass,
        silhouette,
        lampEmissive,
        screenEmissive,
      ].forEach((m) => m.dispose());
    },
  };
}
