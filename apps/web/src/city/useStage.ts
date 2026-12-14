/* Хотын зургийг чирэх, ойртуулах. Хулганаар чирнэ, дугуйгаар ойртуулна, сумаар хөдөлгөнө. */
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import type { Pt } from './layout.js';

const MAX = 2.4;
const ZERO: Pt = { x: 0, y: 0 };
const clampZoom = (z: number) => Math.min(MAX, Math.max(1, Math.round(z * 100) / 100));

export function useStage({ w, h, cy }: { w: number; h: number; cy: number }, scrolls: boolean) {
  const svg = useRef<SVGSVGElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState(ZERO);
  const [dragging, setDragging] = useState(false);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const drag = useRef<{ id: number; from: Pt; pan: Pt; moved: boolean } | null>(null);
  const justDragged = useRef(false);

  /* Ойртуулсан хэмжээнээс гадна 15% сул зай */
  const clamp = (p: Pt, z = zoom): Pt => {
    const limit = (side: number) => (side - side / z) / 2 + side * 0.15;
    return { x: Math.min(limit(w), Math.max(-limit(w), p.x)), y: Math.min(limit(h), Math.max(-limit(h), p.y)) };
  };
  const zoomTo = (z: number) => { const next = clampZoom(z); setZoom(next); setPan((p) => clamp(p, next)); };
  const reset = () => { setZoom(1); setPan(ZERO); };

  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      setBox({ w: width, h: height });
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, []);

  /* Гүйлгэдэг хуудсанд дугуй нь хуудсыг гүйлгэнэ, Ctrl дарвал ойртуулна */
  const wheel = useRef<(e: WheelEvent) => void>(() => {});
  wheel.current = (e) => {
    if (scrolls && !e.ctrlKey) return;
    e.preventDefault();
    zoomTo(zoom - Math.sign(e.deltaY) * 0.12);
  };
  useEffect(() => {
    const el = svg.current;
    const on = (e: WheelEvent) => wheel.current(e);
    el?.addEventListener('wheel', on, { passive: false });
    return () => el?.removeEventListener('wheel', on);
  }, []);

  /** Дэлгэцийн нэг пиксел хэдэн зургийн нэгж вэ */
  const unit = box.w && box.h ? Math.max(w / zoom / box.w, h / zoom / box.h) : 1.4;

  const onPointerUp = (e: PointerEvent<SVGSVGElement>) => {
    const moved = drag.current?.moved;
    drag.current = null;
    if (!moved) return;
    /* Чирсний дараах товшилт гэр нээх ёсгүй */
    justDragged.current = true;
    setTimeout(() => { justDragged.current = false; }, 0);
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return {
    zoom, unit, dragging, zoomTo, reset,
    /** Зургийн цэгийг дэлгэцийн байрлал болгоно (тайзны зүүн дээд буланаас) */
    project: (p: Pt): Pt => {
      const ctm = svg.current?.getScreenCTM();
      const stage = svg.current?.parentElement?.getBoundingClientRect();
      if (!ctm || !stage) return ZERO;
      return { x: p.x * ctm.a + ctm.e - stage.left, y: p.y * ctm.d + ctm.f - stage.top };
    },
    svgProps: {
      ref: svg,
      viewBox: `${pan.x - w / zoom / 2} ${cy + pan.y - h / zoom / 2} ${w / zoom} ${h / zoom}`,
      onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
        if (e.button === 0) drag.current = { id: e.pointerId, from: { x: e.clientX, y: e.clientY }, pan, moved: false };
      },
      onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
        const d = drag.current;
        if (!d || d.id !== e.pointerId) return;
        const dx = e.clientX - d.from.x;
        const dy = e.clientY - d.from.y;
        if (!d.moved) {
          if (Math.hypot(dx, dy) < 5) return;      /* жижиг хөдөлгөөн бол товшилт */
          d.moved = true;
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
        }
        setPan(clamp({ x: d.pan.x - dx * unit, y: d.pan.y - dy * unit }));
      },
      onPointerUp,
      onPointerCancel: onPointerUp,
      onClickCapture: (e: MouseEvent) => { if (justDragged.current) { e.stopPropagation(); e.preventDefault(); } },
      onKeyDown: (e: KeyboardEvent<SVGSVGElement>) => {
        if (e.target !== e.currentTarget) return;  /* гэр дээр фокустай бол гэрийн товч */
        const step = 60 / zoom;
        const move: Record<string, Pt> = {
          ArrowLeft: { x: -step, y: 0 }, ArrowRight: { x: step, y: 0 }, ArrowUp: { x: 0, y: -step }, ArrowDown: { x: 0, y: step },
        };
        const m = move[e.key];
        if (m) { e.preventDefault(); setPan((p) => clamp({ x: p.x + m.x, y: p.y + m.y })); }
        else if (e.key === 'Home' || e.key === '0') { e.preventDefault(); reset(); }
      },
    },
  };
}
