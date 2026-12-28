// ── M4: Hybrid WebGL1 3D Map Explorer (real procedural 3D meshes, zero external libs) ──
(function(){
  'use strict';

  const EX3D = {
    open: false,
    gl: null,
    progTerrain: null,
    progMesh: null,
    progWater: null,
    locTerrain: null,
    locMesh: null,
    locWater: null,
    terrainBuf: null,
    terrainIdxBuf: null,
    terrainIdxCount: 0,
    waterBuf: null,
    tex: null,
    opaqueBatches: [],
    translucentBatches: [],
    meshStats: { opaqueChunks: 0, translucentChunks: 0, totalVerts: 0, totalTris: 0 },
    drawCalls: 0,
    rafId: 0,
    dirty: false,
    resizeObs: null,
    yaw: 0.46,
    pitch: 0.66,
    dist: 1.72,
    targetX: 0,
    targetY: 0,
    targetZ: 0,
    exaggeration: 1.0,
    showWater: true,
    showObjects: true,
    seaLevel: 0,
    heights: null,
    gw: 0,
    gh: 0,
    halfX: 0.8,
    halfZ: 0.5,
    heightScale: 0.22,
    dragging: false,
    panning: false,
    lastX: 0,
    lastY: 0,
    aspect: 1.6,
    wired: false,
    lastMVP: null,
    lastEye: [0, 1, 2],
    lastViewW: 1,
    lastViewH: 1,
    isCitySubtheme: false
  };

  // NW directional sun aligned with src/relief.js:82 (-X = West, +Y = Up, -Z = North)
  const SUN_DIR = normalize3([-0.5, 0.78, -0.45]);

  function normalize3(v){
    const l = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / l, v[1] / l, v[2] / l];
  }

  function hexToRgb(str, fallback){
    if(typeof str === 'string' && str[0] === '#'){
      const h = str.slice(1);
      if(h.length === 3){
        return [
          parseInt(h[0] + h[0], 16) / 255,
          parseInt(h[1] + h[1], 16) / 255,
          parseInt(h[2] + h[2], 16) / 255
        ];
      }
      if(h.length >= 6){
        return [
          parseInt(h.slice(0, 2), 16) / 255,
          parseInt(h.slice(2, 4), 16) / 255,
          parseInt(h.slice(4, 6), 16) / 255
        ];
      }
    }
    return fallback;
  }

  function isPowerOf2(n){
    return n > 0 && (n & (n - 1)) === 0;
  }

  function mat4Perspective(fovy, aspect, near, far){
    const f = 1.0 / Math.tan(fovy / 2);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4LookAt(eye, center, up){
    let zx = eye[0] - center[0], zy = eye[1] - center[1], zz = eye[2] - center[2];
    let len = Math.hypot(zx, zy, zz) || 1;
    zx /= len; zy /= len; zz /= len;
    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    len = Math.hypot(xx, xy, xz) || 1;
    xx /= len; xy /= len; xz /= len;
    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;
    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }

  function mat4Mul(a, b){
    const out = new Float32Array(16);
    for(let c = 0; c < 4; c++){
      for(let r = 0; r < 4; r++){
        out[c * 4 + r] =
          a[0 * 4 + r] * b[c * 4 + 0] +
          a[1 * 4 + r] * b[c * 4 + 1] +
          a[2 * 4 + r] * b[c * 4 + 2] +
          a[3 * 4 + r] * b[c * 4 + 3];
      }
    }
    return out;
  }

  // Exact 4x4 column-major matrix inversion for raycastTerrain unprojection.
  function mat4Invert(m){
    const out = new Float32Array(16);
    const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
    const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
    const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
    const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

    const b00 = a00 * a11 - a01 * a10;
    const b01 = a00 * a12 - a02 * a10;
    const b02 = a00 * a13 - a03 * a10;
    const b03 = a01 * a12 - a02 * a11;
    const b04 = a01 * a13 - a03 * a11;
    const b05 = a02 * a13 - a03 * a12;
    const b06 = a20 * a31 - a21 * a30;
    const b07 = a20 * a32 - a22 * a30;
    const b08 = a20 * a33 - a23 * a30;
    const b09 = a21 * a32 - a22 * a31;
    const b10 = a21 * a33 - a23 * a31;
    const b11 = a22 * a33 - a23 * a32;

    let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
    if(Math.abs(det) < 1e-10) return null;
    det = 1.0 / det;

    out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
    out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
    out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
    out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
    out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
    out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
    out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
    out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
    out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
    out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
    out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
    out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
    out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
    out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
    out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
    out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
    return out;
  }

  function compileShader(gl, type, src){
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if(!gl.getShaderParameter(s, gl.COMPILE_STATUS)){
      console.error('Explorer3D shader error:', gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  function createProgram(gl, vsSrc, fsSrc){
    const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
    if(!vs || !fs) return null;
    const p = gl.createProgram();
    gl.attachShader(p, vs);
    gl.attachShader(p, fs);
    gl.linkProgram(p);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)){
      console.error('Explorer3D program link error:', gl.getProgramInfoLog(p));
      gl.deleteProgram(p);
      return null;
    }
    return p;
  }

  // ── Terrain Shader: NW sun + hemisphere sky/ground ambient + aerial fog ──
  const TERRAIN_VS = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUv;
    uniform mat4 uMVP;
    uniform float uExag;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    void main(){
      vec3 p = vec3(aPos.x, aPos.y * uExag, aPos.z);
      gl_Position = uMVP * vec4(p, 1.0);
      vUv = aUv;
      vWorldPos = p;
      vNormal = normalize(vec3(aNormal.x * uExag, aNormal.y, aNormal.z * uExag));
    }
  `;

  const TERRAIN_FS = `
    precision mediump float;
    uniform sampler2D uTex;
    uniform vec3 uSunDir;
    uniform vec3 uEyePos;
    uniform vec3 uFogCol;
    uniform float uFogNear;
    uniform float uFogFar;
    varying vec2 vUv;
    varying vec3 vNormal;
    varying vec3 vWorldPos;
    void main(){
      vec4 texCol = texture2D(uTex, vUv);
      vec3 n = normalize(vNormal);
      float diff = max(dot(n, uSunDir), 0.0);
      float hemi = n.y * 0.5 + 0.5;
      float slopeShadow = clamp(1.0 - n.y, 0.0, 1.0);
      vec3 amb = mix(vec3(0.62, 0.65, 0.70), vec3(0.76, 0.79, 0.84), hemi);
      // Sky/bounce fill prevents steep south-facing riverbanks from crushing to jet-black
      vec3 baseRgb = mix(texCol.rgb, max(texCol.rgb, vec3(0.18, 0.20, 0.23)), slopeShadow * 0.65);
      vec3 lit = baseRgb * (amb + vec3(0.48, 0.46, 0.42) * diff);
      lit += vec3(0.11, 0.12, 0.15) * slopeShadow * (1.0 - diff);
      float dist = length(vWorldPos - uEyePos);
      float fog = clamp((dist - uFogNear) / max(0.001, uFogFar - uFogNear), 0.0, 0.58);
      gl_FragColor = vec4(mix(lit, uFogCol, fog), 1.0);
    }
  `;

  // ── Procedural 3D Mesh Shader: per-vertex color + GPU elevation tracking via aBaseY ──
  const MESH_VS = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec4 aColor;
    attribute float aBaseY;
    uniform mat4 uMVP;
    uniform float uExag;
    varying vec3 vNormal;
    varying vec4 vColor;
    varying vec3 vWorldPos;
    void main(){
      vec3 p = vec3(aPos.x, aBaseY * uExag + aPos.y, aPos.z);
      gl_Position = uMVP * vec4(p, 1.0);
      vNormal = aNormal;
      vColor = aColor;
      vWorldPos = p;
    }
  `;

  const MESH_FS = `
    precision mediump float;
    uniform vec3 uSunDir;
    uniform vec3 uEyePos;
    uniform vec3 uFogCol;
    uniform float uFogNear;
    uniform float uFogFar;
    varying vec3 vNormal;
    varying vec4 vColor;
    varying vec3 vWorldPos;
    void main(){
      vec3 n = normalize(vNormal);
      // Support double-sided thin faces (windmill sails, market awnings, sails)
      if(!gl_FrontFacing) n = -n;
      float diff = max(dot(n, uSunDir), 0.0);
      float hemi = n.y * 0.5 + 0.5;
      vec3 amb = mix(vec3(0.36, 0.37, 0.41), vec3(0.62, 0.65, 0.71), hemi);
      vec3 viewDir = normalize(uEyePos - vWorldPos);
      float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0) * 0.09;
      vec3 lit = vColor.rgb * (amb + vec3(0.68, 0.64, 0.58) * diff) + vec3(0.62, 0.68, 0.76) * rim;
      float dist = length(vWorldPos - uEyePos);
      float fog = clamp((dist - uFogNear) / max(0.001, uFogFar - uFogNear), 0.0, 0.58);
      gl_FragColor = vec4(mix(lit, uFogCol, fog), vColor.a);
    }
  `;

  // ── Themed Fresnel Water Shader ──
  const WATER_VS = `
    attribute vec2 aXZ;
    uniform mat4 uMVP;
    uniform float uSeaY;
    varying vec3 vWorldPos;
    void main(){
      vec3 p = vec3(aXZ.x, uSeaY, aXZ.y);
      vWorldPos = p;
      gl_Position = uMVP * vec4(p, 1.0);
    }
  `;

  const WATER_FS = `
    precision mediump float;
    uniform vec3 uSunDir;
    uniform vec3 uEyePos;
    uniform vec3 uWaterCol;
    uniform vec3 uWaterDeep;
    uniform vec3 uFogCol;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uAlpha;
    varying vec3 vWorldPos;
    void main(){
      vec2 p = vWorldPos.xz;
      float rx = sin(p.x * 78.0 + p.y * 32.0) * 0.045 + cos(p.x * 135.0 - p.y * 92.0) * 0.025;
      float rz = cos(p.y * 84.0 - p.x * 28.0) * 0.045 + sin(p.y * 124.0 + p.x * 76.0) * 0.025;
      vec3 n = normalize(vec3(rx, 1.0, rz));
      vec3 viewDir = normalize(uEyePos - vWorldPos);
      float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 2.8);
      vec3 baseCol = mix(uWaterDeep, uWaterCol, 0.52 + 0.25 * sin(p.x * 14.0 + p.y * 9.0));
      vec3 halfVec = normalize(uSunDir + viewDir);
      float spec = pow(max(dot(n, halfVec), 0.0), 42.0) * 0.42;
      vec3 col = mix(baseCol, uFogCol * 1.18 + vec3(0.14, 0.17, 0.22), fresnel * 0.52) + vec3(0.95, 0.92, 0.84) * spec;
      float dist = length(vWorldPos - uEyePos);
      float fog = clamp((dist - uFogNear) / max(0.001, uFogFar - uFogNear), 0.0, 0.62);
      gl_FragColor = vec4(mix(col, uFogCol, fog), clamp(uAlpha + fresnel * 0.22, 0.35, 0.88));
    }
  `;

  function getScenePalette(){
    const isCity = (typeof S !== 'undefined' && S && S.subtheme === 'cityTopdown');
    EX3D.isCitySubtheme = isCity;
    if(isCity && typeof CITY_TOPDOWN_PALETTE !== 'undefined' && CITY_TOPDOWN_PALETTE){
      return {
        fog: [0.20, 0.24, 0.30],
        water: hexToRgb(CITY_TOPDOWN_PALETTE.waterMid, [0.20, 0.25, 0.36]),
        waterDeep: hexToRgb(CITY_TOPDOWN_PALETTE.waterDeep, [0.11, 0.13, 0.20]),
        waterAlpha: 0.62
      };
    }
    const st = (typeof activeStyle === 'function') ? activeStyle() : null;
    const wTop = st ? hexToRgb(st.waterTop, [0.35, 0.58, 0.56]) : [0.35, 0.58, 0.56];
    const wBot = st ? hexToRgb(st.waterBot, [0.22, 0.45, 0.46]) : [0.22, 0.45, 0.46];
    const wDeep = st ? hexToRgb(st.waterDeep, [0.12, 0.26, 0.32]) : [0.12, 0.26, 0.32];
    return {
      fog: [0.12, 0.16, 0.22],
      water: [
        (wTop[0] + wBot[0]) * 0.5,
        (wTop[1] + wBot[1]) * 0.5,
        (wTop[2] + wBot[2]) * 0.5
      ],
      waterDeep: wDeep,
      waterAlpha: 0.58
    };
  }

  function cacheProgramLocations(gl){
    EX3D.locTerrain = {
      aPos: gl.getAttribLocation(EX3D.progTerrain, 'aPos'),
      aNormal: gl.getAttribLocation(EX3D.progTerrain, 'aNormal'),
      aUv: gl.getAttribLocation(EX3D.progTerrain, 'aUv'),
      uMVP: gl.getUniformLocation(EX3D.progTerrain, 'uMVP'),
      uExag: gl.getUniformLocation(EX3D.progTerrain, 'uExag'),
      uTex: gl.getUniformLocation(EX3D.progTerrain, 'uTex'),
      uSunDir: gl.getUniformLocation(EX3D.progTerrain, 'uSunDir'),
      uEyePos: gl.getUniformLocation(EX3D.progTerrain, 'uEyePos'),
      uFogCol: gl.getUniformLocation(EX3D.progTerrain, 'uFogCol'),
      uFogNear: gl.getUniformLocation(EX3D.progTerrain, 'uFogNear'),
      uFogFar: gl.getUniformLocation(EX3D.progTerrain, 'uFogFar')
    };
    EX3D.locMesh = {
      aPos: gl.getAttribLocation(EX3D.progMesh, 'aPos'),
      aNormal: gl.getAttribLocation(EX3D.progMesh, 'aNormal'),
      aColor: gl.getAttribLocation(EX3D.progMesh, 'aColor'),
      aBaseY: gl.getAttribLocation(EX3D.progMesh, 'aBaseY'),
      uMVP: gl.getUniformLocation(EX3D.progMesh, 'uMVP'),
      uExag: gl.getUniformLocation(EX3D.progMesh, 'uExag'),
      uSunDir: gl.getUniformLocation(EX3D.progMesh, 'uSunDir'),
      uEyePos: gl.getUniformLocation(EX3D.progMesh, 'uEyePos'),
      uFogCol: gl.getUniformLocation(EX3D.progMesh, 'uFogCol'),
      uFogNear: gl.getUniformLocation(EX3D.progMesh, 'uFogNear'),
      uFogFar: gl.getUniformLocation(EX3D.progMesh, 'uFogFar')
    };
    EX3D.locWater = {
      aXZ: gl.getAttribLocation(EX3D.progWater, 'aXZ'),
      uMVP: gl.getUniformLocation(EX3D.progWater, 'uMVP'),
      uSeaY: gl.getUniformLocation(EX3D.progWater, 'uSeaY'),
      uSunDir: gl.getUniformLocation(EX3D.progWater, 'uSunDir'),
      uEyePos: gl.getUniformLocation(EX3D.progWater, 'uEyePos'),
      uWaterCol: gl.getUniformLocation(EX3D.progWater, 'uWaterCol'),
      uWaterDeep: gl.getUniformLocation(EX3D.progWater, 'uWaterDeep'),
      uFogCol: gl.getUniformLocation(EX3D.progWater, 'uFogCol'),
      uFogNear: gl.getUniformLocation(EX3D.progWater, 'uFogNear'),
      uFogFar: gl.getUniformLocation(EX3D.progWater, 'uFogFar'),
      uAlpha: gl.getUniformLocation(EX3D.progWater, 'uAlpha')
    };
  }

  function stripPngType(type){
    return (typeof type === 'string' && type.startsWith('png:')) ? type.slice(4) : (type || '');
  }

  function buildHeightGrid(){
    const aspect = (typeof W === 'number' && typeof H === 'number' && H > 0) ? (W / H) : 1.6;
    EX3D.aspect = aspect;

    const gw = 160;
    const gh = Math.max(40, Math.round(gw / aspect));
    const heights = new Float32Array(gw * gh);

    const hasWorldHeight = (typeof LW_WORLD !== 'undefined' && LW_WORLD && LW_WORLD.height && LW_WORLD.heightW > 1 && LW_WORLD.heightH > 1);
    if(hasWorldHeight){
      const hw = LW_WORLD.heightW;
      const hh = LW_WORLD.heightH;
      const src = LW_WORLD.height;
      EX3D.seaLevel = (typeof LW_WORLD.seaLevel === 'number') ? LW_WORLD.seaLevel : 0;
      for(let gy = 0; gy < gh; gy++){
        const fy = (gy / (gh - 1)) * (hh - 1);
        const y0 = Math.floor(fy), y1 = Math.min(hh - 1, y0 + 1), ty = fy - y0;
        for(let gx = 0; gx < gw; gx++){
          const fx = (gx / (gw - 1)) * (hw - 1);
          const x0 = Math.floor(fx), x1 = Math.min(hw - 1, x0 + 1), tx = fx - x0;
          const h00 = src[y0 * hw + x0], h10 = src[y0 * hw + x1];
          const h01 = src[y1 * hw + x0], h11 = src[y1 * hw + x1];
          heights[gy * gw + gx] = (h00 * (1 - tx) + h10 * tx) * (1 - ty) + (h01 * (1 - tx) + h11 * tx) * ty;
        }
      }
    } else if(typeof landMask !== 'undefined' && landMask){
      EX3D.seaLevel = 0.0;
      try {
        const tmp = document.createElement('canvas');
        tmp.width = gw; tmp.height = gh;
        const tctx = tmp.getContext('2d');
        tctx.drawImage(landMask, 0, 0, gw, gh);
        const img = tctx.getImageData(0, 0, gw, gh).data;
        const isLand = new Uint8Array(gw * gh);
        const dist = new Float32Array(gw * gh);
        const q = new Int32Array(gw * gh);
        let head = 0, tail = 0;
        for(let i = 0; i < gw * gh; i++){
          if(img[i * 4 + 3] > 127){
            isLand[i] = 1;
            dist[i] = 1e9;
          } else {
            isLand[i] = 0;
            dist[i] = 0;
            q[tail++] = i;
          }
        }
        while(head < tail){
          const idx = q[head++];
          const x = idx % gw;
          const y = (idx - x) / gw;
          const nd = dist[idx] + 1;
          if(x > 0 && dist[idx - 1] > nd){ dist[idx - 1] = nd; q[tail++] = idx - 1; }
          if(x + 1 < gw && dist[idx + 1] > nd){ dist[idx + 1] = nd; q[tail++] = idx + 1; }
          if(y > 0 && dist[idx - gw] > nd){ dist[idx - gw] = nd; q[tail++] = idx - gw; }
          if(y + 1 < gh && dist[idx + gw] > nd){ dist[idx + gw] = nd; q[tail++] = idx + gw; }
        }
        const maxDist = Math.max(8, Math.min(gw, gh) * 0.25);
        const hasFbm = (typeof fbm === 'function');
        for(let gy = 0; gy < gh; gy++){
          for(let gx = 0; gx < gw; gx++){
            const i = gy * gw + gx;
            if(!isLand[i]){
              heights[i] = -0.05;
            } else {
              const coast = Math.min(1, dist[i] / maxDist);
              const n = hasFbm ? fbm(gx * 0.06, gy * 0.06, 4) : 0;
              heights[i] = 0.03 + 0.16 * Math.pow(coast, 0.7) + 0.10 * n * coast;
            }
          }
        }
        // Fix png: prefix bug & include hills / cliffs in fallback terrain relief
        if(typeof S !== 'undefined' && S && Array.isArray(S.objects)){
          const mapW = (typeof W === 'number' && W > 0) ? W : 1600;
          const mapH = (typeof H === 'number' && H > 0) ? H : 1000;
          for(let k = 0; k < S.objects.length; k++){
            const o = S.objects[k];
            if(!o) continue;
            const t = stripPngType(o.type);
            let peak = 0;
            if(t === 'volcano') peak = 0.36;
            else if(t === 'snowpeak' || t.startsWith('rl_snowpeak_')) peak = 0.34;
            else if(t === 'mountain' || t.startsWith('rl_mountain_')) peak = t === 'rl_mountain_broad' ? 0.30 : (t === 'rl_mountain_spire' ? 0.31 : 0.26);
            else if(t === 'cliffs' || t === 'rl_cliff_escarpment') peak = 0.18;
            else if(t === 'rl_plateau_mesa') peak = 0.20;
            else if(t.startsWith('rl_spur_')) peak = t === 'rl_spur_scree' ? 0.08 : 0.15;
            else if(t === 'hills' || t.startsWith('rl_hill_')) peak = 0.12;
            else if(t === 'rl_canyon_gorge') peak = -0.14;
            else if(t === 'rl_basin_hollow') peak = -0.11;
            else if(t === 'rl_valley_pass') peak = -0.06;
            if(!peak) continue;
            const cx = (o.x / mapW) * (gw - 1);
            const cy = (o.y / mapH) * (gh - 1);
            const r = Math.max(3, ((o.size || 36) / mapW) * gw * 1.4);
            const sigma2 = 2 * (r * 0.45) * (r * 0.45);
            const rad = Math.ceil(r * 2.2);
            const x0 = Math.max(0, Math.floor(cx - rad));
            const x1 = Math.min(gw - 1, Math.ceil(cx + rad));
            const y0 = Math.max(0, Math.floor(cy - rad));
            const y1 = Math.min(gh - 1, Math.ceil(cy + rad));
            for(let gy = y0; gy <= y1; gy++){
              for(let gx = x0; gx <= x1; gx++){
                const dxm = gx - cx, dym = gy - cy;
                const d2 = dxm * dxm + dym * dym;
                if(d2 <= rad * rad){
                  heights[gy * gw + gx] += peak * Math.exp(-d2 / sigma2);
                }
              }
            }
          }
        }
      } catch(_e){
        heights.fill(0.02);
      }
    } else {
      EX3D.seaLevel = 0.0;
      heights.fill(0.02);
    }

    const halfX = aspect * 0.5;
    const halfZ = 0.5;
    const heightScale = 0.22;
    EX3D.heights = heights;
    EX3D.gw = gw;
    EX3D.gh = gh;
    EX3D.halfX = halfX;
    EX3D.halfZ = halfZ;
    EX3D.heightScale = heightScale;
    const dx = (halfX * 2) / (gw - 1);
    const dz = (halfZ * 2) / (gh - 1);

    const verts = new Float32Array(gw * gh * 8);
    for(let gy = 0; gy < gh; gy++){
      const v = gy / (gh - 1);
      const z = -halfZ + v * (halfZ * 2);
      for(let gx = 0; gx < gw; gx++){
        const u = gx / (gw - 1);
        const x = -halfX + u * (halfX * 2);
        const h = heights[gy * gw + gx] * heightScale;

        const hL = heights[gy * gw + Math.max(0, gx - 1)] * heightScale;
        const hR = heights[gy * gw + Math.min(gw - 1, gx + 1)] * heightScale;
        const hU = heights[Math.max(0, gy - 1) * gw + gx] * heightScale;
        const hD = heights[Math.min(gh - 1, gy + 1) * gw + gx] * heightScale;

        const nx = (hL - hR) / (2 * dx);
        const nz = (hU - hD) / (2 * dz);
        const ny = 1.0;

        const idx = (gy * gw + gx) * 8;
        verts[idx + 0] = x;
        verts[idx + 1] = h;
        verts[idx + 2] = z;
        verts[idx + 3] = nx;
        verts[idx + 4] = ny;
        verts[idx + 5] = nz;
        verts[idx + 6] = u;
        verts[idx + 7] = v;
      }
    }

    const indices = new Uint16Array((gw - 1) * (gh - 1) * 6);
    let ptr = 0;
    for(let gy = 0; gy < gh - 1; gy++){
      for(let gx = 0; gx < gw - 1; gx++){
        const a = gy * gw + gx;
        const b = a + 1;
        const c = a + gw;
        const d = c + 1;
        indices[ptr++] = a; indices[ptr++] = c; indices[ptr++] = b;
        indices[ptr++] = b; indices[ptr++] = c; indices[ptr++] = d;
      }
    }

    return { verts, indices, halfX, halfZ, heightScale };
  }

  function bakeMapTexture(gl){
    const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 1024;
    // Choose WebGL1 POT dimensions so mipmaps + anisotropy work with zero incomplete-texture errors.
    let texW, texH;
    if(EX3D.aspect >= 1.25){
      texW = Math.min(2048, maxTex >= 2048 ? 2048 : 1024);
      texH = Math.max(512, texW >> 1);
    } else if(EX3D.aspect <= 0.8){
      texH = Math.min(2048, maxTex >= 2048 ? 2048 : 1024);
      texW = Math.max(512, texH >> 1);
    } else {
      texW = Math.min(1024, maxTex);
      texH = texW;
    }

    const off = document.createElement('canvas');
    off.width = texW;
    off.height = texH;
    const ctx = off.getContext('2d');
    if(ctx && 'imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';

    if(typeof render === 'function'){
      const hasS = (typeof S !== 'undefined' && S);
      const prevCompass = hasS ? S.showCompass : false;
      const prevTexts = hasS ? S.texts : null;
      const prevObjects = hasS ? S.objects : null;
      try {
        if(hasS){
          S.showCompass = false;
          S.texts = [];
          // Keep flat/unmeshed stamps baked crisp onto the terrain; hide 3D-extruded objects.
          const FLAT_OR_UNMESHED_3D = new Set([
            'td_field_plowed', 'dragon', 'anchor', 'dunes', 'glacier', 'swamp',
            'oasis', 'fields', 'fire', 'banner', 'cemetery', 'whirlpool',
            'seamonster', 'waterfall'
          ]);
          S.objects = Array.isArray(prevObjects)
            ? prevObjects.filter(o => o && FLAT_OR_UNMESHED_3D.has(stripPngType(o.type)))
            : [];
        }
        render(ctx, texW, texH);
      } finally {
        if(hasS){
          S.showCompass = prevCompass;
          S.texts = prevTexts;
          S.objects = prevObjects;
        }
      }
    } else if(typeof canvas !== 'undefined' && canvas){
      ctx.drawImage(canvas, 0, 0, texW, texH);
    }

    if(!EX3D.tex) EX3D.tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, EX3D.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);

    if(isPowerOf2(texW) && isPowerOf2(texH)){
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const aniso = gl.getExtension('EXT_texture_filter_anisotropic')
        || gl.getExtension('MOZ_EXT_texture_filter_anisotropic')
        || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic');
      if(aniso){
        const maxAniso = gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT) || 1;
        gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, maxAniso));
      }
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
  }

  function disposeMeshBuffers(gl){
    if(!gl) return;
    for(let i = 0; i < EX3D.opaqueBatches.length; i++){
      const b = EX3D.opaqueBatches[i];
      if(b.vbo) gl.deleteBuffer(b.vbo);
      if(b.ibo) gl.deleteBuffer(b.ibo);
    }
    for(let i = 0; i < EX3D.translucentBatches.length; i++){
      const b = EX3D.translucentBatches[i];
      if(b.vbo) gl.deleteBuffer(b.vbo);
      if(b.ibo) gl.deleteBuffer(b.ibo);
    }
    EX3D.opaqueBatches = [];
    EX3D.translucentBatches = [];
    EX3D.meshStats = { opaqueChunks: 0, translucentChunks: 0, totalVerts: 0, totalTris: 0 };
  }

  function uploadChunks(gl, chunks){
    const out = [];
    for(let i = 0; i < chunks.length; i++){
      const c = chunks[i];
      if(!c || !c.indexCount) continue;
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, c.verts, gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, c.indices, gl.STATIC_DRAW);
      out.push({ vbo, ibo, indexCount: c.indexCount, triCount: c.triCount });
    }
    return out;
  }

  function bakeCityMeshes(gl){
    disposeMeshBuffers(gl);
    if(typeof buildCityMeshBuffers !== 'function') return;
    const hasS = (typeof S !== 'undefined' && S);
    const mapW = (typeof W === 'number' && W > 0) ? W : 1600;
    const mapH = (typeof H === 'number' && H > 0) ? H : 1000;
    const res = buildCityMeshBuffers({
      objects: hasS ? S.objects : [],
      lines: hasS ? S.lines : [],
      paths: hasS ? S.paths : [],
      mapW,
      mapH,
      halfX: EX3D.halfX,
      halfZ: EX3D.halfZ,
      heightScale: EX3D.heightScale,
      seaLevel: EX3D.seaLevel,
      isCitySubtheme: !!(hasS && S.subtheme === 'cityTopdown'),
      sampleRawY: sampleRawTerrainY
    });
    EX3D.opaqueBatches = uploadChunks(gl, res.opaque);
    EX3D.translucentBatches = uploadChunks(gl, res.translucent);
    EX3D.meshStats = res.stats;
  }

  function initGL(cvs){
    if(!EX3D.gl){
      const gl = cvs.getContext('webgl', { antialias: true, alpha: false });
      if(!gl) return false;
      EX3D.gl = gl;
      EX3D.progTerrain = createProgram(gl, TERRAIN_VS, TERRAIN_FS);
      EX3D.progMesh = createProgram(gl, MESH_VS, MESH_FS);
      EX3D.progWater = createProgram(gl, WATER_VS, WATER_FS);
      if(!EX3D.progTerrain || !EX3D.progMesh || !EX3D.progWater) return false;
      cacheProgramLocations(gl);
      EX3D.terrainBuf = gl.createBuffer();
      EX3D.terrainIdxBuf = gl.createBuffer();
      EX3D.waterBuf = gl.createBuffer();
    }

    const gl = EX3D.gl;
    const grid = buildHeightGrid();
    EX3D.heightScale = grid.heightScale;

    gl.bindBuffer(gl.ARRAY_BUFFER, EX3D.terrainBuf);
    gl.bufferData(gl.ARRAY_BUFFER, grid.verts, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, EX3D.terrainIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, grid.indices, gl.STATIC_DRAW);
    EX3D.terrainIdxCount = grid.indices.length;

    const hx = grid.halfX, hz = grid.halfZ;
    const waterVerts = new Float32Array([
      -hx, -hz,
       hx, -hz,
      -hx,  hz,
       hx,  hz
    ]);
    gl.bindBuffer(gl.ARRAY_BUFFER, EX3D.waterBuf);
    gl.bufferData(gl.ARRAY_BUFFER, waterVerts, gl.STATIC_DRAW);

    bakeMapTexture(gl);
    bakeCityMeshes(gl);
    updateGroundedTargetY();
    return true;
  }

  function sampleRawTerrainY(u, v){
    if(!EX3D.heights || EX3D.gw < 2 || EX3D.gh < 2) return 0;
    const gx = Math.max(0, Math.min(EX3D.gw - 1, u * (EX3D.gw - 1)));
    const gy = Math.max(0, Math.min(EX3D.gh - 1, v * (EX3D.gh - 1)));
    const x0 = Math.floor(gx), y0 = Math.floor(gy);
    const x1 = Math.min(EX3D.gw - 1, x0 + 1), y1 = Math.min(EX3D.gh - 1, y0 + 1);
    const fx = gx - x0, fy = gy - y0;
    const h00 = EX3D.heights[y0 * EX3D.gw + x0];
    const h10 = EX3D.heights[y0 * EX3D.gw + x1];
    const h01 = EX3D.heights[y1 * EX3D.gw + x0];
    const h11 = EX3D.heights[y1 * EX3D.gw + x1];
    const h = (h00 * (1 - fx) + h10 * fx) * (1 - fy) + (h01 * (1 - fx) + h11 * fx) * fy;
    return h * EX3D.heightScale;
  }

  function sampleTerrainY(u, v){
    return sampleRawTerrainY(u, v) * EX3D.exaggeration;
  }

  function updateGroundedTargetY(){
    const u = Math.max(0, Math.min(1, (EX3D.targetX + EX3D.halfX) / (EX3D.halfX * 2)));
    const v = Math.max(0, Math.min(1, (EX3D.targetZ + EX3D.halfZ) / (EX3D.halfZ * 2)));
    EX3D.targetY = Math.max(EX3D.seaLevel * EX3D.heightScale * EX3D.exaggeration, sampleTerrainY(u, v));
  }

  function drawMeshBatches(gl, batches, loc, mvp, eye, pal, fogNear, fogFar){
    if(!batches.length) return 0;
    gl.useProgram(EX3D.progMesh);
    gl.uniformMatrix4fv(loc.uMVP, false, mvp);
    gl.uniform1f(loc.uExag, EX3D.exaggeration);
    gl.uniform3fv(loc.uSunDir, SUN_DIR);
    gl.uniform3fv(loc.uEyePos, eye);
    gl.uniform3fv(loc.uFogCol, pal.fog);
    gl.uniform1f(loc.uFogNear, fogNear);
    gl.uniform1f(loc.uFogFar, fogFar);

    const stride = 11 * 4;
    let calls = 0;
    for(let i = 0; i < batches.length; i++){
      const b = batches[i];
      gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo);
      gl.enableVertexAttribArray(loc.aPos);
      gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, stride, 0);
      gl.enableVertexAttribArray(loc.aNormal);
      gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, stride, 3 * 4);
      gl.enableVertexAttribArray(loc.aColor);
      gl.vertexAttribPointer(loc.aColor, 4, gl.FLOAT, false, stride, 6 * 4);
      gl.enableVertexAttribArray(loc.aBaseY);
      gl.vertexAttribPointer(loc.aBaseY, 1, gl.FLOAT, false, stride, 10 * 4);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b.ibo);
      gl.drawElements(gl.TRIANGLES, b.indexCount, gl.UNSIGNED_SHORT, 0);
      calls++;
    }
    gl.disableVertexAttribArray(loc.aPos);
    gl.disableVertexAttribArray(loc.aNormal);
    gl.disableVertexAttribArray(loc.aColor);
    gl.disableVertexAttribArray(loc.aBaseY);
    return calls;
  }

  function requestRender(){
    EX3D.dirty = true;
    if(!EX3D.open || EX3D.rafId) return;
    EX3D.rafId = requestAnimationFrame(drawFrame);
  }

  function drawFrame(){
    EX3D.rafId = 0;
    if(!EX3D.open || !EX3D.gl) return;
    EX3D.dirty = false;

    const gl = EX3D.gl;
    const cvs = gl.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const dw = Math.max(1, Math.floor(cvs.clientWidth * dpr));
    const dh = Math.max(1, Math.floor(cvs.clientHeight * dpr));
    if(cvs.width !== dw || cvs.height !== dh){
      cvs.width = dw;
      cvs.height = dh;
    }

    const pal = getScenePalette();
    gl.viewport(0, 0, dw, dh);
    gl.clearColor(pal.fog[0], pal.fog[1], pal.fog[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);

    const cosP = Math.cos(EX3D.pitch);
    const eye = [
      EX3D.targetX + EX3D.dist * cosP * Math.sin(EX3D.yaw),
      EX3D.targetY + EX3D.dist * Math.sin(EX3D.pitch),
      EX3D.targetZ + EX3D.dist * cosP * Math.cos(EX3D.yaw)
    ];
    const proj = mat4Perspective(Math.PI / 4, dw / dh, 0.04, 25.0);
    const view = mat4LookAt(eye, [EX3D.targetX, EX3D.targetY, EX3D.targetZ], [0, 1, 0]);
    const mvp = mat4Mul(proj, view);
    EX3D.lastMVP = mvp;
    EX3D.lastEye = eye;
    EX3D.lastViewW = dw / dpr;
    EX3D.lastViewH = dh / dpr;

    const fogNear = Math.max(1.2, EX3D.dist * 1.15);
    const fogFar = Math.max(3.6, EX3D.dist * 3.15);
    let calls = 0;

    // 1. Draw Terrain
    const lt = EX3D.locTerrain;
    gl.useProgram(EX3D.progTerrain);
    gl.uniformMatrix4fv(lt.uMVP, false, mvp);
    gl.uniform1f(lt.uExag, EX3D.exaggeration);
    gl.uniform3fv(lt.uSunDir, SUN_DIR);
    gl.uniform3fv(lt.uEyePos, eye);
    gl.uniform3fv(lt.uFogCol, pal.fog);
    gl.uniform1f(lt.uFogNear, fogNear);
    gl.uniform1f(lt.uFogFar, fogFar);

    gl.bindBuffer(gl.ARRAY_BUFFER, EX3D.terrainBuf);
    const tStride = 8 * 4;
    gl.enableVertexAttribArray(lt.aPos);
    gl.vertexAttribPointer(lt.aPos, 3, gl.FLOAT, false, tStride, 0);
    gl.enableVertexAttribArray(lt.aNormal);
    gl.vertexAttribPointer(lt.aNormal, 3, gl.FLOAT, false, tStride, 3 * 4);
    gl.enableVertexAttribArray(lt.aUv);
    gl.vertexAttribPointer(lt.aUv, 2, gl.FLOAT, false, tStride, 6 * 4);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, EX3D.tex);
    gl.uniform1i(lt.uTex, 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, EX3D.terrainIdxBuf);
    gl.drawElements(gl.TRIANGLES, EX3D.terrainIdxCount, gl.UNSIGNED_SHORT, 0);
    gl.disableVertexAttribArray(lt.aPos);
    gl.disableVertexAttribArray(lt.aNormal);
    gl.disableVertexAttribArray(lt.aUv);
    calls++;

    // 2. Draw Opaque Procedural 3D Meshes (sharing WebGL depth buffer!)
    if(EX3D.showObjects && EX3D.opaqueBatches.length){
      calls += drawMeshBatches(gl, EX3D.opaqueBatches, EX3D.locMesh, mvp, eye, pal, fogNear, fogFar);
    }

    // 3. Draw Translucent Themed Water Plane
    if(EX3D.showWater){
      const lw = EX3D.locWater;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(EX3D.progWater);
      gl.uniformMatrix4fv(lw.uMVP, false, mvp);
      gl.uniform1f(lw.uSeaY, EX3D.seaLevel * (EX3D.heightScale || 0.22) * EX3D.exaggeration);
      gl.uniform3fv(lw.uSunDir, SUN_DIR);
      gl.uniform3fv(lw.uEyePos, eye);
      gl.uniform3fv(lw.uWaterCol, pal.water);
      gl.uniform3fv(lw.uWaterDeep, pal.waterDeep);
      gl.uniform3fv(lw.uFogCol, pal.fog);
      gl.uniform1f(lw.uFogNear, fogNear);
      gl.uniform1f(lw.uFogFar, fogFar);
      gl.uniform1f(lw.uAlpha, pal.waterAlpha);
      gl.bindBuffer(gl.ARRAY_BUFFER, EX3D.waterBuf);
      gl.enableVertexAttribArray(lw.aXZ);
      gl.vertexAttribPointer(lw.aXZ, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.disableVertexAttribArray(lw.aXZ);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      calls++;
    }

    // 4. Draw Translucent 3D Meshes (smoke wisps drifting downwind)
    if(EX3D.showObjects && EX3D.translucentBatches.length){
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      calls += drawMeshBatches(gl, EX3D.translucentBatches, EX3D.locMesh, mvp, eye, pal, fogNear, fogFar);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    EX3D.drawCalls = calls;
    drawOverlay(mvp, eye, dw, dh, dpr);

    // Dirty-flag on-demand: only re-queue if invalidated mid-frame.
    if(EX3D.dirty && EX3D.open && !EX3D.rafId){
      EX3D.rafId = requestAnimationFrame(drawFrame);
    }
  }

  function projectToScreen(mvp, wx, wy, wz, cw, ch){
    const clipX = mvp[0]*wx + mvp[4]*wy + mvp[8]*wz + mvp[12];
    const clipY = mvp[1]*wx + mvp[5]*wy + mvp[9]*wz + mvp[13];
    const clipZ = mvp[2]*wx + mvp[6]*wy + mvp[10]*wz + mvp[14];
    const clipW = mvp[3]*wx + mvp[7]*wy + mvp[11]*wz + mvp[15];
    if(clipW <= 0.01) return null;
    const ndcX = clipX / clipW;
    const ndcY = clipY / clipW;
    const ndcZ = clipZ / clipW;
    if(ndcZ < -1 || ndcZ > 1) return null;
    return {
      x: (ndcX * 0.5 + 0.5) * cw,
      y: (0.5 - ndcY * 0.5) * ch,
      depth: ndcZ,
      w: clipW
    };
  }

  // Horizon occlusion check: ray-sample terrain between camera and label anchor.
  function isLabelOccluded(eye, wx, wy, wz){
    const steps = 8;
    for(let s = 1; s < steps; s++){
      const t = s / steps;
      const rx = eye[0] + (wx - eye[0]) * t;
      const ry = eye[1] + (wy - eye[1]) * t;
      const rz = eye[2] + (wz - eye[2]) * t;
      if(rx < -EX3D.halfX || rx > EX3D.halfX || rz < -EX3D.halfZ || rz > EX3D.halfZ) continue;
      const u = (rx + EX3D.halfX) / (EX3D.halfX * 2);
      const v = (rz + EX3D.halfZ) / (EX3D.halfZ * 2);
      const th = sampleTerrainY(u, v);
      if(ry < th - 0.008) return true;
    }
    return false;
  }

  // 2D Overlay strictly for crisp cartographic labels (S.texts). Zero drawStamp() calls.
  function drawOverlay(mvp, eye, dw, dh, dpr){
    const ov = document.getElementById('explorer3dOverlay');
    if(!ov) return;
    if(ov.width !== dw || ov.height !== dh){
      ov.width = dw;
      ov.height = dh;
    }
    const octx = ov.getContext('2d');
    octx.clearRect(0, 0, dw, dh);
    if(typeof S === 'undefined' || !S || !Array.isArray(S.texts) || !S.texts.length) return;

    const mapW = (typeof W === 'number' && W > 0) ? W : 1600;
    const mapH = (typeof H === 'number' && H > 0) ? H : 1000;
    const cw = dw / dpr;
    const ch = dh / dpr;

    octx.save();
    octx.scale(dpr, dpr);
    octx.textAlign = 'center';
    octx.textBaseline = 'middle';

    for(let i = 0; i < S.texts.length; i++){
      const t = S.texts[i];
      if(!t || !t.text) continue;
      const u = Math.max(0, Math.min(1, t.x / mapW));
      const v = Math.max(0, Math.min(1, t.y / mapH));
      const wx = -EX3D.halfX + u * (EX3D.halfX * 2);
      const wz = -EX3D.halfZ + v * (EX3D.halfZ * 2);
      const wy = sampleTerrainY(u, v) + 0.052;
      const p = projectToScreen(mvp, wx, wy, wz, cw, ch);
      if(!p) continue;
      if(p.x < -120 || p.x > cw + 120 || p.y < -40 || p.y > ch + 40) continue;

      const occluded = isLabelOccluded(eye, wx, wy, wz);
      octx.globalAlpha = occluded ? 0.25 : 0.96;

      const scale = Math.max(0.65, Math.min(1.35, 1.5 / p.w));
      const fontSize = Math.max(10, Math.min(22, Math.round((t.size || 16) * 0.85 * scale)));
      const fontFam = t.font || 'Cinzel, Georgia, serif';
      octx.font = `600 ${fontSize}px ${fontFam}`;
      octx.lineWidth = 3.4;
      const rgb = hexToRgb(t.color || '#f5edd6', [0.96, 0.93, 0.84]);
      const lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
      // World maps often use dark ink labels that vanish over 3D terrain shadows; promote them to parchment ivory.
      const fillCol = (t.halo || lum < 0.45) ? '#f5edd6' : (t.color || '#f5edd6');
      octx.strokeStyle = 'rgba(14, 18, 26, 0.92)';
      octx.strokeText(t.text, Math.round(p.x), Math.round(p.y));
      octx.fillStyle = fillCol;
      octx.fillText(t.text, Math.round(p.x), Math.round(p.y));
    }
    octx.globalAlpha = 1.0;
    octx.restore();
  }

  // Unproject screen pixel (relative to #explorer3dCanvas CSS size) onto the 3D heightfield.
  function raycastTerrain(screenX, screenY){
    if(!EX3D.lastMVP || !EX3D.heights) return null;
    const inv = mat4Invert(EX3D.lastMVP);
    if(!inv) return null;
    const ndcX = (screenX / Math.max(1, EX3D.lastViewW)) * 2 - 1;
    const ndcY = 1 - (screenY / Math.max(1, EX3D.lastViewH)) * 2;
    function unproj(nz){
      const x = inv[0]*ndcX + inv[4]*ndcY + inv[8]*nz + inv[12];
      const y = inv[1]*ndcX + inv[5]*ndcY + inv[9]*nz + inv[13];
      const z = inv[2]*ndcX + inv[6]*ndcY + inv[10]*nz + inv[14];
      const w = inv[3]*ndcX + inv[7]*ndcY + inv[11]*nz + inv[15];
      return Math.abs(w) > 1e-8 ? [x/w, y/w, z/w] : null;
    }
    const pNear = unproj(-1);
    const pFar = unproj(1);
    if(!pNear || !pFar) return null;
    const dx = pFar[0] - pNear[0], dy = pFar[1] - pNear[1], dz = pFar[2] - pNear[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    const rdx = dx / len, rdy = dy / len, rdz = dz / len;
    let prevT = 0;
    const maxT = 12.0;
    const step = 0.04;
    for(let t = 0.05; t <= maxT; t += step){
      const px = pNear[0] + rdx * t;
      const py = pNear[1] + rdy * t;
      const pz = pNear[2] + rdz * t;
      if(px < -EX3D.halfX || px > EX3D.halfX || pz < -EX3D.halfZ || pz > EX3D.halfZ){
        prevT = t;
        continue;
      }
      const u = (px + EX3D.halfX) / (EX3D.halfX * 2);
      const v = (pz + EX3D.halfZ) / (EX3D.halfZ * 2);
      const h = sampleTerrainY(u, v);
      if(py <= h){
        let lo = prevT, hi = t;
        for(let bi = 0; bi < 8; bi++){
          const mid = (lo + hi) * 0.5;
          const mx = pNear[0] + rdx * mid;
          const my = pNear[1] + rdy * mid;
          const mz = pNear[2] + rdz * mid;
          const mu = Math.max(0, Math.min(1, (mx + EX3D.halfX) / (EX3D.halfX * 2)));
          const mv = Math.max(0, Math.min(1, (mz + EX3D.halfZ) / (EX3D.halfZ * 2)));
          if(my <= sampleTerrainY(mu, mv)) hi = mid; else lo = mid;
        }
        const ft = (lo + hi) * 0.5;
        const fx = pNear[0] + rdx * ft, fy = pNear[1] + rdy * ft, fz = pNear[2] + rdz * ft;
        const fu = Math.max(0, Math.min(1, (fx + EX3D.halfX) / (EX3D.halfX * 2)));
        const fv = Math.max(0, Math.min(1, (fz + EX3D.halfZ) / (EX3D.halfZ * 2)));
        const mapW = (typeof W === 'number' && W > 0) ? W : 1600;
        const mapH = (typeof H === 'number' && H > 0) ? H : 1000;
        return { u: fu, v: fv, x: fu * mapW, y: fv * mapH, worldX: fx, worldY: fy, worldZ: fz };
      }
      prevT = t;
    }
    return null;
  }

  function resetCamera(){
    EX3D.yaw = 0.46;
    EX3D.pitch = 0.66;
    EX3D.dist = 1.72;
    EX3D.targetX = 0;
    EX3D.targetZ = 0;
    updateGroundedTargetY();
    requestRender();
  }

  function wireControls(){
    if(EX3D.wired) return;
    EX3D.wired = true;

    const cvs = document.getElementById('explorer3dCanvas');
    const exag = document.getElementById('explorer3dExag');
    const exagVal = document.getElementById('explorer3dExagVal');
    const water = document.getElementById('explorer3dWater');
    const objectsToggle = document.getElementById('explorer3dObjects');
    const resetBtn = document.getElementById('explorer3dReset');
    const closeBtn = document.getElementById('explorer3dClose');

    if(cvs){
      cvs.addEventListener('contextmenu', e => e.preventDefault());
      cvs.addEventListener('pointerdown', e => {
        EX3D.dragging = true;
        EX3D.panning = (e.button === 2 || e.shiftKey);
        EX3D.lastX = e.clientX;
        EX3D.lastY = e.clientY;
        try { cvs.setPointerCapture(e.pointerId); } catch(_e){}
      });
      cvs.addEventListener('pointermove', e => {
        if(!EX3D.dragging) return;
        const dx = e.clientX - EX3D.lastX;
        const dy = e.clientY - EX3D.lastY;
        EX3D.lastX = e.clientX;
        EX3D.lastY = e.clientY;
        if(EX3D.panning){
          const scale = EX3D.dist * 0.0018;
          const cosY = Math.cos(EX3D.yaw), sinY = Math.sin(EX3D.yaw);
          EX3D.targetX = Math.max(-EX3D.halfX, Math.min(EX3D.halfX, EX3D.targetX - (dx * cosY + dy * sinY) * scale));
          EX3D.targetZ = Math.max(-EX3D.halfZ, Math.min(EX3D.halfZ, EX3D.targetZ - (-dx * sinY + dy * cosY) * scale));
          updateGroundedTargetY();
        } else {
          EX3D.yaw -= dx * 0.007;
          EX3D.pitch = Math.max(0.10, Math.min(1.48, EX3D.pitch + dy * 0.007));
        }
        requestRender();
      });
      const endDrag = () => { EX3D.dragging = false; EX3D.panning = false; };
      cvs.addEventListener('pointerup', endDrag);
      cvs.addEventListener('pointercancel', endDrag);
      cvs.addEventListener('wheel', e => {
        e.preventDefault();
        EX3D.dist = Math.max(0.28, Math.min(4.5, EX3D.dist * (1 + e.deltaY * 0.001)));
        requestRender();
      }, { passive: false });

      if(typeof ResizeObserver === 'function'){
        EX3D.resizeObs = new ResizeObserver(() => {
          if(EX3D.open) requestRender();
        });
        EX3D.resizeObs.observe(cvs);
      }
      window.addEventListener('resize', () => {
        if(EX3D.open) requestRender();
      });
    }

    if(exag){
      exag.addEventListener('input', () => {
        EX3D.exaggeration = parseFloat(exag.value) || 1.0;
        if(exagVal) exagVal.textContent = EX3D.exaggeration.toFixed(1) + '×';
        updateGroundedTargetY();
        requestRender();
      });
    }
    if(water){
      water.addEventListener('change', () => {
        EX3D.showWater = !!water.checked;
        if(EX3D.open && EX3D.gl) drawFrame(); else requestRender();
      });
    }
    if(objectsToggle){
      objectsToggle.addEventListener('change', () => {
        EX3D.showObjects = !!objectsToggle.checked;
        if(EX3D.open && EX3D.gl) drawFrame(); else requestRender();
      });
    }
    if(resetBtn) resetBtn.addEventListener('click', resetCamera);
    if(closeBtn) closeBtn.addEventListener('click', closeExplorer3D);

    document.addEventListener('keydown', e => {
      if(e.key === 'Escape' && EX3D.open) closeExplorer3D();
    });
  }

  function openExplorer3D(){
    const modal = document.getElementById('explorer3dModal');
    const cvs = document.getElementById('explorer3dCanvas');
    if(!modal || !cvs) return;
    wireControls();
    const err = document.getElementById('explorer3dError');
    if(err) err.style.display = 'none';
    modal.classList.add('open');
    EX3D.open = true;
    const ok = initGL(cvs);
    if(!ok){
      if(err) err.style.display = 'block';
      return;
    }
    if(EX3D.rafId){
      cancelAnimationFrame(EX3D.rafId);
      EX3D.rafId = 0;
    }
    // Render first frame synchronously so Playwright screenshots & instant checks never stall.
    drawFrame();
  }

  function closeExplorer3D(){
    const modal = document.getElementById('explorer3dModal');
    if(modal) modal.classList.remove('open');
    EX3D.open = false;
    EX3D.dirty = false;
    if(EX3D.rafId){
      cancelAnimationFrame(EX3D.rafId);
      EX3D.rafId = 0;
    }
    EX3D.dragging = false;
    EX3D.panning = false;
    if(EX3D.gl){
      disposeMeshBuffers(EX3D.gl);
    }
    const topActions = document.getElementById('topActions');
    if(topActions) topActions.classList.remove('open');
  }

  function setCamera(opts){
    if(!opts) return;
    if(typeof opts.yaw === 'number') EX3D.yaw = opts.yaw;
    if(typeof opts.pitch === 'number') EX3D.pitch = Math.max(0.10, Math.min(1.48, opts.pitch));
    if(typeof opts.dist === 'number') EX3D.dist = Math.max(0.28, Math.min(4.5, opts.dist));
    if(typeof opts.targetX === 'number') EX3D.targetX = opts.targetX;
    if(typeof opts.targetZ === 'number') EX3D.targetZ = opts.targetZ;
    if(typeof opts.exaggeration === 'number') EX3D.exaggeration = opts.exaggeration;
    updateGroundedTargetY();
    if(EX3D.open && EX3D.gl) drawFrame();
  }

  function getStats(){
    return {
      open: EX3D.open,
      drawCalls: EX3D.drawCalls,
      terrainTris: EX3D.terrainIdxCount ? (EX3D.terrainIdxCount / 3) | 0 : 0,
      opaqueChunks: EX3D.meshStats.opaqueChunks,
      translucentChunks: EX3D.meshStats.translucentChunks,
      meshVerts: EX3D.meshStats.totalVerts,
      meshTris: EX3D.meshStats.totalTris,
      showObjects: EX3D.showObjects,
      showWater: EX3D.showWater,
      aspect: EX3D.aspect
    };
  }

  window.openExplorer3D = openExplorer3D;
  window.closeExplorer3D = closeExplorer3D;
  window.explorer3DRaycastTerrain = raycastTerrain;
  window.explorer3D = {
    open: openExplorer3D,
    close: closeExplorer3D,
    setCamera,
    getStats,
    raycastTerrain,
    requestRender
  };

  if(typeof document !== 'undefined'){
    const btn = document.getElementById('view3dBtn');
    if(btn) btn.addEventListener('click', openExplorer3D);
  }
})();
