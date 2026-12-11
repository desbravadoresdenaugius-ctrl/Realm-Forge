// ── F3a: WebGL 3D Map Explorer (100% offline, zero external dependencies) ──
(function(){
  'use strict';

  const EX3D = {
    open: false,
    gl: null,
    progTerrain: null,
    progWater: null,
    terrainBuf: null,
    terrainIdxBuf: null,
    terrainIdxCount: 0,
    waterBuf: null,
    tex: null,
    animId: 0,
    yaw: 0.55,
    pitch: 0.72,
    dist: 1.95,
    targetX: 0,
    targetZ: 0,
    exaggeration: 1.0,
    showWater: true,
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
    wired: false
  };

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
    if(!gl.getProgramParameter(p, gl.LINK_STATUS)){
      console.error('Explorer3D program link error:', gl.getProgramInfoLog(p));
      return null;
    }
    return p;
  }

  const TERRAIN_VS = `
    attribute vec3 aPos;
    attribute vec3 aNormal;
    attribute vec2 aUv;
    uniform mat4 uMVP;
    uniform float uExag;
    varying vec2 vUv;
    varying vec3 vNormal;
    void main(){
      vec3 p = vec3(aPos.x, aPos.y * uExag, aPos.z);
      gl_Position = uMVP * vec4(p, 1.0);
      vUv = aUv;
      vNormal = normalize(vec3(aNormal.x * uExag, aNormal.y, aNormal.z * uExag));
    }
  `;

  const TERRAIN_FS = `
    precision mediump float;
    uniform sampler2D uTex;
    varying vec2 vUv;
    varying vec3 vNormal;
    void main(){
      vec4 texCol = texture2D(uTex, vUv);
      vec3 lightDir = normalize(vec3(0.55, 0.78, 0.42));
      float diff = max(dot(normalize(vNormal), lightDir), 0.0);
      float shade = 0.58 + 0.45 * diff;
      gl_FragColor = vec4(texCol.rgb * shade, 1.0);
    }
  `;

  const WATER_VS = `
    attribute vec2 aXZ;
    uniform mat4 uMVP;
    uniform float uSeaY;
    void main(){
      gl_Position = uMVP * vec4(aXZ.x, uSeaY, aXZ.y, 1.0);
    }
  `;

  const WATER_FS = `
    precision mediump float;
    void main(){
      gl_FragColor = vec4(0.11, 0.32, 0.49, 0.52);
    }
  `;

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
        const sy = Math.min(hh - 1, Math.round((gy / (gh - 1)) * (hh - 1)));
        for(let gx = 0; gx < gw; gx++){
          const sx = Math.min(hw - 1, Math.round((gx / (gw - 1)) * (hw - 1)));
          heights[gy * gw + gx] = src[sy * hw + sx];
        }
      }
    } else if(typeof landMask !== 'undefined' && landMask){
      // Fallback for any map: derive relief from landMask distance-to-sea + fbm + mountain stamps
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
        // BFS distance-to-sea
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
        // Add mountain/hill stamp bumps from S.objects
        if(typeof S !== 'undefined' && S && Array.isArray(S.objects)){
          const mapW = (typeof W === 'number' && W > 0) ? W : 1200;
          const mapH = (typeof H === 'number' && H > 0) ? H : 750;
          for(let k = 0; k < S.objects.length; k++){
            const o = S.objects[k];
            if(!o || (o.type !== 'mountain' && o.type !== 'snowpeak' && o.type !== 'volcano')) continue;
            const cx = (o.x / mapW) * (gw - 1);
            const cy = (o.y / mapH) * (gh - 1);
            const r = Math.max(3, ((o.size || 36) / mapW) * gw * 1.4);
            const peak = o.type === 'volcano' ? 0.36 : (o.type === 'snowpeak' ? 0.34 : 0.26);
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

    // 8 floats per vertex: x, y, z, nx, ny, nz, u, v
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
    const texW = 1024;
    const texH = Math.max(256, Math.round(texW / EX3D.aspect));
    const off = document.createElement('canvas');
    off.width = texW;
    off.height = texH;
    const ctx = off.getContext('2d');
    if(typeof render === 'function'){
      const hasS = (typeof S !== 'undefined' && S);
      const prevCompass = hasS ? S.showCompass : false;
      const prevTexts = hasS ? S.texts : null;
      const prevObjects = hasS ? S.objects : null;
      try {
        if(hasS){
          S.showCompass = false;
          S.texts = [];
          S.objects = [];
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
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, off);
  }

  function initGL(cvs){
    if(!EX3D.gl){
      const gl = cvs.getContext('webgl', { antialias: true, alpha: false });
      if(!gl) return false;
      EX3D.gl = gl;
      EX3D.progTerrain = createProgram(gl, TERRAIN_VS, TERRAIN_FS);
      EX3D.progWater = createProgram(gl, WATER_VS, WATER_FS);
      if(!EX3D.progTerrain || !EX3D.progWater) return false;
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
    return true;
  }

  function drawFrame(){
    if(!EX3D.open || !EX3D.gl) return;
    const gl = EX3D.gl;
    const cvs = gl.canvas;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const dw = Math.max(1, Math.floor(cvs.clientWidth * dpr));
    const dh = Math.max(1, Math.floor(cvs.clientHeight * dpr));
    if(cvs.width !== dw || cvs.height !== dh){
      cvs.width = dw;
      cvs.height = dh;
    }

    gl.viewport(0, 0, dw, dh);
    gl.clearColor(0.06, 0.08, 0.11, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);

    const cosP = Math.cos(EX3D.pitch);
    const eye = [
      EX3D.targetX + EX3D.dist * cosP * Math.sin(EX3D.yaw),
      EX3D.dist * Math.sin(EX3D.pitch),
      EX3D.targetZ + EX3D.dist * cosP * Math.cos(EX3D.yaw)
    ];
    const proj = mat4Perspective(Math.PI / 4, dw / dh, 0.05, 25.0);
    const view = mat4LookAt(eye, [EX3D.targetX, 0, EX3D.targetZ], [0, 1, 0]);
    const mvp = mat4Mul(proj, view);

    // Draw terrain
    gl.useProgram(EX3D.progTerrain);
    gl.uniformMatrix4fv(gl.getUniformLocation(EX3D.progTerrain, 'uMVP'), false, mvp);
    gl.uniform1f(gl.getUniformLocation(EX3D.progTerrain, 'uExag'), EX3D.exaggeration);

    gl.bindBuffer(gl.ARRAY_BUFFER, EX3D.terrainBuf);
    const stride = 8 * 4;
    const aPos = gl.getAttribLocation(EX3D.progTerrain, 'aPos');
    const aNorm = gl.getAttribLocation(EX3D.progTerrain, 'aNormal');
    const aUv = gl.getAttribLocation(EX3D.progTerrain, 'aUv');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 3, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(aNorm);
    gl.vertexAttribPointer(aNorm, 3, gl.FLOAT, false, stride, 3 * 4);
    gl.enableVertexAttribArray(aUv);
    gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, stride, 6 * 4);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, EX3D.tex);
    gl.uniform1i(gl.getUniformLocation(EX3D.progTerrain, 'uTex'), 0);

    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, EX3D.terrainIdxBuf);
    gl.drawElements(gl.TRIANGLES, EX3D.terrainIdxCount, gl.UNSIGNED_SHORT, 0);

    // Draw translucent sea plane
    if(EX3D.showWater){
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.depthMask(false);
      gl.useProgram(EX3D.progWater);
      gl.uniformMatrix4fv(gl.getUniformLocation(EX3D.progWater, 'uMVP'), false, mvp);
      gl.uniform1f(gl.getUniformLocation(EX3D.progWater, 'uSeaY'), EX3D.seaLevel * (EX3D.heightScale || 0.22) * EX3D.exaggeration);
      gl.bindBuffer(gl.ARRAY_BUFFER, EX3D.waterBuf);
      const aXZ = gl.getAttribLocation(EX3D.progWater, 'aXZ');
      gl.enableVertexAttribArray(aXZ);
      gl.vertexAttribPointer(aXZ, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }

    drawOverlay(mvp, dw, dh, dpr);

    EX3D.animId = requestAnimationFrame(drawFrame);
  }

  function sampleTerrainY(u, v){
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
    return h * EX3D.heightScale * EX3D.exaggeration;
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

  function drawOverlay(mvp, dw, dh, dpr){
    const ov = document.getElementById('explorer3dOverlay');
    if(!ov) return;
    if(ov.width !== dw || ov.height !== dh){
      ov.width = dw;
      ov.height = dh;
    }
    const octx = ov.getContext('2d');
    octx.clearRect(0, 0, dw, dh);
    if(typeof S === 'undefined' || !S) return;

    const mapW = (typeof W === 'number' && W > 0) ? W : 1200;
    const mapH = (typeof H === 'number' && H > 0) ? H : 750;
    const cw = dw / dpr;
    const ch = dh / dpr;

    octx.save();
    octx.scale(dpr, dpr);

    // 1. 3D Billboard/Sprite Stamps (S.objects)
    if(Array.isArray(S.objects) && S.objects.length && (typeof drawStamp === 'function' || typeof drawHeraldry === 'function')){
      const items = [];
      for(let i = 0; i < S.objects.length; i++){
        const o = S.objects[i];
        if(!o) continue;
        const u = Math.max(0, Math.min(1, o.x / mapW));
        const v = Math.max(0, Math.min(1, o.y / mapH));
        const wx = -EX3D.halfX + u * (EX3D.halfX * 2);
        const wz = -EX3D.halfZ + v * (EX3D.halfZ * 2);
        const wy = sampleTerrainY(u, v);
        const p = projectToScreen(mvp, wx, wy, wz, cw, ch);
        if(!p) continue;
        if(p.x < -80 || p.x > cw + 80 || p.y < -80 || p.y > ch + 80) continue;
        items.push({ o, p });
      }
      items.sort((a, b) => b.p.depth - a.p.depth);
      // Perspective focal length (fovy = PI/4, see mat4Perspective call in render)
      const focal = 1.0 / Math.tan(Math.PI / 8);
      for(let i = 0; i < items.length; i++){
        const { o, p } = items[i];
        // World-locked size: the stamp's 2D footprint converted to world units and
        // scaled by exact perspective (focal / clipW). This is the same math the GPU
        // uses for the terrain, so the stamp keeps its proportion while orbiting.
        const worldS = ((o.size || 32) / mapW) * (EX3D.halfX * 2);
        const sz = Math.max(4, Math.min(260, worldS * focal * (ch * 0.5) / p.w));
        // Snap to whole pixels to avoid sub-pixel jitter while the camera moves
        const px = Math.round(p.x);
        // drawStamp draws centred on (x, y): lift by ~half its height so the base sits on the ground
        const drawY = Math.round(p.y - sz * 0.42);
        if(o.heraldry && typeof drawHeraldry === 'function'){
          drawHeraldry(octx, o.heraldry, px, drawY, sz);
        } else if(typeof drawStamp === 'function'){
          drawStamp(octx, o.type, px, drawY, sz, 0, o.flip);
        }
      }
    }

    // 2. Floating 3D Labels (S.texts)
    if(Array.isArray(S.texts) && S.texts.length){
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      for(let i = 0; i < S.texts.length; i++){
        const t = S.texts[i];
        if(!t || !t.text) continue;
        const u = Math.max(0, Math.min(1, t.x / mapW));
        const v = Math.max(0, Math.min(1, t.y / mapH));
        const wx = -EX3D.halfX + u * (EX3D.halfX * 2);
        const wz = -EX3D.halfZ + v * (EX3D.halfZ * 2);
        const wy = sampleTerrainY(u, v) + 0.045;
        const p = projectToScreen(mvp, wx, wy, wz, cw, ch);
        if(!p) continue;
        if(p.x < -120 || p.x > cw + 120 || p.y < -40 || p.y > ch + 40) continue;
        const scale = Math.max(0.65, Math.min(1.4, 1.5 / p.w));
        const fontSize = Math.max(10, Math.min(24, Math.round((t.size || 16) * 0.85 * scale)));
        const fontFam = t.font || 'Cinzel, Georgia, serif';
        octx.font = `600 ${fontSize}px ${fontFam}`;
        octx.lineWidth = 3;
        octx.strokeStyle = 'rgba(15, 20, 28, 0.85)';
        octx.strokeText(t.text, p.x, p.y);
        octx.fillStyle = t.color || '#f5edd6';
        octx.fillText(t.text, p.x, p.y);
      }
    }

    octx.restore();
  }

  function resetCamera(){
    EX3D.yaw = 0.55;
    EX3D.pitch = 0.72;
    EX3D.dist = 1.95;
    EX3D.targetX = 0;
    EX3D.targetZ = 0;
  }

  function wireControls(){
    if(EX3D.wired) return;
    EX3D.wired = true;

    const cvs = document.getElementById('explorer3dCanvas');
    const exag = document.getElementById('explorer3dExag');
    const exagVal = document.getElementById('explorer3dExagVal');
    const water = document.getElementById('explorer3dWater');
    const resetBtn = document.getElementById('explorer3dReset');
    const closeBtn = document.getElementById('explorer3dClose');

    if(cvs){
      cvs.addEventListener('contextmenu', e => e.preventDefault());
      cvs.addEventListener('pointerdown', e => {
        EX3D.dragging = true;
        EX3D.panning = (e.button === 2 || e.shiftKey);
        EX3D.lastX = e.clientX;
        EX3D.lastY = e.clientY;
        cvs.setPointerCapture(e.pointerId);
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
          EX3D.targetX -= (dx * cosY + dy * sinY) * scale;
          EX3D.targetZ -= (-dx * sinY + dy * cosY) * scale;
        } else {
          EX3D.yaw -= dx * 0.007;
          EX3D.pitch = Math.max(0.12, Math.min(1.48, EX3D.pitch + dy * 0.007));
        }
      });
      const endDrag = () => { EX3D.dragging = false; EX3D.panning = false; };
      cvs.addEventListener('pointerup', endDrag);
      cvs.addEventListener('pointercancel', endDrag);
      cvs.addEventListener('wheel', e => {
        e.preventDefault();
        EX3D.dist = Math.max(0.4, Math.min(4.5, EX3D.dist * (1 + e.deltaY * 0.001)));
      }, { passive: false });
    }

    if(exag){
      exag.addEventListener('input', () => {
        EX3D.exaggeration = parseFloat(exag.value) || 1.0;
        if(exagVal) exagVal.textContent = EX3D.exaggeration.toFixed(1) + '×';
      });
    }
    if(water){
      water.addEventListener('change', () => {
        EX3D.showWater = !!water.checked;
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
    modal.classList.add('open');
    EX3D.open = true;
    const ok = initGL(cvs);
    if(!ok){
      const err = document.getElementById('explorer3dError');
      if(err) err.style.display = 'block';
      return;
    }
    cancelAnimationFrame(EX3D.animId);
    EX3D.animId = requestAnimationFrame(drawFrame);
  }

  function closeExplorer3D(){
    const modal = document.getElementById('explorer3dModal');
    if(modal) modal.classList.remove('open');
    EX3D.open = false;
    cancelAnimationFrame(EX3D.animId);
    EX3D.animId = 0;
    EX3D.dragging = false;
    EX3D.panning = false;
    const topActions = document.getElementById('topActions');
    if(topActions) topActions.classList.remove('open');
  }

  window.openExplorer3D = openExplorer3D;
  window.closeExplorer3D = closeExplorer3D;

  if(typeof document !== 'undefined'){
    const btn = document.getElementById('view3dBtn');
    if(btn) btn.addEventListener('click', openExplorer3D);
  }
})();
