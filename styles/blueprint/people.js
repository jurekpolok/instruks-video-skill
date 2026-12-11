// Blueprint figures for the THEME_HOOKS.drawPerson hook: pure light-line drawings (outline only, one thin blue tint, one stroke width,
// simple face marks). Reuses the tech-line figure builder (same anatomy: plain arms, mitten hands, profile walking) with an outline palette.
// The theme turns the fg layer into line art by edge detection, so the figure is drawn as tint fills (edges become the outline) plus
// explicit light strokes for the inner lines.
import { figure } from '../tech-line/people.js';

const LINE = '#eaf4ff', TINT = '#2a63ad', TINT2 = '#3270b8', TINT_FAR = '#245a9f';
const PAL = {
  ink: LINE, lw: 3.4, shadow: null, shadowA: 0,
  colors: L => ({ shirt: TINT2, shirtFar: TINT_FAR, skin: TINT, skinFar: TINT_FAR, hair: TINT_FAR, trousers: TINT, trFar: TINT_FAR, shoe: TINT_FAR, yel: '#3d7fc9', mitt: TINT, white: '#3a78c0', mouth: TINT_FAR, band: '#4a8bd0' }),
};
export function drawPerson(ctx, st) { return figure(ctx, st, PAL); }
