import React, { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { useThemeStore } from '../../store/useThemeStore';

/**
 * Interactive technical canvas background inspired by LangChain's crisp grid/flow aesthetic.
 * Renders a living harmonic dot-matrix, orthogonal DAG signal pulses, and cursor-reactive
 * crosshair highlights tinted in AetherFlow's indigo/sky theme palette.
 */
export default function HeroFieldCanvas({ className = '', variant = 'hero' }) {
  const canvasRef = useRef(null);
  const pointerRef = useRef({ x: -9999, y: -9999, targetX: -9999, targetY: -9999, active: false });
  const reduceMotion = useReducedMotion();
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const isDark = theme === 'dark';
    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let isVisible = true;
    let cols = 0;
    let rows = 0;
    const spacing = variant === 'cta' ? 38 : 34;

    // Orthogonal signal pulses travelling along grid rails
    const pulses = [];
    const pulseCount = variant === 'cta' ? 5 : 10;

    const spawnPulse = (initial = false) => {
      const horizontal = Math.random() > 0.32;
      const speed = 0.7 + Math.random() * 1.15;
      const isSky = Math.random() > 0.62;
      const len = 56 + Math.random() * 90;

      if (horizontal) {
        const row = Math.max(1, Math.floor(Math.random() * Math.max(2, rows - 1)));
        const dir = Math.random() > 0.4 ? 1 : -1;
        return {
          horizontal: true,
          x: initial ? Math.random() * width : dir > 0 ? -len : width + len,
          y: row * spacing,
          dir,
          speed,
          len,
          color: isSky
            ? isDark ? '56, 189, 248' : '2, 132, 199'
            : isDark ? '129, 140, 248' : '79, 70, 229'
        };
      }

      const col = Math.max(1, Math.floor(Math.random() * Math.max(2, cols - 1)));
      const dir = Math.random() > 0.5 ? 1 : -1;
      return {
        horizontal: false,
        x: col * spacing,
        y: initial ? Math.random() * height : dir > 0 ? -len : height + len,
        dir,
        speed: speed * 0.85,
        len,
        color: isSky
          ? isDark ? '56, 189, 248' : '2, 132, 199'
          : isDark ? '129, 140, 248' : '79, 70, 229'
      };
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (!rect) return;
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(width / spacing) + 1;
      rows = Math.ceil(height / spacing) + 1;

      pulses.length = 0;
      for (let i = 0; i < pulseCount; i++) {
        pulses.push(spawnPulse(true));
      }
    };

    resize();

    const onResize = () => resize();
    window.addEventListener('resize', onResize, { passive: true });

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const insideY = e.clientY >= rect.top && e.clientY <= rect.bottom;
      const insideX = e.clientX >= rect.left && e.clientX <= rect.right;
      if (insideX && insideY) {
        pointerRef.current.targetX = e.clientX - rect.left;
        pointerRef.current.targetY = e.clientY - rect.top;
        pointerRef.current.active = true;
      } else if (pointerRef.current.active) {
        pointerRef.current.active = false;
        pointerRef.current.targetX = -9999;
        pointerRef.current.targetY = -9999;
      }
    };
    const onLeave = () => {
      pointerRef.current.active = false;
      pointerRef.current.targetX = -9999;
      pointerRef.current.targetY = -9999;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 }
    );
    observer.observe(canvas);

    // Theme-matched color tokens
    const baseLineRGB = isDark ? '148, 163, 184' : '71, 85, 105';
    const accentIndigo = isDark ? '129, 140, 248' : '79, 70, 229';
    const accentSky = isDark ? '56, 189, 248' : '2, 132, 199';
    const accentEmerald = isDark ? '52, 211, 153' : '5, 150, 105';

    const drawFrame = (timeMs) => {
      const t = timeMs * 0.00055;
      ctx.clearRect(0, 0, width, height);

      // Smooth pointer interpolation
      const p = pointerRef.current;
      p.x += (p.targetX - p.x) * (p.active ? 0.14 : 0.08);
      p.y += (p.targetY - p.y) * (p.active ? 0.14 : 0.08);

      // 1. Soft atmospheric ambient glows moving organically behind the grid
      const glow1X = width * (0.28 + Math.sin(t * 0.7) * 0.08);
      const glow1Y = height * (0.22 + Math.cos(t * 0.55) * 0.06);
      const g1 = ctx.createRadialGradient(glow1X, glow1Y, 0, glow1X, glow1Y, Math.max(width * 0.42, 320));
      g1.addColorStop(0, isDark ? 'rgba(99, 102, 241, 0.16)' : 'rgba(99, 102, 241, 0.10)');
      g1.addColorStop(0.55, isDark ? 'rgba(99, 102, 241, 0.04)' : 'rgba(99, 102, 241, 0.025)');
      g1.addColorStop(1, 'rgba(99, 102, 241, 0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, width, height);

      const glow2X = width * (0.76 + Math.cos(t * 0.6) * 0.07);
      const glow2Y = height * (0.34 + Math.sin(t * 0.5) * 0.08);
      const g2 = ctx.createRadialGradient(glow2X, glow2Y, 0, glow2X, glow2Y, Math.max(width * 0.36, 260));
      g2.addColorStop(0, isDark ? 'rgba(56, 189, 248, 0.11)' : 'rgba(14, 165, 233, 0.08)');
      g2.addColorStop(0.6, isDark ? 'rgba(56, 189, 248, 0.025)' : 'rgba(14, 165, 233, 0.02)');
      g2.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, width, height);

      // Ambient radial glows omitted near cursor for crisp precision hover (crosshairs + links only)

      // 2. Ultra-subtle structural lattice hairlines (every 2nd line)
      ctx.lineWidth = 1;
      ctx.strokeStyle = isDark ? `rgba(${baseLineRGB}, 0.055)` : `rgba(${baseLineRGB}, 0.065)`;
      ctx.beginPath();
      for (let c = 0; c <= cols; c += 2) {
        const x = c * spacing + 0.5;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let r = 0; r <= rows; r += 2) {
        const y = r * spacing + 0.5;
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();

      // 3. Harmonic flowing dot-matrix + cursor proximity crosshairs
      const hoveredNodes = [];
      const hoverRadius = 155;

      for (let r = 0; r <= rows; r++) {
        const baseY = r * spacing;
        const normY = baseY / height;
        // Fade gently near extreme bottom edge
        const edgeFadeY = Math.min(1, (1 - normY) * 2.4 + 0.15);

        for (let c = 0; c <= cols; c++) {
          const baseX = c * spacing;

          // Harmonic wave field gives a living fluid motion
          const wave =
            Math.sin(c * 0.28 + t * 2.1 + Math.cos(r * 0.22 - t * 1.4)) * 0.5 +
            Math.sin((c + r) * 0.16 - t * 1.2) * 0.5;
          const intensity = Math.max(0, (wave + 1) * 0.5);

          // Cursor proximity influence
          const dx = baseX - p.x;
          const dy = baseY - p.y;
          const dist = Math.hypot(dx, dy);
          const prox = dist < hoverRadius ? 1 - dist / hoverRadius : 0;
          const easedProx = prox * prox * (3 - 2 * prox);

          // Subtle physical displacement near cursor
          const disp = easedProx * 5.5;
          const angle = dist > 0.01 ? Math.atan2(dy, dx) : 0;
          const drawX = baseX + Math.cos(angle) * disp;
          const drawY = baseY + Math.sin(angle) * disp + wave * 1.6;

          const baseAlpha = (isDark ? 0.11 : 0.14) + intensity * (isDark ? 0.22 : 0.16);
          const alpha = Math.min(0.95, baseAlpha * edgeFadeY + easedProx * 0.68);

          if (easedProx > 0.28) {
            hoveredNodes.push({ x: drawX, y: drawY, prox: easedProx });
          }

          if (easedProx > 0.35 || (intensity > 0.88 && (c + r) % 3 === 0)) {
            // Precision crosshair '+' tick for active/wave-peak nodes
            const arm = 2.2 + easedProx * 3.2;
            const color = easedProx > 0.45
              ? (c + r) % 2 === 0 ? accentIndigo : accentSky
              : (c * 7 + r * 3) % 11 === 0 ? accentEmerald : accentIndigo;
            ctx.strokeStyle = `rgba(${color}, ${Math.min(0.88, alpha)})`;
            ctx.lineWidth = easedProx > 0.45 ? 1.2 : 1;
            ctx.beginPath();
            ctx.moveTo(drawX - arm, drawY);
            ctx.lineTo(drawX + arm, drawY);
            ctx.moveTo(drawX, drawY - arm);
            ctx.lineTo(drawX, drawY + arm);
            ctx.stroke();
          } else {
            // Crisp minimal dot
            const radius = 0.9 + intensity * 0.85 + easedProx * 1.2;
            const useIndigo = intensity > 0.62;
            ctx.fillStyle = useIndigo
              ? `rgba(${accentIndigo}, ${alpha * 0.85})`
              : `rgba(${baseLineRGB}, ${alpha * 0.72})`;
            ctx.beginPath();
            ctx.arc(drawX, drawY, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 4. Faint hairline links connecting cursor-activated nodes (graph edge feel)
      if (hoveredNodes.length > 1) {
        ctx.lineWidth = 0.8;
        for (let i = 0; i < hoveredNodes.length; i++) {
          const a = hoveredNodes[i];
          for (let j = i + 1; j < hoveredNodes.length; j++) {
            const b = hoveredNodes[j];
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d > 8 && d < spacing * 1.8) {
              const linkAlpha = Math.min(a.prox, b.prox) * (isDark ? 0.32 : 0.24);
              ctx.strokeStyle = `rgba(${accentIndigo}, ${linkAlpha})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      // 5. Orthogonal DAG signal pulses moving cleanly along rails
      for (let i = 0; i < pulses.length; i++) {
        const pulse = pulses[i];
        if (!reduceMotion) {
          if (pulse.horizontal) {
            pulse.x += pulse.dir * pulse.speed;
            if ((pulse.dir > 0 && pulse.x - pulse.len > width) || (pulse.dir < 0 && pulse.x + pulse.len < 0)) {
              pulses[i] = spawnPulse(false);
              continue;
            }
          } else {
            pulse.y += pulse.dir * pulse.speed;
            if ((pulse.dir > 0 && pulse.y - pulse.len > height) || (pulse.dir < 0 && pulse.y + pulse.len < 0)) {
              pulses[i] = spawnPulse(false);
              continue;
            }
          }
        }

        const x0 = pulse.x;
        const y0 = pulse.y;
        const x1 = pulse.horizontal ? pulse.x - pulse.dir * pulse.len : pulse.x;
        const y1 = pulse.horizontal ? pulse.y : pulse.y - pulse.dir * pulse.len;

        const grad = ctx.createLinearGradient(x0, y0, x1, y1);
        grad.addColorStop(0, `rgba(${pulse.color}, ${isDark ? 0.72 : 0.55})`);
        grad.addColorStop(0.35, `rgba(${pulse.color}, ${isDark ? 0.28 : 0.22})`);
        grad.addColorStop(1, `rgba(${pulse.color}, 0)`);

        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // Bright head dot
        ctx.fillStyle = `rgba(${pulse.color}, ${isDark ? 0.9 : 0.75})`;
        ctx.beginPath();
        ctx.arc(x0, y0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    if (reduceMotion) {
      drawFrame(2400);
    } else {
      const tick = (now) => {
        if (isVisible) drawFrame(now);
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
      observer.disconnect();
    };
  }, [theme, reduceMotion, variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
