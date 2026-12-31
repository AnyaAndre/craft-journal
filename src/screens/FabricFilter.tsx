import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { parseNum } from '../domain/format';
import { filterCount, fibrePct, knownBrands, matches, noFilter, type FabricFilter as FilterT } from '../domain/inventory';
import { knownMaterials } from '../domain/inventory';
import { KINDS, YARN_WEIGHTS } from '../domain/types';
import type { ScreenProps } from '../nav';
import { useData } from '../store/store';
import { useView } from '../store/view';
import { Button, Card, Chip, Row, Segmented, T, Wrap } from '../ui/basics';
import { Field, Input, Labeled, LengthInput, NumInput } from '../ui/forms';
import { X } from '../ui/icons';
import { Sheet } from '../ui/layout';
import { C } from '../ui/theme';
import { count, t, materialLabel } from '../i18n';

const noYarn = { yarnWeights: [], brands: [], color: '', minG: 0, minM: 0 };
const flip = <V,>(list: V[], v: V) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

export function FabricFilter({ navigation }: ScreenProps<'FabricFilter'>) {
  const d = useData();
  const [f, setF] = useState(useView.getState().fabricFilter);
  const found = d.fabrics.filter(x => matches(x, d.allocations, f)).length;
  const mats = knownMaterials(d, []).filter(m => d.fabrics.some(x => fibrePct(x, m) > 0) && !f.fibres.some(r => r.material === m));
  const brands = knownBrands(d);
  // Fabric length and yarn details can't both be true of one item, so setting one clears the other.
  const yarn = (x: Partial<FilterT>) => setF({ ...f, ...x, minFreeCm: 0 });
  const apply = () => { useView.setState({ fabricFilter: f }); navigation.goBack(); };
  return (
    <Sheet title={t('Filter supplies')} action={t('Apply')} onAction={apply}>
      <Labeled label={t('Status')}><Segmented value={f.status} onChange={status => setF({ ...f, status })} options={[{ id: 'all', label: t('All') }, { id: 'in_stock', label: t('In stock') }, { id: 'want', label: t('Want to buy') }]} /></Labeled>
      <Labeled label={t('Projects')}><Segmented value={f.reservation} onChange={reservation => setF({ ...f, reservation })} options={[{ id: 'all', label: t('All') }, { id: 'reserved', label: t('Reserved') }, { id: 'free', label: t('Not reserved') }]} /></Labeled>
      <Labeled label={t('Category')}><Wrap>{[{ id: 'all' as const, label: t('All') }, ...KINDS].map(k => <Chip key={k.id} label={k.label} on={f.kind === k.id} onPress={() => setF(k.id === 'all' ? { ...f, kind: 'all' } : { ...f, kind: k.id, ...(k.id === 'yarn' ? { minFreeCm: 0 } : noYarn), ...(k.id === 'fabric' ? {} : { minFreeCm: 0 }), ...(k.id === 'fabric' || k.id === 'yarn' ? {} : { fibres: [] }) })} />)}</Wrap></Labeled>
      {f.kind === 'all' || f.kind === 'fabric' ? <Labeled label={t('Fabric: at least this much available')} hint={t('Not counting what is reserved for projects.')}><LengthInput label={t('Minimum available')} value={f.minFreeCm || undefined} onChange={v => setF({ ...f, minFreeCm: v ?? 0, ...(v ? noYarn : {}) })} /></Labeled> : null}
      {f.kind === 'all' || f.kind === 'yarn' ? (
        <>
          <Labeled label={t('Yarn: at least this much available')} hint={t('Only yarn with a known weight or length per skein can match.')}>
            <Row gap={10}><NumInput label={t('Minimum available')} unit={t('g')} digits={0} value={f.minG || undefined} onChange={v => yarn({ minG: v ?? 0 })} /><NumInput label={t('Minimum available')} unit={t('m')} digits={0} value={f.minM || undefined} onChange={v => yarn({ minM: v ?? 0 })} /></Row>
          </Labeled>
          <Labeled label={t('Yarn weight')}><Wrap>{YARN_WEIGHTS.map(w => <Chip key={w.id} label={w.label} on={f.yarnWeights.includes(w.id)} onPress={() => yarn({ yarnWeights: flip(f.yarnWeights, w.id) })} />)}</Wrap></Labeled>
          {brands.length ? <Labeled label={t('Brand')}><Wrap>{brands.map(b => <Chip key={b} label={b} on={f.brands.includes(b)} onPress={() => yarn({ brands: flip(f.brands, b) })} />)}</Wrap></Labeled> : null}
          <Field label={t('Yarn color')} value={f.color} onChangeText={color => yarn({ color })} placeholder={t('Color name or code')} />
        </>
      ) : null}
      {f.kind === 'all' || f.kind === 'fabric' || f.kind === 'yarn' ? <Labeled label={t('Contains at least')}>
        {f.fibres.map((r, i) => (
          <Card key={r.material} style={{ paddingVertical: 8 }}>
            <Row>
              <T bold style={{ flex: 1 }}>{materialLabel(r.material)}</T>
              <Input value={r.min ? String(r.min) : ''} placeholder="0" keyboardType="number-pad" inputMode="numeric" maxLength={3} selectTextOnFocus accessibilityLabel={t('Minimum percent {name}', { name: materialLabel(r.material) })} style={{ width: 72, textAlign: 'right', backgroundColor: C.bg }}
                onChangeText={s => setF({ ...f, fibres: f.fibres.map((x, j) => (j === i ? { ...x, min: Math.min(100, parseNum(s) ?? 0) } : x)) })} />
              <T soft>%</T>
              <Pressable role="button" aria-label={t('Remove {name}', { name: materialLabel(r.material) })} onPress={() => setF({ ...f, fibres: f.fibres.filter((_, j) => j !== i) })} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={18} color={C.soft} /></Pressable>
            </Row>
          </Card>
        ))}
        {mats.length ? <Wrap>{mats.map(m => <Chip key={m} label={materialLabel(m)} onPress={() => setF({ ...f, fibres: [...f.fibres, { material: m, min: 50 }] })} />)}</Wrap>
          : f.fibres.length ? null : <T soft>{t('Add a composition to your fabric or yarn to filter by it.')}</T>}
      </Labeled> : null}
      <View style={{ gap: 4 }}>
        <Button label={t('Show {items}', { items: count(found, 'item') })} onPress={apply} />
        {filterCount(f) ? <Button kind="danger" label={t('Clear all filters')} onPress={() => setF(noFilter)} /> : null}
      </View>
    </Sheet>
  );
}
