import type { ComponentType, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { statusLabel, type Status } from '../domain/types';
import { Forward, Plus } from './icons';
import { C, R, rounded, STATUS_COLOR } from './theme';

export type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

const kinds: Record<string, TextStyle> = {
  title: { fontFamily: rounded, fontSize: 32, fontWeight: '800', lineHeight: 38 },
  h2: { fontFamily: rounded, fontSize: 24, fontWeight: '700', lineHeight: 29 },
  h3: { fontFamily: rounded, fontSize: 18, fontWeight: '700', lineHeight: 23 },
  body: { fontSize: 16, lineHeight: 22 },
  small: { fontSize: 14, lineHeight: 19 },
  number: { fontFamily: rounded, fontSize: 28, fontWeight: '700', lineHeight: 33 },
};
export function T({ kind = 'body', soft, bold, color, style, ...p }: TextProps & { kind?: keyof typeof kinds; soft?: boolean; bold?: boolean; color?: string }) {
  const heading = kind === 'title' || kind === 'h2' || kind === 'h3';
  return <Text role={heading ? 'heading' : undefined} maxFontSizeMultiplier={1.6} {...p}
    style={[{ color: color ?? (soft ? C.soft : C.ink) }, kinds[kind], bold && { fontWeight: '600' }, style]} />;
}

export const Row = ({ children, style, gap = 8 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) =>
  <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[st.card, style]}>{children}</View>;

export function Button({ label, onPress, icon: Icon, kind = 'primary', disabled, style }: {
  label: string; onPress: () => void; icon?: IconType; kind?: 'primary' | 'quiet' | 'danger' | 'link'; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const fg = kind === 'primary' ? '#fff' : kind === 'danger' ? C.danger : C.madder;
  const bg = kind === 'primary' ? C.madder : kind === 'quiet' ? C.madderTint : 'transparent';
  return (
    <Pressable role="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [st.btn, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.7 : 1 }, kind === 'link' && { paddingHorizontal: 0, alignSelf: 'flex-start' }, style]}>
      {Icon ? <Icon size={18} color={fg} strokeWidth={2.4} /> : null}
      <Text maxFontSizeMultiplier={1.6} style={{ color: fg, fontSize: 16, fontWeight: '600', textAlign: 'center', flexShrink: 1 }}>{label}</Text>
    </Pressable>
  );
}
export const IconButton = ({ icon: Icon, label, onPress, filled, badge, style }: { icon: IconType; label: string; onPress: () => void; filled?: boolean; badge?: number; style?: StyleProp<ViewStyle> }) => (
  <Pressable role="button" accessibilityLabel={label} aria-label={label} onPress={onPress} hitSlop={4}
    style={({ pressed }) => [st.icon, { backgroundColor: filled ? C.madder : C.card, opacity: pressed ? 0.7 : 1 }, style]}>
    <Icon size={21} color={filled ? '#fff' : C.ink} strokeWidth={2.2} />
    {badge ? <View style={st.badge}><Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>{badge}</Text></View> : null}
  </Pressable>
);

export const Chip = ({ label, on, onPress, icon: Icon, style }: { label: string; on?: boolean; onPress: () => void; icon?: IconType; style?: StyleProp<ViewStyle> }) => (
  <Pressable role="button" aria-pressed={!!on} accessibilityState={{ selected: !!on }} onPress={onPress} hitSlop={{ top: 4, bottom: 4 }}
    style={({ pressed }) => [st.chip, on ? { backgroundColor: C.ink, borderColor: C.ink } : null, pressed && { opacity: 0.7 }, style]}>
    {Icon ? <Icon size={16} color={on ? '#fff' : C.soft} /> : null}
    <Text maxFontSizeMultiplier={1.5} style={{ color: on ? '#fff' : C.ink, fontSize: 15, fontWeight: on ? '600' : '400', flexShrink: 1 }}>{label}</Text>
  </Pressable>
);
export const Wrap = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;

export function Segmented<V extends string>({ options, value, onChange, label }: { options: { id: V; label: string }[]; value: V; onChange: (v: V) => void; label?: string }) {
  return (
    <View style={st.seg} role="radiogroup" aria-label={label}>
      {options.map(o => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} role="radio" aria-checked={on} onPress={() => onChange(o.id)} style={[st.segItem, on && st.segOn]}>
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2} style={{ fontSize: 14, fontWeight: on ? '700' : '500', color: on ? C.ink : C.soft }}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const StatusTag = ({ status }: { status: Status }) => (
  <View style={{ alignSelf: 'flex-start', backgroundColor: STATUS_COLOR[status].bg, borderRadius: 7, paddingHorizontal: 8, paddingVertical: 3 }}>
    <Text maxFontSizeMultiplier={1.4} style={{ color: STATUS_COLOR[status].fg, fontSize: 13, fontWeight: '600' }}>{statusLabel(status)}</Text>
  </View>
);

/** Progress drawn as a running stitch: sewn part in colour, the rest as pale tacking. */
export function Stitch({ value, color = C.madder }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <Svg width="100%" height={10} aria-hidden>
      <Line x1={3} x2="99%" y1={5} y2={5} stroke={C.line} strokeWidth={5} strokeLinecap="round" strokeDasharray="10 9" />
      {pct > 1 ? <Line x1={3} x2={`${pct * 0.99}%`} y1={5} y2={5} stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray="10 9" /> : null}
    </Svg>
  );
}

/** A tappable line inside a card. */
export function ListRow({ title, detail, right, left, onPress, last }: { title: string; detail?: string; right?: ReactNode; left?: ReactNode; onPress?: () => void; last?: boolean }) {
  return (
    <Pressable role={onPress ? 'button' : undefined} disabled={!onPress} onPress={onPress}
      style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8 }, !last && { borderBottomWidth: 1, borderColor: C.line }, pressed && { opacity: 0.6 }]}>
      {left}
      <View style={{ flex: 1 }}>
        <T>{title}</T>
        {detail ? <T kind="small" soft>{detail}</T> : null}
      </View>
      {typeof right === 'string' ? <T bold>{right}</T> : right}
      {onPress ? <Forward size={17} color={C.faint} /> : null}
    </Pressable>
  );
}

export const Fact = ({ label, value }: { label: string; value?: string }) => value
  ? <Row style={{ alignItems: 'flex-start', paddingVertical: 4 }}><T soft style={{ width: 118 }}>{label}</T><T style={{ flex: 1 }} selectable>{value}</T></Row> : null;

export function Section({ title, action, onAction, children }: { title: string; action?: string; onAction?: () => void; children: ReactNode }) {
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between', minHeight: 32 }}>
        <T kind="h3" style={{ flexShrink: 1 }}>{title}</T>
        {action ? (
          <Pressable role="button" onPress={onAction} hitSlop={8} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, opacity: pressed ? 0.6 : 1 }]}>
            <Plus size={17} color={C.madder} strokeWidth={2.6} /><T bold color={C.madder}>{action}</T>
          </Pressable>
        ) : null}
      </Row>
      {children}
    </Card>
  );
}

export function Empty({ icon: Icon, title, body, children }: { icon: IconType; title: string; body: string; children?: ReactNode }) {
  return (
    <View style={{ alignItems: 'center', paddingHorizontal: 24, paddingVertical: 40, gap: 10 }}>
      <View style={st.patch}><Icon size={38} color={C.madder} strokeWidth={1.8} /></View>
      <T kind="h2" style={{ textAlign: 'center' }}>{title}</T>
      <T soft style={{ textAlign: 'center', maxWidth: 300 }}>{body}</T>
      <View style={{ gap: 6, marginTop: 8, alignSelf: 'stretch', maxWidth: 300, width: '100%', marginHorizontal: 'auto' }}>{children}</View>
    </View>
  );
}

const st = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.md, padding: 16, gap: 8 },
  btn: { minHeight: 48, borderRadius: 14, paddingHorizontal: 18, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: C.madder, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  chip: { minHeight: 38, borderRadius: 19, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 7, flexDirection: 'row', alignItems: 'center', gap: 6, maxWidth: '100%' },
  seg: { flexDirection: 'row', backgroundColor: C.tint, borderRadius: 12, padding: 3 },
  segItem: { flex: 1, minHeight: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  segOn: { backgroundColor: C.card },
  patch: { width: 92, height: 92, borderRadius: 24, borderWidth: 2.5, borderStyle: 'dashed', borderColor: C.madder, backgroundColor: C.madderTint, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
});
