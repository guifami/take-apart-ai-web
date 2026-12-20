import { partName } from '../app/domain/knowledge';
import { PARTS } from '../app/domain/parts';
import type { SceneState } from '../app/ports/theater';

const ADDRESS = 'guifami.github.io/take-apart-ai-web';
const MARGIN = 60;

/** The picture that people share: the card on top, and under it what the AI wrote without its parts. */
export function postcard(
  photo: HTMLCanvasElement,
  side: number,
  story: string,
  { removed, dark }: SceneState,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = side;
  const pen = canvas.getContext('2d')!;
  pen.drawImage(photo, 0, 0, side, side);
  pen.fillStyle = dark ? '#f0ecff' : '#170f2e';
  pen.font = '850 84px "Hubot Sans Variable", sans-serif';
  pen.fillText('Desmonte uma IA', MARGIN, 122);

  const out = PARTS.filter((part) => removed.has(part)).map(partName);
  pen.font = '600 30px "Mona Sans Variable", sans-serif';
  const missing =
    out.length > 4 ? `${out.slice(0, 3).join(', ')} e mais ${out.length - 3}` : out.join(', ');
  pen.fillText(
    out.length ? `Escrito sem: ${missing}` : 'Escrito com todas as peças',
    MARGIN,
    side - 300,
  );

  pen.font = '520 38px "Mona Sans Variable", sans-serif';
  const lines: string[] = [''];
  for (const word of story.split(' ')) {
    const longer = `${lines[lines.length - 1]} ${word}`.trim();
    if (pen.measureText(longer).width > side - MARGIN * 2) {
      lines.push(word);
    } else {
      lines[lines.length - 1] = longer;
    }
  }
  const shown = lines.slice(-4);
  shown.forEach((line, i) => pen.fillText(line, MARGIN, side - 242 + i * 50));

  pen.font = '600 28px "Mona Sans Variable", sans-serif';
  pen.fillText(ADDRESS, MARGIN, side - 34);
  return canvas;
}
