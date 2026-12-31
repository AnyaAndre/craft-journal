import { useEffect, useId, useState } from 'react';
import { Image, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Path, Pattern, Rect } from 'react-native-svg';
import type { ActivityType, Data, Fabric, Kind, Project, Swatch as SwatchT } from '../domain/types';
import { photoUri } from '../store/photos';
import type { IconType } from './basics';
import { CRAFT_ICON, Hook, KIND_ICON, Needles, Swatching, YarnBall } from './craftIcons';
import { Camera, Cart, Droplets, Idea, Join, Learn, Needle, Ruler, Scissors, ScissorsLine, Search, Shapes, Store, Undo, Wash, Waves, Wind } from './icons';
import { C } from './theme';

export const ACTIVITY_ICON: Record<ActivityType, IconType> = {
  sew_machine: Needle, serger: Waves, cut_fabric: Scissors, cut_pattern: ScissorsLine, draft_pattern: Ruler,
  knit: Needles, crochet: Hook, swatch: Swatching, yarn_inspiration: Idea, learn: Learn, wind_yarn: Wind, prep_yarn: YarnBall,
  yarn_store: Store, yarn_online: Cart, frog: Undo, seam_pieces: Join, weave_ends: Waves, block: Shapes, wash_finish: Droplets, photograph: Camera,
  prewash: Wash, patterns_search: Search, store_visit: Store, online_shopping: Cart,
};

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;
const W = '#FFFFFF';

const KNITTED: SwatchT['pattern'][] = ['knit', 'marled', 'striping'];
/** Stocking stitch: each stitch is two leaning loops that meet in a V. Two stitches wide, two rows high. */
const loops = (pick: (col: number, row: number, side: number) => boolean) => [0, 1].flatMap(col => [-1, 0, 1].flatMap(row => [0, 1].map(side => {
  if (!pick(col, (row + 2) % 2, side)) return '';
  const x = col * 12, y = row * 12, a = x + (side ? 11.4 : 0.6), b = x + (side ? 6.4 : 5.6);
  return `M${a} ${y + 1} Q${(a + b) / 2} ${y + 3} ${b} ${y + 8.5} L${b} ${y + 13.5} Q${(a + b) / 2} ${y + 11} ${a} ${y + 7} Z`;
}))).join(' ');
const ALL_LOOPS = loops(() => true), MARL = loops((c, r, side) => (c + r + side) % 2 === 0), STRIPE = loops((_c, r) => r === 0);

/** A drawn piece of cloth, so a fabric looks like fabric before it has a photo. */
export function Swatch({ swatch, scale = 1 }: { swatch: SwatchT; scale?: number }) {
  const id = `p${useId().replace(/\W/g, '')}`;
  const n = 24 * scale;
  return (
    <Svg style={fill} width="100%" height="100%" aria-hidden>
      <Rect width="100%" height="100%" fill={swatch.color} />
      {swatch.pattern === 'plain' ? null : (
        <>
          <Defs>
            <Pattern id={id} patternUnits="userSpaceOnUse" width={n} height={n} viewBox="0 0 24 24">
              {swatch.pattern === 'gingham' ? <><Rect width={12} height={24} fill={W} opacity={0.5} /><Rect width={24} height={12} fill={W} opacity={0.5} /></> : null}
              {swatch.pattern === 'stripe' ? <><Rect x={2} width={7} height={24} fill={W} opacity={0.75} /><Rect x={14} width={2} height={24} fill={W} opacity={0.75} /></> : null}
              {swatch.pattern === 'dots' ? <><Circle cx={6} cy={6} r={2.8} fill={W} opacity={0.9} /><Circle cx={18} cy={18} r={2.8} fill={W} opacity={0.9} /></> : null}
              {swatch.pattern === 'check' ? <><Rect x={10} width={3} height={24} fill={W} opacity={0.5} /><Rect y={10} width={24} height={3} fill={W} opacity={0.5} /><Rect x={21} width={1} height={24} fill={W} opacity={0.6} /><Rect y={21} width={24} height={1} fill={W} opacity={0.6} /></> : null}
              {swatch.pattern === 'herringbone' ? <Path d="M0 6 L12 0 L24 6 M0 14 L12 8 L24 14 M0 22 L12 16 L24 22 M0 30 L12 24 L24 30 M0 -2 L12 -8 L24 -2" stroke={W} strokeOpacity={0.45} strokeWidth={2.6} fill="none" /> : null}
              {KNITTED.includes(swatch.pattern) ? <><Rect width={24} height={24} fill="#000" opacity={0.28} /><Path d={ALL_LOOPS} fill={swatch.color} /></> : null}
              {swatch.pattern === 'marled' ? <Path d={MARL} fill={W} opacity={0.45} /> : null}
              {swatch.pattern === 'striping' ? <Path d={STRIPE} fill={W} opacity={0.6} /> : null}
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${id})`} />
        </>
      )}
    </Svg>
  );
}

/** The zigzag that pinking shears leave, along the bottom of a swatch. */
export function PinkedEdge({ color = C.card }: { color?: string }) {
  const id = `z${useId().replace(/\W/g, '')}`;
  return (
    <Svg style={{ position: 'absolute', left: 0, right: 0, bottom: -1 }} width="100%" height={8} aria-hidden>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" width={12} height={8} viewBox="0 0 12 8"><Path d="M0 8 L0 7 L6 0 L12 7 L12 8 Z" fill={color} /></Pattern>
      </Defs>
      <Rect width="100%" height={8} fill={`url(#${id})`} />
    </Svg>
  );
}

export function usePhoto(id?: string) {
  const [uri, set] = useState<string>();
  useEffect(() => {
    let live = true;
    set(undefined);
    if (id) photoUri(id).then(u => { if (live) set(u); }, () => {});
    return () => { live = false; };
  }, [id]);
  return uri;
}
export function Photo({ id, label }: { id: string; label?: string }) {
  const uri = usePhoto(id);
  return uri ? <Image source={{ uri }} style={[fill, { width: '100%', height: '100%' }]} resizeMode="cover" accessibilityLabel={label} /> : <View style={[fill, { backgroundColor: C.tint }]} />;
}

function KindMark({ kind, size }: { kind: Kind; size: number }) {
  const Icon = KIND_ICON[kind];
  return <View style={[fill, { alignItems: 'center', justifyContent: 'center' }]}><Icon size={size} color="#fff" strokeWidth={1.7} /></View>;
}

export const FabricImage = ({ fabric, style, scale }: { fabric: Fabric; style?: StyleProp<ViewStyle>; scale?: number }) => (
  <View style={[{ overflow: 'hidden', backgroundColor: fabric.swatch.color }, style]}>
    {fabric.photo ? <Photo id={fabric.photo} label={fabric.name} /> : <Swatch swatch={fabric.swatch} scale={scale} />}
    {fabric.photo || fabric.kind === 'fabric' || fabric.kind === 'yarn' ? null : <KindMark kind={fabric.kind} size={40 * (scale ?? 1)} />}
  </View>
);

/** Finished photo, then inspiration photo, then the project's own fabrics, then a plain cover. */
export function ProjectImage({ project, data, style, iconSize = 44 }: { project: Project; data: Data; style?: StyleProp<ViewStyle>; iconSize?: number }) {
  const photo = project.resultPhoto ?? project.refPhoto;
  const fabrics = data.allocations.filter(a => a.projectId === project.id).map(a => data.fabrics.find(f => f.id === a.fabricId)!).filter(f => f?.kind === 'fabric' || f?.kind === 'yarn').slice(0, 3);
  const Icon = CRAFT_ICON[project.craft];
  return (
    <View style={[{ overflow: 'hidden', backgroundColor: C.tint, flexDirection: 'row' }, style]}>
      {photo ? <Photo id={photo} label={project.name} /> : (
        <>
          {fabrics.map((f, i) => <FabricImage key={f.id + i} fabric={f} style={{ flex: 1 }} />)}
          <View style={[fill, { alignItems: 'center', justifyContent: 'center' }]}>
            <View style={{ width: iconSize * 1.7, height: iconSize * 1.7, borderRadius: iconSize, backgroundColor: '#FFFFFFE8', alignItems: 'center', justifyContent: 'center' }}>
              <Icon size={iconSize} color={fabrics[0]?.swatch.color ?? C.madder} strokeWidth={1.6} />
            </View>
          </View>
        </>
      )}
    </View>
  );
}
