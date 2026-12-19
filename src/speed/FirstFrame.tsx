import { useLayoutEffect, useRef } from 'react';
import url from './stickered.webp';
import tiles from './tiles.json';

// Six home views of the actual stickered studio, with each colour appearing
// once per visible face. The projected tile bounds are in 600px camera space.
const views = ['URF', 'FUR', 'LDB', 'BLD', 'DBL', 'RFU'];
const sheet = new Image();
sheet.src = url;
const decoded = sheet.decode().catch(() => undefined);

export function FirstFrame({ facelets }: { facelets: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    let live = true;
    void decoded.then(() => {
      const ctx = ref.current?.getContext('2d');
      if (!live || !ctx || !sheet.naturalWidth) return;
      ctx.drawImage(sheet, 0, 0, 600, 600, 0, 0, 600, 600);
      for (let view = 1; view < views.length; view++) {
        ctx.save();
        ctx.beginPath();
        tiles.forEach((corners, i) => {
          if (views[view][Math.floor(i / 9)] !== facelets[i]) return;
          ctx.moveTo(corners[0][0], corners[0][1]);
          for (const [x, y] of corners.slice(1)) ctx.lineTo(x, y);
          ctx.closePath();
        });
        ctx.clip();
        ctx.drawImage(sheet, (view % 3) * 600, Math.floor(view / 3) * 600, 600, 600, 0, 0, 600, 600);
        ctx.restore();
      }
    });
    return () => {
      live = false;
    };
  }, [facelets]);
  return <canvas ref={ref} className="st-first" aria-hidden width={600} height={600} />;
}
