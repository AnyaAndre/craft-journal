import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { today } from '../domain/dates';
import { numText, parseNum } from '../domain/format';
import { fmtQty, SKEIN } from '../domain/quantity';
import { knownMaterials, stockOf } from '../domain/inventory';
import { deleteFabric, newId, saveFabric } from '../domain/mutations';
import { kindLabel, KINDS, MATERIALS, YARN_MATERIALS, YARN_WEIGHTS, type Fabric, type Kind, type Swatch as SwatchT } from '../domain/types';
import type { ScreenProps } from '../nav';
import { update, useData } from '../store/store';
import { Button, Chip, Row, Segmented, T, Wrap } from '../ui/basics';
import { ask } from '../ui/dialog';
import { DateField, Disclosure, Field, Input, Labeled, NumInput, PhotoField, QtyInput } from '../ui/forms';
import { KIND_ICON } from '../ui/craftIcons';
import { X } from '../ui/icons';
import { attempt, Sheet, useSheet } from '../ui/layout';
import { C, R, SWATCH_COLORS } from '../ui/theme';
import { Swatch } from '../ui/visuals';
import { t, materialKey, materialLabel, type Key } from '../i18n';

const LOOKS: Record<Kind, SwatchT['pattern'][]> = {
  fabric: ['plain', 'gingham', 'stripe', 'dots', 'check', 'herringbone'], yarn: ['knit', 'marled', 'striping'], sewing: [], tools: [], other: [],
};
/** Amount a new item starts with, in base units. */
const START: Record<Kind, number> = { fabric: 0, yarn: SKEIN, sewing: 1, tools: 1, other: 1 };
const TOOLS: Key[] = ['Knitting needles', 'Crochet hook', 'Stitch markers', 'Cable needle', 'Row counter', 'Tapestry needle'];
const NAMES: Record<Kind, Key> = { fabric: 'Washed linen, dusty rose', yarn: 'Merino DK, forest green', sewing: 'Invisible zip', tools: 'Circular needles 4 mm', other: 'Leather label' };
type Line = { material: string; pct: string };

export function FabricForm({ route, navigation }: ScreenProps<'FabricForm'>) {
  const d = useData(), { id, buy, kind = 'fabric' } = route.params ?? {};
  const isNew = !id;
  const [first] = useState<Fabric>(() => d.fabrics.find(f => f.id === id) ?? {
    id: newId(), kind, name: '', status: 'in_stock', swatch: { color: SWATCH_COLORS[d.fabrics.length % SWATCH_COLORS.length], pattern: LOOKS[kind][0] ?? 'plain' }, composition: [], purchasedCm: START[kind], purchasedAt: today(), createdAt: today(), adjustments: [],
  });
  const planned = stockOf(first, d.allocations).reserved;
  const [f, setF] = useState<Fabric>(() => (buy ? { ...first, status: 'in_stock', purchasedAt: today(), purchasedCm: Math.max(first.purchasedCm, planned) } : first));
  const [price, setPrice] = useState(numText(first.pricePerMeter));
  const [mix0] = useState<Line[]>(() => first.composition.map(c => ({ material: materialLabel(c.material), pct: numText(c.pct) })));
  const [mix, setMix] = useState(mix0);
  const set = (x: Partial<Fabric>) => setF({ ...f, ...x });
  const leave = useSheet(JSON.stringify([f, mix]) !== JSON.stringify([first, mix0]) || price !== (numText(first.pricePerMeter)));

  const named = mix.filter(m => m.material.trim());
  const composition = named.map(m => ({ material: materialKey(m.material), pct: parseNum(m.pct) ?? (named.length === 1 ? 100 : 0) }));
  const sum = composition.reduce((a, c) => a + c.pct, 0);
  const mixError = sum > 100 ? t('This adds up to {sum}%.', { sum }) : named.length > 1 && composition.some(c => !c.pct) ? t('Give each material a percentage.') : undefined;
  const want = f.status === 'want', isYarn = f.kind === 'yarn', isFabric = f.kind === 'fabric';
  const setKind = (k: Kind) => setF({ ...f, kind: k, purchasedCm: START[k], swatch: { ...f.swatch, pattern: LOOKS[k][0] ?? 'plain' } });
  const s = stockOf(f, d.allocations);
  const lowError = want ? undefined : s.onHand < 0 || s.free < 0 ? t('At least {length} is needed to cover what your projects use.', { length: fmtQty(f, f.purchasedCm - s.free) }) : undefined;
  const priceError = price.trim() && parseNum(price) === undefined ? t('Use numbers only, like 12.50.') : undefined;

  const save = () => { if (attempt(x => saveFabric(x, { ...f, name: f.name.trim(), composition: isFabric || isYarn ? composition : [], brand: f.brand?.trim() || undefined, colorName: f.colorName?.trim() || undefined, colorCode: f.colorCode?.trim() || undefined, pricePerMeter: parseNum(price), store: f.store?.trim() || undefined, address: f.address?.trim() || undefined }))) leave(); };
  const unused = knownMaterials(d, isYarn ? YARN_MATERIALS : MATERIALS).filter(m => !composition.some(c => c.material.toLowerCase() === m.toLowerCase())).map(materialLabel);

  return (
    <Sheet title={buy ? t('Bought it!') : isNew ? t('Add to supplies') : kindLabel(f.kind)} onAction={save} disabled={!f.name.trim() || !!mixError || !!lowError || !!priceError}>
      {isNew ? <Labeled label={t('Category')}><Wrap>{KINDS.map(k => <Chip key={k.id} label={k.label} icon={KIND_ICON[k.id]} on={k.id === f.kind} onPress={() => setKind(k.id)} />)}</Wrap></Labeled> : null}
      <Field label={t('Name')} value={f.name} onChangeText={name => set({ name })} placeholder={t(NAMES[f.kind])} autoFocus={isNew} />
      {isNew && f.kind === 'tools' && !f.name.trim() ? <Wrap>{TOOLS.map(x => <Chip key={x} label={t(x)} onPress={() => set({ name: t(x) })} />)}</Wrap> : null}
      <Segmented label={t('Status')} value={f.status} onChange={status => set({ status })} options={[{ id: 'in_stock', label: t('In stock') }, { id: 'want', label: t('Want to buy') }]} />
      <Labeled label={t(want ? 'How much to buy' : 'Total bought')} error={lowError} hint={!isNew && !want ? t('To change what’s left instead, use “Update what’s left” on the item’s page.') : undefined}>
        {isYarn
          ? <NumInput label={t(want ? 'How much to buy' : 'Total bought')} unit={t('skeins')} value={f.purchasedCm / SKEIN || undefined} onChange={v => set({ purchasedCm: Math.round((v ?? 0) * SKEIN) })} />
          : <QtyInput item={f} label={t(want ? 'How much to buy' : 'Total bought')} value={f.purchasedCm || undefined} onChange={v => set({ purchasedCm: v ?? 0 })} />}
      </Labeled>
      {isYarn ? (
        <Labeled label={t('One skein')} hint={d.allocations.some(a => a.fabricId === f.id) ? t('Projects keep their share in skeins, so changing this changes their grams and meters.') : f.skeinG || f.skeinM ? t('In total: {amount}', { amount: fmtQty(f, f.purchasedCm) }) : t('From the label. With both, you can plan in grams or meters.')}>
          <Row gap={10}><NumInput label={t('One skein')} unit={t('g')} value={f.skeinG} onChange={v => set({ skeinG: v || undefined })} /><NumInput label={t('One skein')} unit={t('m')} value={f.skeinM} onChange={v => set({ skeinM: v || undefined })} /></Row>
        </Labeled>
      ) : null}
      <Field label={t(isFabric ? 'Price per meter ({currency})' : isYarn ? 'Price per skein ({currency})' : 'Price per piece ({currency})', { currency: d.settings.currency })} value={price} onChangeText={setPrice} keyboardType="decimal-pad" inputMode="decimal" placeholder={t('Optional')} error={priceError} />
      <Labeled label={t('Look')} hint={f.photo ? undefined : t(LOOKS[f.kind].length ? 'No photo yet? Pick a color and pattern.' : 'No photo yet? Pick a color.')}>
        <Row><PhotoField label={t(isFabric ? 'Fabric photo' : isYarn ? 'Yarn photo' : 'Photo')} value={f.photo} onChange={photo => set({ photo })} height={f.photo ? 180 : 88} /></Row>
        {f.photo ? null : (
          <View style={{ gap: 10, marginTop: 4 }}>
            <Wrap>{SWATCH_COLORS.map((c, i) => <Pressable key={c} role="radio" aria-label={t('Color {n}', { n: i + 1 })} aria-checked={c === f.swatch.color} onPress={() => set({ swatch: { ...f.swatch, color: c } })} style={{ width: 40, height: 40, borderRadius: 20, padding: 3, borderWidth: 2.5, borderColor: c === f.swatch.color ? C.ink : 'transparent' }}><View style={{ flex: 1, borderRadius: 20, backgroundColor: c }} /></Pressable>)}</Wrap>
            <Wrap>{LOOKS[f.kind].map(p => <Pressable key={p} role="radio" aria-label={t(p)} aria-checked={p === f.swatch.pattern} onPress={() => set({ swatch: { ...f.swatch, pattern: p } })} style={{ width: 50, height: 50, borderRadius: R.sm + 3, padding: 3, borderWidth: 2.5, borderColor: p === f.swatch.pattern ? C.ink : 'transparent' }}><View style={{ flex: 1, borderRadius: R.sm - 2, overflow: 'hidden' }}><Swatch swatch={{ color: f.swatch.color, pattern: p }} scale={0.7} /></View></Pressable>)}</Wrap>
          </View>
        )}
      </Labeled>
      <Disclosure label={t(isFabric ? 'Composition, store and notes' : isYarn ? 'Brand, color, composition and store' : 'Store and notes')} startOpen={!isNew && !buy}>
        {isYarn ? (
          <>
            <Field label={t('Brand')} value={f.brand ?? ''} onChangeText={brand => set({ brand })} placeholder={t('Optional')} />
            <Row gap={12} style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1.6 }}><Field label={t('Color name')} value={f.colorName ?? ''} onChangeText={colorName => set({ colorName })} placeholder={t('Optional')} /></View>
              <View style={{ flex: 1 }}><Field label={t('Color code')} value={f.colorCode ?? ''} onChangeText={colorCode => set({ colorCode })} placeholder="412" /></View>
            </Row>
            <Labeled label={t('Yarn weight')}><Wrap>{YARN_WEIGHTS.map(w => <Chip key={w.id} label={w.label} on={f.yarnWeight === w.id} onPress={() => set({ yarnWeight: f.yarnWeight === w.id ? undefined : w.id })} />)}</Wrap></Labeled>
          </>
        ) : null}
        {isFabric || isYarn ? <Labeled label={t('Composition')} error={mixError} hint={composition.length && sum < 100 ? t('{n}% left over', { n: 100 - sum }) : undefined}>
          {mix.map((m, i) => (
            <Row key={i}>
              <Input value={m.material} onChangeText={material => setMix(mix.map((x, j) => (j === i ? { ...x, material } : x)))} placeholder={t('Material')} accessibilityLabel={`${t('Material')} ${i + 1}`} style={{ flex: 1, minWidth: 0 }} />
              <Input value={m.pct} onChangeText={pct => setMix(mix.map((x, j) => (j === i ? { ...x, pct: pct.replace(/[^\d.,]/g, '') } : x)))} placeholder={mix.length === 1 ? '100' : '0'} keyboardType="decimal-pad" inputMode="decimal" maxLength={4} accessibilityLabel={`${t('Percent')} ${i + 1}`} style={{ width: 70, textAlign: 'right' }} />
              <T soft>%</T>
              <Pressable role="button" aria-label={t('Remove material')} onPress={() => setMix(mix.filter((_, j) => j !== i))} style={{ width: 36, height: 44, alignItems: 'center', justifyContent: 'center' }}><X size={18} color={C.soft} /></Pressable>
            </Row>
          ))}
          <Wrap>
            {unused.map(x => <Chip key={x} label={x} onPress={() => setMix([...mix, { material: x, pct: '' }])} />)}
            <Chip label={t('Other…')} onPress={() => setMix([...mix, { material: '', pct: '' }])} />
          </Wrap>
        </Labeled> : null}
        {want ? null : <DateField label={t('Bought on')} value={f.purchasedAt} onChange={purchasedAt => set({ purchasedAt })} />}
        <Field label={t('Store')} value={f.store ?? ''} onChangeText={store => set({ store })} placeholder={t('Optional')} />
        <Field label={t('Store address')} value={f.address ?? ''} onChangeText={address => set({ address })} placeholder={t('Optional')} />
        <Field label={t('Notes')} value={f.notes ?? ''} onChangeText={notes => set({ notes })} multiline placeholder={t(isFabric ? 'Width, washing, how it feels' : isYarn ? 'Dye lot, washing, how it feels' : 'Size, where you keep it')} />
      </Disclosure>
      {isNew || buy ? null : <Button kind="danger" label={t('Delete from supplies')} onPress={() => {
        const n = new Set(d.allocations.filter(a => a.fabricId === f.id).map(a => a.projectId)).size;
        ask(t('Delete “{name}”?', { name: first.name }), `${n ? `${t('Projects using it: {n}. It is removed from them, along with its cost there.', { n })} ` : ''}${t('Your statistics will no longer count it.')}`, [{
          label: t('Delete from supplies'), danger: true, run: () => leave(() => { navigation.popToTop(); update(x => deleteFabric(x, f.id)); }),
        }]);
      }} />}
    </Sheet>
  );
}
