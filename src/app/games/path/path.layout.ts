import { Rect } from '../../core/input/pointer-router';
import { Box } from '../../domain/path/path.geometry';

/** Az útvonal doboza a játéktéren belül: fent hely a haladásjelzőnek, jobbra a háznak. */
export function pathBox(bounds: Rect, widthPx: number): Box {
  const pad = widthPx / 2 + 16;
  const top = bounds.y + Math.max(bounds.height * 0.2, 90);
  const left = bounds.x + Math.max(bounds.width * 0.08, pad);
  const right = bounds.x + bounds.width - Math.max(bounds.width * 0.12, pad + 40);
  const bottom = bounds.y + bounds.height - Math.max(bounds.height * 0.1, pad);
  return {
    x: left,
    y: top,
    width: Math.max(100, right - left),
    height: Math.max(100, bottom - top),
  };
}
