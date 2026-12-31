import { Platform } from 'react-native';
import type { Status } from '../domain/types';

/** Colours of a haberdashery drawer: lilac lining, aubergine thread, madder dye, tailor's teal, brass. */
export const C = {
  bg: '#F3EDF4', card: '#FFFFFF', tint: '#EADFEC', line: '#E3D8E5',
  ink: '#35203B', soft: '#705F76', faint: '#A596AA',
  madder: '#B02A5B', madderTint: '#FAE3EB',
  teal: '#22736C', tealTint: '#DDEFEC',
  brass: '#8A5A00', brassTint: '#FBEBC8',
  danger: '#B3261E',
};
export const STATUS_COLOR: Record<Status, { fg: string; bg: string }> = {
  planned: { fg: '#4A4C93', bg: '#E4E5F8' },
  in_progress: { fg: C.madder, bg: C.madderTint },
  on_hold: { fg: C.brass, bg: C.brassTint },
  completed: { fg: C.teal, bg: C.tealTint },
};
export const SWATCH_COLORS = ['#C2416B', '#E07B54', '#DC9A1E', '#7F9A4A', '#2F7F79', '#4C78B8', '#5A5AA6', '#8A5A9E', '#6B5A74', '#3A3340', '#B9A28A', '#E3C9D3'];
/** SF Rounded for titles, the system face for everything else. */
export const rounded = Platform.select({ web: 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif', default: 'ui-rounded' });
export const R = { sm: 10, md: 16, lg: 22 };
