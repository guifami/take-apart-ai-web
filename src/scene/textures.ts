import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import { BOARD, CHIP, MEMORIES, PHASES, dice } from './layout';

type Paint = (pen: CanvasRenderingContext2D, width: number, height: number) => void;

/** Every image of the scene is drawn here, by code. Nothing is downloaded. */
export function painted(width: number, height: number, paint: Paint, color = true): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d')!, width, height);
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  if (color) {
    texture.colorSpace = SRGBColorSpace;
  }
  return texture;
}

const repeated = (texture: CanvasTexture, x: number, y: number): CanvasTexture => {
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(x, y);
  return texture;
};

/** Fine grain. No real surface is perfectly even. */
export function grain(repeat: number, low: number, high: number, seed = 5): Texture {
  const random = dice(seed);
  const texture = painted(
    256,
    256,
    (pen, width, height) => {
      const image = pen.createImageData(width, height);
      for (let i = 0; i < image.data.length; i += 4) {
        const value = low + (high - low) * random();
        image.data[i] = image.data[i + 1] = image.data[i + 2] = value;
        image.data[i + 3] = 255;
      }
      pen.putImageData(image, 0, 0);
    },
    false,
  );
  return repeated(texture, repeat, repeat);
}

/** The long scratches of brushed metal. */
export function brushed(repeatX: number, repeatY: number): Texture {
  const random = dice(11);
  const texture = painted(
    512,
    512,
    (pen, width, height) => {
      pen.fillStyle = '#808080';
      pen.fillRect(0, 0, width, height);
      for (let i = 0; i < 5200; i++) {
        const light = 90 + random() * 90;
        pen.fillStyle = `rgba(${light},${light},${light},0.28)`;
        pen.fillRect(random() * width - 80, random() * height, 60 + random() * 300, 0.6 + random());
      }
    },
    false,
  );
  return repeated(texture, repeatX, repeatY);
}

export interface BoardImages {
  color: Texture;
  bump: Texture;
  /** Green holds how rough it is and blue how metallic, the way Three.js reads them. */
  surface: Texture;
}

const SIDE = 4096;

/** The copper, the holes and the white print of the circuit board. */
export function boardImages(): BoardImages {
  const width = SIDE;
  const height = Math.round((SIDE * BOARD.depth) / BOARD.length);
  const scale = width / BOARD.length;
  const x = (units: number) => (units + BOARD.length / 2) * scale;
  const y = (units: number) => (units + BOARD.depth / 2) * scale;

  const layer = (colors: {
    mask: string;
    trace: string;
    hole: string;
    ring: string;
    pad: string;
    print: string;
    pour: string;
  }): Paint => {
    return (pen) => {
      const random = dice(23);
      pen.fillStyle = colors.mask;
      pen.fillRect(0, 0, width, height);

      // Wide areas of copper under the mask.
      pen.fillStyle = colors.pour;
      for (const [left, top, w, h] of [
        [1.15, -2.05, 3.7, 3.5],
        [-4.75, -2.05, 1.7, 1.35],
        [-4.75, 0.7, 1.5, 1.2],
      ]) {
        pen.beginPath();
        pen.roundRect(x(left), y(top), w * scale, h * scale, 26);
        pen.fill();
      }

      pen.strokeStyle = colors.trace;
      pen.lineJoin = 'round';
      pen.lineCap = 'round';
      const line = (points: [number, number][], thickness = 5) => {
        pen.lineWidth = thickness;
        pen.beginPath();
        points.forEach(([px, py], i) => (i ? pen.lineTo(x(px), y(py)) : pen.moveTo(x(px), y(py))));
        pen.stroke();
      };
      // From each memory to the chip: many thin lines, some folded so that all have the same length.
      const edge = CHIP.size / 2;
      for (const memory of MEMORIES) {
        const vertical = !memory.turned;
        const direction = vertical ? Math.sign(memory.z) : -1;
        for (let i = -13; i <= 13; i++) {
          const offset = i * 0.026;
          const spread = i * 0.02;
          if (vertical) {
            const near = memory.z - direction * 0.28;
            const target = CHIP.x + (memory.x - CHIP.x) * 0.62 + spread;
            const middle = CHIP.z + direction * (edge + 0.14);
            line([
              [memory.x + offset, near],
              [memory.x + offset, near - direction * 0.02],
              [target, middle],
              [target, CHIP.z + direction * edge],
            ]);
          } else {
            const near = memory.x + 0.28;
            const target = CHIP.z + (memory.z - CHIP.z) * 0.8 + spread;
            line([
              [near, memory.z + offset],
              [near + 0.04, memory.z + offset],
              [CHIP.x - edge - 0.08, target],
              [CHIP.x - edge, target],
            ]);
          }
        }
      }
      // Buses that cross the board, with bends of 45 degrees.
      for (let bus = 0; bus < 9; bus++) {
        const startX = -4.6 + random() * 1.2;
        const startY = -1.9 + random() * 3.8;
        const run = 0.35 + random() * 0.9;
        const slope = random() > 0.5 ? 1 : -1;
        for (let i = 0; i < 9; i++) {
          const shift = i * 0.032;
          line(
            [
              [startX, startY + shift],
              [startX + run - shift * 0.4 * slope, startY + shift],
              [startX + run + 0.3 - shift * 0.4 * slope, startY + shift + 0.3 * slope],
              [startX + run + 1.1, startY + shift + 0.3 * slope],
            ],
            4,
          );
        }
      }
      // To the gold contacts of the edge.
      for (let i = 0; i < 62; i++) {
        const from = -2.65 + i * 0.062;
        line(
          [
            [from, 2.2],
            [from, 2.02 - (i % 7) * 0.012],
            [from + 0.1, 1.94 - (i % 7) * 0.012],
          ],
          4,
        );
      }

      // Holes that join the layers.
      const hole = (px: number, py: number, radius: number) => {
        pen.fillStyle = colors.ring;
        pen.beginPath();
        pen.arc(x(px), y(py), radius * scale, 0, 7);
        pen.fill();
        pen.fillStyle = colors.hole;
        pen.beginPath();
        pen.arc(x(px), y(py), radius * 0.5 * scale, 0, 7);
        pen.fill();
      };
      for (let i = 0; i < 900; i++) {
        const px = -4.9 + random() * 9.8;
        const py = -2.1 + random() * 4.2;
        const insideChip = Math.abs(px - CHIP.x) < 1.1 && Math.abs(py) < 1.1;
        if (!insideChip) {
          hole(px, py, 0.014 + random() * 0.008);
        }
      }
      for (let row = 0; row < 5; row++) {
        for (let column = 0; column < 30; column++) {
          hole(1.3 + column * 0.12, 1.52 + row * 0.1, 0.02);
        }
      }
      // Screws.
      for (const [px, py] of [
        [-4.6, -1.95],
        [4.75, -1.95],
        [4.75, 1.95],
        [-4.6, 1.95],
        [-2.0, -1.0],
        [0.8, -1.0],
        [-2.0, 1.02],
        [0.8, 1.02],
      ]) {
        hole(px, py, 0.12);
      }

      // Bare copper under the parts that can be pulled out.
      pen.fillStyle = colors.pad;
      for (const memory of MEMORIES) {
        for (let column = -6; column <= 6; column++) {
          for (let row = -4; row <= 4; row++) {
            if (Math.abs(column) < 2) {
              continue;
            }
            const [dx, dy] = memory.turned ? [row, column] : [column, row];
            pen.beginPath();
            pen.arc(x(memory.x + dx * 0.054), y(memory.z + dy * 0.054), 0.017 * scale, 0, 7);
            pen.fill();
          }
        }
      }
      for (let column = -22; column <= 22; column++) {
        for (let row = -22; row <= 22; row++) {
          if (Math.max(Math.abs(column), Math.abs(row)) > 9 || (column + row) % 2 === 0) {
            pen.beginPath();
            pen.arc(x(CHIP.x + column * 0.043), y(CHIP.z + row * 0.043), 0.013 * scale, 0, 7);
            pen.fill();
          }
        }
      }
      for (const phase of PHASES) {
        for (const side of [-1, 1]) {
          pen.fillRect(
            x(phase.x + side * 0.2 - 0.06),
            y(phase.z - 0.17),
            0.12 * scale,
            0.34 * scale,
          );
        }
      }

      // White print.
      pen.strokeStyle = pen.fillStyle = colors.print;
      pen.lineWidth = 5;
      const frame = (cx: number, cy: number, w: number, h: number) =>
        pen.strokeRect(x(cx - w / 2), y(cy - h / 2), w * scale, h * scale);
      pen.font = `600 ${0.095 * scale}px "Mona Sans Variable", sans-serif`;
      pen.textAlign = 'center';
      MEMORIES.forEach((memory, i) => {
        frame(memory.x, memory.z, memory.turned ? 0.72 : 0.9, memory.turned ? 0.9 : 0.72);
        pen.fillText(`M${i + 1}`, x(memory.x + (memory.turned ? 0.43 : 0.53)), y(memory.z - 0.3));
      });
      frame(CHIP.x, CHIP.z, 2.24, 2.24);
      PHASES.forEach((phase, i) => {
        frame(phase.x, phase.z, 0.62, 0.62);
        pen.fillText(`L${i + 1}`, x(phase.x - 0.4), y(phase.z + 0.02));
      });
      pen.font = `800 ${0.3 * scale}px "Hubot Sans Variable", sans-serif`;
      pen.textAlign = 'left';
      pen.fillText('DESMONTE UMA IA', x(1.28), y(1.48));
      pen.font = `500 ${0.085 * scale}px "Mona Sans Variable", sans-serif`;
      for (let i = 0; i < 74; i++) {
        const label = `${'RCLQU'[Math.floor(random() * 5)]}${100 + Math.floor(random() * 800)}`;
        pen.fillText(label, x(-4.6 + random() * 1.7), y(-1.8 + random() * 3.6));
      }
    };
  };

  return {
    color: painted(
      width,
      height,
      layer({
        mask: '#150d2c',
        trace: '#33215e',
        hole: '#060409',
        ring: '#a98a4e',
        pad: '#dcb45f',
        print: '#eeeaff',
        pour: '#1e1340',
      }),
    ),
    bump: painted(
      width,
      height,
      layer({
        mask: '#6a6a6a',
        trace: '#a6a6a6',
        hole: '#000000',
        ring: '#b4b4b4',
        pad: '#c4c4c4',
        print: '#b8b8b8',
        pour: '#8c8c8c',
      }),
      false,
    ),
    surface: painted(
      width,
      height,
      layer({
        mask: '#006000',
        trace: '#005400',
        hole: '#00c000',
        ring: '#0048ff',
        pad: '#0040ff',
        print: '#00b000',
        pour: '#005a00',
      }),
      false,
    ),
  };
}

/** The photograph of a silicon die: blocks of memory, rows of cores and the wires between them. */
export function dieImage(): Texture {
  return painted(1024, 900, (pen, width, height) => {
    const random = dice(41);
    pen.fillStyle = '#2b2f3f';
    pen.fillRect(0, 0, width, height);
    const block = (left: number, top: number, w: number, h: number, hue: number) => {
      pen.fillStyle = `hsl(${hue} 34% ${24 + random() * 10}%)`;
      pen.fillRect(left, top, w, h);
      const cell = 5 + Math.floor(random() * 3) * 2;
      for (let a = left + 3; a < left + w - cell; a += cell + 2) {
        for (let b = top + 3; b < top + h - cell; b += cell + 2) {
          pen.fillStyle = `hsl(${hue + random() * 26 - 13} ${30 + random() * 30}% ${28 + random() * 30}%)`;
          pen.fillRect(a, b, cell, cell * (0.5 + random() * 0.5));
        }
      }
    };
    // The frame is the interface with the memories.
    for (let i = 0; i < 16; i++) {
      block(20 + i * 62, 14, 56, 46, 36);
      block(20 + i * 62, height - 60, 56, 46, 36);
    }
    for (let i = 0; i < 12; i++) {
      block(12, 76 + i * 63, 44, 56, 36);
      block(width - 56, 76 + i * 63, 44, 56, 36);
    }
    // Eight cores, two rows of four, one for each attention head.
    for (let row = 0; row < 2; row++) {
      for (let column = 0; column < 4; column++) {
        const left = 72 + column * 222;
        const top = 80 + row * 386;
        block(left, top, 208, 84, 205);
        block(left, top + 90, 100, 150, 168);
        block(left + 106, top + 90, 102, 150, 262);
        block(left, top + 246, 208, 106, 214);
      }
    }
    pen.fillStyle = '#d7b56a';
    for (let i = 0; i < 60; i++) {
      pen.fillRect(70 + random() * 880, 70 + random() * 760, 1.5, 20 + random() * 90);
    }
  });
}

/** Words burnt by laser on black plastic. */
export function label(lines: readonly string[], mark = true): Texture {
  return painted(512, 400, (pen, width, height) => {
    pen.fillStyle = '#17181a';
    pen.fillRect(0, 0, width, height);
    const random = dice(lines.join('').length * 7 + 3);
    for (let i = 0; i < 9000; i++) {
      pen.fillStyle = `rgba(255,255,255,${random() * 0.035})`;
      pen.fillRect(random() * width, random() * height, 2, 2);
    }
    pen.fillStyle = '#8d9090';
    pen.textAlign = 'center';
    lines.forEach((line, i) => {
      pen.font = i
        ? '500 44px "Mona Sans Variable", sans-serif'
        : '800 92px "Hubot Sans Variable", sans-serif';
      pen.fillText(line, width / 2, 168 + i * 78);
    });
    if (mark) {
      pen.beginPath();
      pen.arc(52, height - 52, 15, 0, 7);
      pen.fill();
    }
  });
}

/** A soft round light, for pulses and smoke. */
export function glow(): Texture {
  return painted(128, 128, (pen) => {
    const light = pen.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, 'rgba(255,255,255,1)');
    light.addColorStop(0.35, 'rgba(255,255,255,0.42)');
    light.addColorStop(1, 'rgba(255,255,255,0)');
    pen.fillStyle = light;
    pen.fillRect(0, 0, 128, 128);
  });
}
