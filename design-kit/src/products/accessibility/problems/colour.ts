// Colour maths for the accessibility checks: contrast, colour blindness. Numbers in and out.

import { lin, lum } from '../../../kit-ui/contrast.ts';

export type RGB = [number, number, number];

const unlin = (v: number) => {
  const c = v <= 0.0031308 ? v * 12.92 : 1.055 * Math.max(v, 0) ** (1 / 2.4) - 0.055;
  return Math.round(Math.min(1, Math.max(0, c)) * 255);
};
export const contrast = (a: RGB, b: RGB) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};
// A colour with some see-through laid over a solid one.
export const over = (fg: RGB, alpha: number, bg: RGB): RGB => [
  fg[0] * alpha + bg[0] * (1 - alpha),
  fg[1] * alpha + bg[1] * (1 - alpha),
  fg[2] * alpha + bg[2] * (1 - alpha)
];

// Machado, Oliveira and Fernandes (2009), full severity, applied in linear light.
export const BLINDNESS = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998]
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881]
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039]
  ]
} as const;
export type Blindness = keyof typeof BLINDNESS;
export const simulate = (rgb: RGB, kind: Blindness): RGB => {
  const l = rgb.map(lin) as RGB;
  const m = BLINDNESS[kind];
  return m.map((row) => unlin(row[0] * l[0] + row[1] * l[1] + row[2] * l[2])) as RGB;
};
