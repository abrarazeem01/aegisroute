import React, { useEffect, useRef } from 'react';

export function PointerTrail() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mqTouch = window.matchMedia('(pointer: coarse)');
    if (mqReduce.matches || mqTouch.matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const points: { x: number; y: number; alpha: number }[] = [];
    let rafId = 0;
    let lastAdd = 0;

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    const onMove = (e: PointerEvent) => {
      const now = performance.now();
      if (now - lastAdd < 16) return;
      lastAdd = now;
      points.push({ x: e.clientX, y: e.clientY, alpha: 0.75 });
      if (points.length > 22) points.shift();
    };

    const render = () => {
      ctx.clearRect(0, 0, width, height);
      for (let i = points.length - 1; i >= 0; i--) {
        const p = points[i];
        p.alpha -= 0.032;
        if (p.alpha <= 0) {
          points.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(p.x, p.y, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(2, 210, 227, ${p.alpha})`;
        ctx.fill();
        if (i > 0) {
          const prev = points[i - 1];
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(p.x, p.y);
          ctx.strokeStyle = `rgba(2, 210, 227, ${p.alpha * 0.45})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
        }
      }
      rafId = requestAnimationFrame(render);
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    rafId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-50"
    />
  );
}
