import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  uniform vec2 uMouse;
  uniform float uHover;
  uniform float uReducedMotion;

  attribute vec3 aSeed;
  attribute float aScale;
  attribute float aColorMix;

  varying float vColorMix;
  varying float vAlpha;
  varying float vDepth;

  // Compact 3D Simplex noise for smooth organic ribbon turbulence
  vec4 permute(vec4 x) {
    return mod(((x * 34.0) + 1.0) * x, 289.0);
  }
  vec4 taylorInvSqrt(vec4 r) {
    return 1.79284291400159 - 0.85373472095314 * r;
  }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

    vec3 i  = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);

    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);

    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;

    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));

    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;

    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);

    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);

    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);

    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));

    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);

    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;

    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  void main() {
    float t = uReducedMotion > 0.5 ? 2.4 : uTime;
    vec3 pos = position;

    // Continuous harmonic wave ribbons + organic curl morphing across 3 stacked flows
    float layerPhase = aSeed.x * 1.4;
    float streamA = sin(pos.x * 0.28 - t * 0.42 + layerPhase) * cos(pos.z * 0.42 + t * 0.26);
    float streamB = sin(pos.x * 0.52 + pos.z * 0.34 - t * 0.32 + aSeed.y * 0.6) * 0.48;

    // Smooth morph blend between sweeping ribbon crests and coiled topological folds
    float morphCycle = 0.5 + 0.5 * sin(t * 0.18);
    float noiseField = snoise(vec3(pos.x * 0.18 - t * 0.12, pos.z * 0.22 + t * 0.08, aSeed.z * 0.55));
    float noiseLateral = snoise(vec3(pos.z * 0.24 + t * 0.07, pos.x * 0.16, aSeed.y + 4.3));

    float crestHeight = mix(streamA * 1.35 + streamB, streamB * 1.3 + noiseField * 1.55, morphCycle * 0.62);
    pos.y += crestHeight;
    pos.x += noiseLateral * 0.22;
    pos.z += noiseField * 0.28;

    // Subtle pointer field ripple in projected wave coordinates
    vec2 pointerPlane = vec2(uMouse.x * 9.5, uMouse.y * 4.5);
    vec2 toPointer = vec2(pos.x - pointerPlane.x, pos.y - pointerPlane.y);
    float pointerDist = length(toPointer);
    float pointerInfluence = exp(-pointerDist * pointerDist * 0.16) * uHover;
    pos.z += pointerInfluence * 0.85;
    pos.y += pointerInfluence * 0.38 * sign(pos.y - pointerPlane.y + 0.001);

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    float dist = max(-mvPosition.z, 1.5);
    // Crisp, tiny points scaled conservatively with depth
    float baseSize = aScale * (23.5 / dist) * uPixelRatio;
    gl_PointSize = clamp(baseSize, 1.25, 4.1);

    // Smooth spatial vignette & depth fading so particles frame the hero cleanly
    float radialFade = 1.0 - smoothstep(8.2, 16.0, length(pos.xz * vec2(0.64, 1.0)));
    float depthFade = smoothstep(26.0, 5.2, dist);
    float waveCrest = smoothstep(-1.1, 1.4, crestHeight);

    vColorMix = clamp(aColorMix + waveCrest * 0.30 + pointerInfluence * 0.22, 0.0, 1.0);
    vDepth = depthFade;
    vAlpha = clamp((0.28 + waveCrest * 0.68) * radialFade * depthFade, 0.06, 0.96);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying float vColorMix;
  varying float vAlpha;
  varying float vDepth;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Sharp core + restrained atmospheric micro-halo (no muddy blobs)
    float core = smoothstep(0.42, 0.04, d);
    float glow = exp(-d * d * 12.5) * 0.72;
    float intensity = core * 0.95 + glow;

    // AetherFlow brand spectrum: deep indigo -> electric indigo -> royal purple -> subtle violet
    vec3 deepIndigo = vec3(0.310, 0.275, 0.898); // #4f46e5
    vec3 indigo     = vec3(0.388, 0.400, 0.945); // #6366f1
    vec3 purple     = vec3(0.486, 0.227, 0.929); // #7c3aed
    vec3 violet     = vec3(0.655, 0.545, 0.980); // #a78bfa

    vec3 col;
    if (vColorMix < 0.35) {
      col = mix(deepIndigo, indigo, vColorMix / 0.35);
    } else if (vColorMix < 0.72) {
      col = mix(indigo, purple, (vColorMix - 0.35) / 0.37);
    } else {
      col = mix(purple, violet, (vColorMix - 0.72) / 0.28);
    }

    float finalAlpha = intensity * vAlpha * (0.64 + vDepth * 0.36);
    gl_FragColor = vec4(col, finalAlpha);
  }
`;

const computeAdaptiveParticleCount = () => {
  if (typeof window === 'undefined') return 5600;
  const width = window.innerWidth || 1280;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 8;

  if (width < 640 || cores <= 2 || memory <= 2) return 3400;
  if (width < 1024 || cores <= 4 || memory <= 4) return 6400;
  return 11500;
};

const createWaveGeometry = (count) => {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count * 3);
  const scales = new Float32Array(count);
  const colorMix = new Float32Array(count);

  const layerCount = 3;
  const perLayer = Math.ceil(count / layerCount);
  const cols = Math.ceil(Math.sqrt(perLayer * 2.2));
  const rows = Math.max(Math.ceil(perLayer / cols), 1);

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const layer = Math.floor(i / perLayer);
    const localIdx = i % perLayer;
    const col = localIdx % cols;
    const row = Math.floor(localIdx / cols);

    const uNorm = cols > 1 ? col / (cols - 1) : 0.5; // 0..1 across width
    const vNorm = rows > 1 ? row / (rows - 1) : 0.5; // 0..1 across ribbon depth

    // Organic draped wave surface coordinates with micro-jitter (avoids uniform dots)
    const x = (uNorm - 0.5) * 23.5 + (Math.random() - 0.5) * 0.16;
    const baseCurveZ = Math.sin(uNorm * Math.PI * 2.0 + layer * 0.9) * 1.35;
    const z = (vNorm - 0.5) * 8.2 + (layer - 1) * 1.85 + baseCurveZ + (Math.random() - 0.5) * 0.14;
    const y = (layer - 1) * 0.42 + Math.cos(uNorm * Math.PI * 1.5 + layer) * 0.35 + (Math.random() - 0.5) * 0.08;

    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;

    seeds[i3] = layer * 1.2 + vNorm * 0.6;
    seeds[i3 + 1] = uNorm * Math.PI * 2.0;
    seeds[i3 + 2] = layer * 2.5 + vNorm * 3.0;

    // Tiny crisp micro-particles with slight organic variance
    scales[i] = 0.72 + Math.random() * 0.62;
    colorMix[i] = Math.min(1, Math.max(0, layer * 0.25 + vNorm * 0.42 + Math.random() * 0.18));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
  geometry.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));
  return geometry;
};

export default function ParticleBackground({ className = '' }) {
  const containerRef = useRef(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return undefined;

    const motionQuery = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    let prefersReducedMotion = Boolean(motionQuery?.matches);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'high-performance'
      });
    } catch {
      // Graceful fallback if WebGL context is unavailable
      return undefined;
    }

    const lowPowerDevice = (navigator.hardwareConcurrency || 8) <= 4 || (window.innerWidth || 1280) < 768;
    const maxRatio = lowPowerDevice ? 1.5 : 2;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, maxRatio);

    renderer.setPixelRatio(pixelRatio);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      48,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      60
    );
    camera.position.set(0, 1.35, 11.4);
    camera.lookAt(0, -0.2, 0);

    const particleCount = computeAdaptiveParticleCount();
    const geometry = createWaveGeometry(particleCount);

    const uniforms = {
      uTime: { value: 0 },
      uPixelRatio: { value: pixelRatio },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uHover: { value: 0 },
      uReducedMotion: { value: prefersReducedMotion ? 1.0 : 0.0 }
    };

    const isDarkTheme = () => document.documentElement.classList.contains('dark');

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: isDarkTheme() ? THREE.AdditiveBlending : THREE.NormalBlending
    });

    const themeObserver = new MutationObserver(() => {
      const nextBlending = isDarkTheme() ? THREE.AdditiveBlending : THREE.NormalBlending;
      if (material.blending !== nextBlending) {
        material.blending = nextBlending;
        material.needsUpdate = true;
        if (prefersReducedMotion) renderFrame();
      }
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const points = new THREE.Points(geometry, material);
    points.rotation.x = 0.24;
    points.rotation.z = -0.06;
    scene.add(points);

    const targetMouse = new THREE.Vector2(0, 0);
    let targetHover = 0;
    let currentHover = 0;
    let isVisible = true;
    let isTabActive = !document.hidden;
    let rafId = null;

    const updateSize = () => {
      if (!container) return;
      const width = Math.max(container.clientWidth, 1);
      const height = Math.max(container.clientHeight, 1);
      const nextRatio = Math.min(window.devicePixelRatio || 1, maxRatio);
      uniforms.uPixelRatio.value = nextRatio;
      renderer.setPixelRatio(nextRatio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };

    updateSize();

    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      if (e.clientY >= rect.top - 120 && e.clientY <= rect.bottom + 120) {
        targetMouse.set(Math.max(-1, Math.min(1, nx)), Math.max(-1, Math.min(1, ny)));
        targetHover = 1;
      } else {
        targetHover = 0;
      }
    };

    const handlePointerLeave = () => {
      targetHover = 0;
    };

    let lastTimeMs = performance.now();
    let elapsedOffset = 0;

    const renderFrame = () => {
      const now = performance.now();
      const delta = Math.min((now - lastTimeMs) / 1000, 0.05);
      lastTimeMs = now;
      elapsedOffset += delta;
      uniforms.uTime.value = elapsedOffset;

      // Smooth exponential damping for mouse tilt & wave interaction
      uniforms.uMouse.value.x += (targetMouse.x - uniforms.uMouse.value.x) * 0.05;
      uniforms.uMouse.value.y += (targetMouse.y - uniforms.uMouse.value.y) * 0.05;
      currentHover += (targetHover - currentHover) * 0.04;
      uniforms.uHover.value = currentHover;

      if (!prefersReducedMotion) {
        const baseRotY = Math.sin(elapsedOffset * 0.12) * 0.09;
        const baseRotX = 0.24 + Math.cos(elapsedOffset * 0.10) * 0.03;
        points.rotation.y = baseRotY + uniforms.uMouse.value.x * 0.08;
        points.rotation.x = baseRotX - uniforms.uMouse.value.y * 0.06;
      }

      renderer.render(scene, camera);
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const startLoop = () => {
      if (prefersReducedMotion || !isVisible || !isTabActive) {
        renderFrame();
        return;
      }
      if (rafId !== null) return;
      lastTimeMs = performance.now();
      const tick = () => {
        if (prefersReducedMotion || !isVisible || !isTabActive) {
          rafId = null;
          return;
        }
        renderFrame();
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      isTabActive = !document.hidden;
      if (isTabActive) startLoop();
      else stopLoop();
    };

    const handleMotionChange = (e) => {
      prefersReducedMotion = e.matches;
      uniforms.uReducedMotion.value = prefersReducedMotion ? 1.0 : 0.0;
      stopLoop();
      startLoop();
    };

    const resizeObserver = new ResizeObserver(() => {
      updateSize();
      if (prefersReducedMotion) renderFrame();
    });
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisible = Boolean(entries[0]?.isIntersecting);
        if (isVisible) startLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(container);

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    motionQuery?.addEventListener?.('change', handleMotionChange);

    startLoop();

    return () => {
      stopLoop();
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      themeObserver.disconnect();
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('pointerleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      motionQuery?.removeEventListener?.('change', handleMotionChange);

      scene.remove(points);
      geometry.dispose();
      material.dispose();
      renderer.dispose();

      if (renderer.domElement?.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}
    />
  );
}
