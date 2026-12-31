import { View } from 'react-native';
import { Row, T } from './basics';
import { C } from './theme';

/** Ranked horizontal bars, each labelled directly. */
export function Bars({ items, format, color = C.madder }: { items: { label: string; value: number; note?: string }[]; format: (n: number) => string; color?: string }) {
  const max = Math.max(...items.map(i => i.value), 1e-9);
  return (
    <View style={{ gap: 12 }}>
      {items.map((i, k) => (
        <View key={i.label + k} style={{ gap: 5 }}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <T kind="small" style={{ flex: 1 }}>{i.label}</T>
            {i.note ? <T kind="small" soft>{i.note}</T> : null}
            <T kind="small" bold>{format(i.value)}</T>
          </Row>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: C.bg }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(2, (i.value / max) * 100)}%`, backgroundColor: color }} /></View>
        </View>
      ))}
    </View>
  );
}

export function Columns({ items, unit }: { items: { label: string; value: number }[]; unit: string }) {
  const max = Math.max(...items.map(i => i.value), 1);
  return (
    <Row gap={4} style={{ alignItems: 'flex-end', height: 132 }}>
      {items.map(i => (
        <View key={i.label} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessible aria-label={`${i.label}: ${i.value} ${unit}`}>
          <T kind="small" bold style={{ fontSize: 13 }} maxFontSizeMultiplier={1.1}>{i.value || ''}</T>
          <View style={{ width: '72%', maxWidth: 34, height: Math.max(3, (i.value / max) * 82), borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: i.value ? C.teal : C.line }} />
          <T soft maxFontSizeMultiplier={1.1} numberOfLines={1} style={{ fontSize: 12, lineHeight: 16 }}>{items.length > 8 ? i.label.slice(0, 1) : i.label}</T>
        </View>
      ))}
    </Row>
  );
}
