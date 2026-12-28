import * as THREE from 'three';

export interface RcMaterialLibrary {
  carbonAlbedo: THREE.CanvasTexture;
  carbonBump: THREE.CanvasTexture;
  carbonRoughness: THREE.CanvasTexture;
  brushedNormal: THREE.CanvasTexture;
  rubberNormal: THREE.CanvasTexture;
  brakeDiscAlbedo: THREE.CanvasTexture;
  pcbAlbedo: THREE.CanvasTexture;
  decalAlbedo: THREE.CanvasTexture;
  sidepodLiveryAlbedo: THREE.CanvasTexture;
  noseLiveryAlbedo: THREE.CanvasTexture;
  airboxLiveryAlbedo: THREE.CanvasTexture;
  shadowTexture: THREE.CanvasTexture;
  ledGlowTexture: THREE.CanvasTexture;
  carbonMat: THREE.MeshStandardMaterial;
  matteBlackBody: THREE.MeshPhysicalMaterial;
  vermilionBody: THREE.MeshPhysicalMaterial;
  whiteStripe: THREE.MeshPhysicalMaterial;
  sidepodLiveryMat: THREE.MeshPhysicalMaterial;
  noseLiveryMat: THREE.MeshPhysicalMaterial;
  airboxLiveryMat: THREE.MeshPhysicalMaterial;
  decalPanelMat: THREE.MeshPhysicalMaterial;
  rubberSlick: THREE.MeshPhysicalMaterial;
  alloyRim: THREE.MeshStandardMaterial;
  rimLipMat: THREE.MeshStandardMaterial;
  brushedAlu: THREE.MeshStandardMaterial;
  anodizedBronze: THREE.MeshStandardMaterial;
  anodizedDark: THREE.MeshStandardMaterial;
  chromeSteel: THREE.MeshStandardMaterial;
  brassStandoff: THREE.MeshStandardMaterial;
  copperStator: THREE.MeshStandardMaterial;
  pcbMat: THREE.MeshStandardMaterial;
  copperGold: THREE.MeshStandardMaterial;
  batteryWrap: THREE.MeshStandardMaterial;
  strapFabric: THREE.MeshStandardMaterial;
  sensorGlass: THREE.MeshPhysicalMaterial;
  wireBlack: THREE.MeshStandardMaterial;
  wireRed: THREE.MeshStandardMaterial;
  wireBlue: THREE.MeshStandardMaterial;
  wireYellow: THREE.MeshStandardMaterial;
  wireOrange: THREE.MeshStandardMaterial;
  brakeDisc: THREE.MeshStandardMaterial;
  ledGreen: THREE.MeshStandardMaterial;
  ledAmber: THREE.MeshStandardMaterial;
  dataPulseSensor: THREE.MeshStandardMaterial;
  dataPulsePower: THREE.MeshStandardMaterial;
  dataPulseControl: THREE.MeshStandardMaterial;
  sensorCone: THREE.MeshBasicMaterial;
  leaderLineMat: THREE.LineBasicMaterial;
  connectionLineMat: THREE.LineBasicMaterial;
  shadowDiscMat: THREE.MeshBasicMaterial;
  tyreContactShadowMat: THREE.MeshBasicMaterial;
  ledGlowGreenMat: THREE.SpriteMaterial;
  ledGlowAmberMat: THREE.SpriteMaterial;
  setXrayMode: (enabled: boolean) => void;
  setClippingPlanes: (planes: THREE.Plane[]) => void;
  dispose: () => void;
}

function createCarbonTextures(maxAnisotropy: number): {
  albedo: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 256;
  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const ctx = albedoCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const i = (x / cell) | 0;
      const j = (y / cell) | 0;
      // Classic 2x2 diagonal twill weave matching reference plates
      const isWarp = (i + j) % 4 < 2;

      const grad = isWarp
        ? ctx.createLinearGradient(x, y, x + cell, y)
        : ctx.createLinearGradient(x, y, x, y + cell);
      grad.addColorStop(0, '#0e0f12');
      grad.addColorStop(0.5, isWarp ? '#3c4048' : '#262930');
      grad.addColorStop(1, '#0b0c0e');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, cell, cell);

      ctx.strokeStyle = 'rgba(0,0,0,0.52)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

      const bGrad = isWarp
        ? bctx.createLinearGradient(x, y, x + cell, y)
        : bctx.createLinearGradient(x, y, x, y + cell);
      bGrad.addColorStop(0, '#383838');
      bGrad.addColorStop(0.5, '#ededed');
      bGrad.addColorStop(1, '#303030');
      bctx.fillStyle = bGrad;
      bctx.fillRect(x, y, cell, cell);

      // Alternating specular sheen between warp and weft tows
      rctx.fillStyle = isWarp ? '#4d4d4d' : '#7a7a7a';
      rctx.fillRect(x, y, cell, cell);
    }
  }

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(6, 4);
  albedo.anisotropy = maxAnisotropy;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(6, 4);
  bump.anisotropy = maxAnisotropy;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(6, 4);
  roughness.anisotropy = maxAnisotropy;

  return { albedo, bump, roughness };
}

function createBrushedMetalNormal(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const streak = Math.sin(y * 1.7) * 0.16 + Math.sin(y * 4.3) * 0.11 + Math.cos(y * 0.65) * 0.08;
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const micro = Math.sin(x * 0.22 + y * 3.1) * 0.06;
      const nx = Math.max(-1, Math.min(1, micro));
      const ny = Math.max(-1, Math.min(1, streak));
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      img.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const normal = new THREE.CanvasTexture(canvas);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(2, 2);
  normal.anisotropy = maxAnisotropy;
  return normal;
}

function createRubberNormalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);

  // Smooth glossy racing slick rubber with ultra-fine micro-grain (no harsh vertical stripe banding)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const hash = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453;
      const micro = (hash - Math.floor(hash) - 0.5) * 0.14;
      const subtleScuff = Math.sin(x * 0.19 + y * 0.31) * 0.04;
      const mouldSeam = y === 128 ? -0.22 : y === 129 ? -0.08 : 0;
      const nx = Math.max(-1, Math.min(1, micro + subtleScuff));
      const ny = Math.max(-1, Math.min(1, micro + mouldSeam));
      const nz = Math.sqrt(Math.max(0.01, 1 - nx * nx - ny * ny));
      img.data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      img.data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      img.data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const normal = new THREE.CanvasTexture(canvas);
  normal.wrapS = normal.wrapT = THREE.RepeatWrapping;
  normal.repeat.set(3, 1);
  normal.anisotropy = maxAnisotropy;
  return normal;
}

function createBrakeDiscTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#8b9099';
  ctx.fillRect(0, 0, size, size);

  // Radial brushed rotor rings
  for (let r = 36; r < 126; r += 2) {
    const shade = 128 + Math.round(Math.sin(r * 1.4) * 18);
    ctx.strokeStyle = `rgb(${shade}, ${shade + 3}, ${shade + 6})`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Dark anodized inner hat
  ctx.fillStyle = '#2c3037';
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.fill();

  // Cross-drilled ventilation holes (zero text/logos)
  ctx.fillStyle = '#181a1e';
  for (let i = 0; i < 12; i++) {
    const baseAngle = (i / 12) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const r = 68 + k * 18;
      const a = baseAngle + k * 0.1;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Inner hat bolts
  ctx.fillStyle = '#cfd4dc';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createDecalPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  // Subtle geometric racing panel marking (strictly NO brand logos, NO text, NO numbers)
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1b1d21';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#d83218';
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(138, 0);
  ctx.lineTo(256, 0);
  ctx.lineTo(256, h);
  ctx.closePath();
  ctx.fill();

  // Diagonal white racing flash stripe
  ctx.fillStyle = '#f2f2ee';
  ctx.beginPath();
  ctx.moveTo(92, h);
  ctx.lineTo(192, 0);
  ctx.lineTo(212, 0);
  ctx.lineTo(112, h);
  ctx.closePath();
  ctx.fill();

  // Tiny technical hash marks (non-alphanumeric)
  ctx.fillStyle = 'rgba(242,242,238,0.6)';
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(24 + i * 11, 20, 6, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createSidepodLiveryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  // Exact UV livery for lofted coke-bottle sidepods (u=0 front -> u=1 rear, v wraps superellipse):
  // Matte black intake & front shoulder -> crisp straight diagonal white `/` slash -> bold vermilion rear haunch.
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const black: [number, number, number] = [17, 19, 22];
  const white: [number, number, number] = [242, 242, 238];
  const red: [number, number, number] = [184, 34, 13];

  for (let py = 0; py < h; py++) {
    const v = py / h;
    // With flipY = false: yNorm = +1 at top crown (v=0.25), -1 at bottom floor edge (v=0.75)
    const yNorm = Math.sin(v * Math.PI * 2);
    // Clean straight `/` diagonal split sweeping rearward-upward along entire flank (Plate 02)
    const uSplit = 0.45 + yNorm * 0.145;
    const stripeHalf = 0.017;

    for (let px = 0; px < w; px++) {
      const u = px / w;
      const idx = (py * w + px) * 4;
      let rgb = black;
      if (Math.abs(u - uSplit) <= stripeHalf) {
        rgb = white;
      } else if (u > uSplit + stripeHalf) {
        rgb = red;
      }
      img.data[idx] = rgb[0];
      img.data[idx + 1] = rgb[1];
      img.data[idx + 2] = rgb[2];
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createNoseLiveryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  // Exact UV livery for lofted nose cone & monocoque tub (flipY = false):
  // Tapered matte-black upper nose spear flanked by bold vermilion cheeks,
  // crisp straight diagonal white shoulder slash (NO curved horseshoe across top!), matte-black cockpit tub.
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const black: [number, number, number] = [17, 19, 22];
  const white: [number, number, number] = [242, 242, 238];
  const red: [number, number, number] = [184, 34, 13];

  for (let py = 0; py < h; py++) {
    const v = py / h;
    const yNorm = Math.sin(v * Math.PI * 2); // +1 top, -1 bottom (flipY = false)
    const zAbs = Math.abs(Math.cos(v * Math.PI * 2)); // 1 sides, 0 top/bottom center
    // Smooth continuous diagonal slash running rearward-upward along the flank (zero vertical cutoff edge!)
    const uSlash = 0.25 + yNorm * 0.16;

    for (let px = 0; px < w; px++) {
      const u = px / w;
      const idx = (py * w + px) * 4;
      let rgb = black;

      // Tapered matte-black upper nose spear running from front tip past camera pod
      const spearHalfWidth = Math.max(0.18, 0.56 - (0.38 - u) * 0.72);
      const onUpperSpear = yNorm > 0.36 && zAbs < spearHalfWidth && u > 0.045;

      if (u < 0.045 && yNorm > -0.22) {
        rgb = red;
      } else if (yNorm > -0.28 && !onUpperSpear) {
        // Diagonal red flank sweeps smoothly right into the crisp white diagonal stripe & black tub
        if (Math.abs(u - uSlash) <= 0.015 && zAbs > 0.24 && yNorm > -0.22) {
          rgb = white;
        } else if (u < uSlash - 0.015) {
          rgb = red;
        }
      }

      // Clean matte-black under-nose floor
      if (yNorm <= -0.28) {
        rgb = black;
      }

      img.data[idx] = rgb[0];
      img.data[idx + 1] = rgb[1];
      img.data[idx + 2] = rgb[2];
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAirboxLiveryTexture(maxAnisotropy: number): THREE.CanvasTexture {
  // Exact UV livery for the sculpted upright roll-hoop airbox & sweeping engine cover (flipY = false).
  // Bold vermilion upper scoop with matte black front bezel border, trailing black lower skirt & crisp white slash.
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);

  const black: [number, number, number] = [17, 19, 22];
  const white: [number, number, number] = [240, 240, 236];
  const red: [number, number, number] = [196, 40, 18];

  for (let py = 0; py < h; py++) {
    const v = py / h;
    const yNorm = Math.sin(v * Math.PI * 2); // +1 top, -1 bottom (flipY = false)
    const uLine = 0.52 + yNorm * 0.18;

    for (let px = 0; px < w; px++) {
      const u = px / w;
      const idx = (py * w + px) * 4;
      let rgb = red;
      if (u < 0.06 || yNorm < -0.58) {
        rgb = black;
      } else if (u > uLine + 0.022) {
        rgb = black;
      } else if (Math.abs(u - uLine) <= 0.014 && u > 0.24 && yNorm > -0.52) {
        rgb = white;
      }
      img.data[idx] = rgb[0];
      img.data[idx + 1] = rgb[1];
      img.data[idx + 2] = rgb[2];
      img.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPcbTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const width = 512;
  const height = 384;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Deep solder-mask matte black-green PCB matching cutaway reference plate
  ctx.fillStyle = '#153124';
  ctx.fillRect(0, 0, width, height);

  ctx.strokeStyle = '#2c6c4e';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const y = 36 + i * 12;
    ctx.beginPath();
    ctx.moveTo(28, y);
    ctx.lineTo(136 + (i % 6) * 20, y);
    ctx.lineTo(175 + (i % 6) * 20, y + (i % 2 === 0 ? 18 : -18));
    ctx.lineTo(width - 42, y + (i % 2 === 0 ? 18 : -18));
    ctx.stroke();
  }

  // Gold mounting pads
  ctx.strokeStyle = '#d4af59';
  ctx.lineWidth = 6;
  const holes: Array<[number, number]> = [
    [28, 28],
    [width - 28, 28],
    [28, height - 28],
    [width - 28, height - 28],
  ];
  for (const [hx, hy] of holes) {
    ctx.beginPath();
    ctx.arc(hx, hy, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0e1310';
    ctx.beginPath();
    ctx.arc(hx, hy, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Silkscreen outlines (no text/brands)
  ctx.strokeStyle = 'rgba(235, 240, 232, 0.5)';
  ctx.lineWidth = 2;
  ctx.strokeRect(180, 120, 130, 130);
  ctx.strokeRect(72, 220, 82, 95);
  ctx.strokeRect(338, 130, 110, 84);

  // SMD capacitors/resistors
  ctx.fillStyle = '#d3b267';
  for (let i = 0; i < 16; i++) {
    ctx.fillRect(62 + i * 24, 54, 8, 12);
    ctx.fillRect(62 + i * 24, 76, 8, 12);
  }
  ctx.fillStyle = '#24272b';
  ctx.fillRect(78, 228, 70, 80);
  ctx.fillRect(348, 140, 88, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.04,
    size / 2,
    size / 2,
    size * 0.5,
  );
  grad.addColorStop(0, 'rgba(10, 12, 16, 0.72)');
  grad.addColorStop(0.42, 'rgba(14, 16, 20, 0.34)');
  grad.addColorStop(0.75, 'rgba(20, 22, 26, 0.09)');
  grad.addColorStop(1, 'rgba(20, 22, 26, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createLedGlowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.48)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createStudioBackdropMaterial(): THREE.ShaderMaterial {
  // Smooth cool mid-light studio sweep gradient matching the 4 reference plates (zero white blowout).
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: true,
    uniforms: {
      topColor: { value: new THREE.Color(0xb6bbc2) },
      midColor: { value: new THREE.Color(0xd5d8dd) },
      bottomColor: { value: new THREE.Color(0xc8ccd2) },
      edgeColor: { value: new THREE.Color(0xaab0b7) },
    },
    vertexShader: `
      varying vec3 vWorldDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 midColor;
      uniform vec3 bottomColor;
      uniform vec3 edgeColor;
      varying vec3 vWorldDir;
      varying vec2 vUv;
      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(midColor, topColor, pow(clamp(h, 0.0, 1.0), 0.72))
          : mix(midColor, bottomColor, pow(clamp(-h, 0.0, 1.0), 0.85));
        float radial = length(vWorldDir.xz);
        col = mix(col, edgeColor, smoothstep(0.72, 1.0, radial) * 0.16);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createRcMaterials(
  maxAnisotropy: number,
  isSoftwareGl: boolean,
): RcMaterialLibrary {
  const {
    albedo: carbonAlbedo,
    bump: carbonBump,
    roughness: carbonRoughness,
  } = createCarbonTextures(maxAnisotropy);
  const brushedNormal = createBrushedMetalNormal(maxAnisotropy);
  const rubberNormal = createRubberNormalTexture(maxAnisotropy);
  const brakeDiscAlbedo = createBrakeDiscTexture(maxAnisotropy);
  const pcbAlbedo = createPcbTexture(maxAnisotropy);
  const decalAlbedo = createDecalPanelTexture(maxAnisotropy);
  const sidepodLiveryAlbedo = createSidepodLiveryTexture(maxAnisotropy);
  const noseLiveryAlbedo = createNoseLiveryTexture(maxAnisotropy);
  const airboxLiveryAlbedo = createAirboxLiveryTexture(maxAnisotropy);
  const shadowTexture = createContactShadowTexture();
  const ledGlowTexture = createLedGlowTexture();

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: carbonAlbedo,
    bumpMap: carbonBump,
    bumpScale: 0.014,
    roughnessMap: carbonRoughness,
    roughness: 0.56,
    metalness: 0.24,
    envMapIntensity: 0.65,
  });

  // Deep stealth matte black with minimal specular sheen (eliminates milky white glare)
  const matteBlackBody = new THREE.MeshPhysicalMaterial({
    color: 0x111316,
    roughness: 0.72,
    metalness: 0.04,
    clearcoat: 0.04,
    clearcoatRoughness: 0.65,
    envMapIntensity: 0.45,
  });

  // Deep racing vermilion matching Plates 01, 02, 03 (no salmon sheen on upward faces)
  const vermilionBody = new THREE.MeshPhysicalMaterial({
    color: 0xb8220d,
    roughness: 0.38,
    metalness: 0.04,
    clearcoat: 0.24,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.48,
  });

  const whiteStripe = new THREE.MeshPhysicalMaterial({
    color: 0xededeb,
    roughness: 0.38,
    metalness: 0.02,
    clearcoat: 0.18,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.48,
  });

  const sidepodLiveryMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: sidepodLiveryAlbedo,
    roughness: 0.44,
    metalness: 0.04,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.48,
  });

  const noseLiveryMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: noseLiveryAlbedo,
    roughness: 0.46,
    metalness: 0.04,
    clearcoat: 0.18,
    clearcoatRoughness: 0.36,
    envMapIntensity: 0.46,
  });

  const airboxLiveryMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: airboxLiveryAlbedo,
    roughness: 0.42,
    metalness: 0.04,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.48,
  });

  const decalPanelMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: decalAlbedo,
    roughness: 0.38,
    metalness: 0.05,
    clearcoat: 0.28,
    clearcoatRoughness: 0.26,
    envMapIntensity: 0.55,
  });

  const rubberSlick = new THREE.MeshPhysicalMaterial({
    color: 0x0c0d10,
    normalMap: rubberNormal,
    normalScale: new THREE.Vector2(0.12, 0.12),
    roughness: 0.28,
    metalness: 0.04,
    clearcoat: 0.22,
    clearcoatRoughness: 0.32,
    envMapIntensity: 0.68,
  });

  const alloyRim = new THREE.MeshStandardMaterial({
    color: 0x31363e,
    normalMap: brushedNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    roughness: 0.26,
    metalness: 0.86,
    envMapIntensity: 0.86,
  });

  const rimLipMat = new THREE.MeshStandardMaterial({
    color: 0x505660,
    normalMap: brushedNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    roughness: 0.22,
    metalness: 0.9,
    envMapIntensity: 0.94,
  });

  const brushedAlu = new THREE.MeshStandardMaterial({
    color: 0xb6bbc4,
    normalMap: brushedNormal,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughness: 0.28,
    metalness: 0.9,
    envMapIntensity: 0.85,
  });

  const anodizedBronze = new THREE.MeshStandardMaterial({
    color: 0x443a31,
    normalMap: brushedNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughness: 0.3,
    metalness: 0.82,
    envMapIntensity: 0.86,
  });

  const anodizedDark = new THREE.MeshStandardMaterial({
    color: 0x1b1e23,
    roughness: 0.36,
    metalness: 0.78,
    envMapIntensity: 0.75,
  });

  const chromeSteel = new THREE.MeshStandardMaterial({
    color: 0xd0d5dc,
    roughness: 0.16,
    metalness: 0.95,
    envMapIntensity: 1.0,
  });

  const brassStandoff = new THREE.MeshStandardMaterial({
    color: 0xc4983a,
    roughness: 0.26,
    metalness: 0.9,
    envMapIntensity: 0.92,
  });

  const copperStator = new THREE.MeshStandardMaterial({
    color: 0xb46630,
    roughness: 0.28,
    metalness: 0.88,
    envMapIntensity: 0.85,
  });

  const pcbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pcbAlbedo,
    roughness: 0.42,
    metalness: 0.18,
  });

  const copperGold = new THREE.MeshStandardMaterial({
    color: 0xd6b256,
    roughness: 0.25,
    metalness: 0.92,
  });

  const batteryWrap = new THREE.MeshStandardMaterial({
    color: 0x1e2127,
    roughness: 0.38,
    metalness: 0.14,
  });

  const strapFabric = new THREE.MeshStandardMaterial({
    color: 0x15161a,
    roughness: 0.94,
    metalness: 0.0,
  });

  const sensorGlass = new THREE.MeshPhysicalMaterial({
    color: 0x0a141e,
    roughness: 0.05,
    metalness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    transmission: isSoftwareGl ? 0 : 0.0,
    transparent: false,
    opacity: 1,
  });

  const wireBlack = new THREE.MeshStandardMaterial({
    color: 0x191b1f,
    roughness: 0.68,
    metalness: 0.05,
  });

  const wireRed = new THREE.MeshStandardMaterial({
    color: 0xd63218,
    roughness: 0.56,
    metalness: 0.04,
  });

  const wireBlue = new THREE.MeshStandardMaterial({
    color: 0x2563ab,
    roughness: 0.56,
    metalness: 0.05,
  });

  const wireYellow = new THREE.MeshStandardMaterial({
    color: 0xd69a1c,
    roughness: 0.56,
    metalness: 0.04,
  });

  const wireOrange = new THREE.MeshStandardMaterial({
    color: 0xe06020,
    roughness: 0.56,
    metalness: 0.05,
  });

  const brakeDisc = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: brakeDiscAlbedo,
    roughness: 0.28,
    metalness: 0.9,
  });

  // Crisp status LEDs + tiny additive radial sprite glow (zero full-screen bloom washout)
  const ledGreen = new THREE.MeshStandardMaterial({
    color: 0x24d468,
    emissive: 0x24d468,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });

  const ledAmber = new THREE.MeshStandardMaterial({
    color: 0xffa726,
    emissive: 0xffa726,
    emissiveIntensity: 1.05,
    roughness: 0.25,
  });

  const dataPulseSensor = new THREE.MeshStandardMaterial({
    color: 0x1d8cf8,
    emissive: 0x1d8cf8,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const dataPulsePower = new THREE.MeshStandardMaterial({
    color: 0xff5a2a,
    emissive: 0xff5a2a,
    emissiveIntensity: 1.2,
    roughness: 0.2,
  });

  const dataPulseControl = new THREE.MeshStandardMaterial({
    color: 0x22c55e,
    emissive: 0x22c55e,
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });

  const sensorCone = new THREE.MeshBasicMaterial({
    color: 0xd63217,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const leaderLineMat = new THREE.LineBasicMaterial({
    color: 0x334155,
    transparent: true,
    opacity: 0.85,
  });

  const connectionLineMat = new THREE.LineBasicMaterial({
    color: 0x1e6091,
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });

  const shadowDiscMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.9,
  });

  const tyreContactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTexture,
    transparent: true,
    depthWrite: false,
    opacity: 0.88,
  });

  const ledGlowGreenMat = new THREE.SpriteMaterial({
    map: ledGlowTexture,
    color: 0x24d468,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const ledGlowAmberMat = new THREE.SpriteMaterial({
    map: ledGlowTexture,
    color: 0xffa726,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const clippableMaterials: THREE.Material[] = [
    carbonMat,
    matteBlackBody,
    vermilionBody,
    whiteStripe,
    sidepodLiveryMat,
    noseLiveryMat,
    airboxLiveryMat,
    decalPanelMat,
    rubberSlick,
    alloyRim,
    rimLipMat,
    brushedAlu,
    anodizedBronze,
    anodizedDark,
    chromeSteel,
    brassStandoff,
    copperStator,
    pcbMat,
    copperGold,
    batteryWrap,
    strapFabric,
    sensorGlass,
    wireBlack,
    wireRed,
    wireBlue,
    wireYellow,
    wireOrange,
    brakeDisc,
    ledGreen,
    ledAmber,
    tyreContactShadowMat,
  ];

  const allMaterials: THREE.Material[] = [
    ...clippableMaterials,
    dataPulseSensor,
    dataPulsePower,
    dataPulseControl,
    sensorCone,
    leaderLineMat,
    connectionLineMat,
    shadowDiscMat,
    ledGlowGreenMat,
    ledGlowAmberMat,
  ];
  const allTextures = [
    carbonAlbedo,
    carbonBump,
    carbonRoughness,
    brushedNormal,
    rubberNormal,
    brakeDiscAlbedo,
    pcbAlbedo,
    decalAlbedo,
    sidepodLiveryAlbedo,
    noseLiveryAlbedo,
    airboxLiveryAlbedo,
    shadowTexture,
    ledGlowTexture,
  ];

  const setXrayMode = (enabled: boolean) => {
    const bodyMats = [
      matteBlackBody,
      vermilionBody,
      whiteStripe,
      sidepodLiveryMat,
      noseLiveryMat,
      airboxLiveryMat,
      decalPanelMat,
    ];
    for (const m of bodyMats) {
      m.transparent = enabled;
      m.opacity = enabled ? 0.22 : 1.0;
      m.depthWrite = !enabled;
      m.needsUpdate = true;
    }
  };

  const setClippingPlanes = (planes: THREE.Plane[]) => {
    for (const m of clippableMaterials) {
      m.clippingPlanes = planes;
      m.clipShadows = true;
      m.needsUpdate = true;
    }
  };

  return {
    carbonAlbedo,
    carbonBump,
    carbonRoughness,
    brushedNormal,
    rubberNormal,
    brakeDiscAlbedo,
    pcbAlbedo,
    decalAlbedo,
    sidepodLiveryAlbedo,
    noseLiveryAlbedo,
    airboxLiveryAlbedo,
    shadowTexture,
    ledGlowTexture,
    carbonMat,
    matteBlackBody,
    vermilionBody,
    whiteStripe,
    sidepodLiveryMat,
    noseLiveryMat,
    airboxLiveryMat,
    decalPanelMat,
    rubberSlick,
    alloyRim,
    rimLipMat,
    brushedAlu,
    anodizedBronze,
    anodizedDark,
    chromeSteel,
    brassStandoff,
    copperStator,
    pcbMat,
    copperGold,
    batteryWrap,
    strapFabric,
    sensorGlass,
    wireBlack,
    wireRed,
    wireBlue,
    wireYellow,
    wireOrange,
    brakeDisc,
    ledGreen,
    ledAmber,
    dataPulseSensor,
    dataPulsePower,
    dataPulseControl,
    sensorCone,
    leaderLineMat,
    connectionLineMat,
    shadowDiscMat,
    tyreContactShadowMat,
    ledGlowGreenMat,
    ledGlowAmberMat,
    setXrayMode,
    setClippingPlanes,
    dispose() {
      for (const m of allMaterials) {
        m.dispose();
      }
      for (const t of allTextures) {
        t.dispose();
      }
    },
  };
}
