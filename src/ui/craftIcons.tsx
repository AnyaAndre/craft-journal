import type React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import type { Craft, Kind } from '../domain/types';
import type { IconType } from './basics';
import { Box, Layers, Shirt, Spool } from './icons';

/** Icons the icon set lacks, drawn to match it: 24 × 24, round line ends. */
const make = (draw: (sw: number) => React.ReactNode): IconType => function CraftIcon({ size = 24, color = '#000', strokeWidth = 2 }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{draw(strokeWidth)}</Svg>;
};
export const YarnBall = make(() => <><Circle cx={11} cy={11} r={8.5} /><Path d="M4 6.5c5 .5 10 4.5 12.5 11" /><Path d="M8.5 3c4.5 1.5 8.5 5 10.5 9.5" /><Path d="M2.6 12.5c3.5 0 7 2.5 8.4 7" /><Path d="M16 18c1.5 2.5 3.5 3.5 6 3" /></>);
export const Needles = make(() => <><Path d="M5 4.5 19 21" /><Path d="M19 4.5 5 21" /><Circle cx={4.2} cy={3.5} r={1.3} /><Circle cx={19.8} cy={3.5} r={1.3} /><Path d="M7 13.5c1.7 1.3 3.3 1.3 5 0s3.3-1.3 5 0" /></>);
export const Hook = make(() => <><Path d="M4 20.5 16.2 8.3" /><Path d="M16.2 8.3c1.3-1.3 1.5-2.6.7-3.4-.9-.9-2.3-.5-3 .4" /><Path d="M16.2 8.3c1.7 0 3.3-.9 3.8-2.3" /></>);
export const Swatching = make(() => <><Rect x={3} y={3} width={18} height={18} rx={2} /><Path d="M7 8l2.5 3L12 8l2.5 3L17 8" /><Path d="M7 14l2.5 3L12 14l2.5 3L17 14" /></>);

export const CRAFT_ICON: Record<Craft, IconType> = { sewing: Shirt, knitting: Needles, crochet: Hook };
export const KIND_ICON: Record<Kind, IconType> = { fabric: Layers, yarn: YarnBall, sewing: Spool, tools: Needles, other: Box };
