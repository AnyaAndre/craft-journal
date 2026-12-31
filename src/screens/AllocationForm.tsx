import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { today } from '../domain/dates';
import { fmtMoney, parseNum } from '../domain/format';
import { costOf, fmtQty, snap } from '../domain/quantity';
import { canReserve, isReserved, maxFor, stockOf } from '../domain/inventory';
import { deleteAllocation, newId, saveAllocation, saveFabric } from '../domain/mutations';
import { KINDS, type Allocation, type Craft, type Fabric, type FabricStatus, type Kind } from '../domain/types';
import type { ScreenProps } from '../nav';
import { useData } from '../store/store';
import { Button, Card, Chip, Row, Segmented, T, Wrap } from '../ui/basics';
import { ask } from '../ui/dialog';
import { Field, Input, Labeled, NumInput, QtyInput } from '../ui/forms';
import { KIND_ICON } from '../ui/craftIcons';
import { Check } from '../ui/icons';
import { attempt, Sheet, useSheet } from '../ui/layout';
import { C, R, SWATCH_COLORS } from '../ui/theme';
import { FabricImage } from '../ui/visuals';
import { t } from '../i18n';

/** Reserve fabric, yarn or supplies for a project (from either side), change it, or record what was really used. */
export function AllocationForm({ route, navigation }: ScreenProps<'AllocationForm'>) {
  const d = useData();
  const [editing] = useState(() => d.allocations.find(a => a.id === route.params.id));
  const [id] = useState(editing?.id ?? newId());
  const [projectId, setProject] = useState(editing?.projectId ?? route.params.projectId);
  const [fabricId, setFabric] = useState(editing?.fabricId ?? route.params.fabricId);
  const [mode, setMode] = useState<'reserve' | 'use'>(editing && !isReserved(editing) ? 'use' : 'reserve');
  const [cm, setCm] = useState<number | undefined>(editing ? editing.usedCm ?? editing.cm : undefined);
  const [touched, setTouched] = useState(false);
  const [q, setQ] = useState('');
  // Quick-add of something that is not in My Supplies yet
  const at = d.projects.find(p => p.id === route.params.projectId);
  const firstKind: Kind = at && at.craft !== 'sewing' ? 'yarn' : 'fabric';
  const pickFabric = !editing && !route.params.fabricId;
  const [adding, setAdding] = useState(pickFabric && !d.fabrics.some(f => f.kind === firstKind));
  const [name, setName] = useState('');
  const [status, setStatus] = useState<FabricStatus>('in_stock');
  const [owned, setOwned] = useState<number>();
  const [price, setPrice] = useState('');
  const leave = useSheet(touched || !!name);

  const project = d.projects.find(p => p.id === projectId);
  const [kind, setKind] = useState<Kind>(firstKind);
  const [skein, setSkein] = useState<{ skeinG?: number; skeinM?: number }>({});
  const fabric = d.fabrics.find(f => f.id === fabricId);
  /** What is being added right here, before it is saved. */
  const draft = { kind, pricePerMeter: parseNum(price), ...(kind === 'yarn' ? skein : {}) };
  const item = adding ? draft : fabric ?? draft;
  const max = adding ? (status === 'want' ? Infinity : owned ?? Infinity) : fabric ? maxFor(fabric, d.allocations, id) : Infinity;
  const need = snap(item, cm ?? 0, max), short = need - max;
  const ready = !!projectId && (adding ? !!name.trim() : !!fabric) && (need > 0 || mode === 'use');

  const save = (raiseBy = 0) => {
    const ok = attempt(x => {
      let next = x, fid = fabricId!;
      if (adding) {
        fid = newId();
        const f: Fabric = {
          ...draft, id: fid, name: name.trim(), status, composition: [], adjustments: [], purchasedAt: today(), createdAt: today(),
          swatch: { color: SWATCH_COLORS[x.fabrics.length % SWATCH_COLORS.length], pattern: kind === 'yarn' ? 'knit' : 'plain' },
          purchasedCm: Math.max(owned ?? need, need),
        };
        next = saveFabric(next, f);
      } else if (raiseBy) next = saveFabric(next, { ...fabric!, purchasedCm: fabric!.purchasedCm + raiseBy });
      const a: Allocation = mode === 'use'
        ? { id, projectId: projectId!, fabricId: fid, cm: editing?.cm ?? need, usedCm: need, usedAt: editing?.usedAt ?? today() }
        : { id, projectId: projectId!, fabricId: fid, cm: need };
      return saveAllocation(next, a);
    });
    if (ok) leave();
  };
  const remove = () => leave(() => { navigation.goBack(); attempt(x => deleteAllocation(x, id)); });

  const fits = (p: { craft: Craft }) => (fabric?.kind === 'yarn') === (p.craft !== 'sewing');
  const open = d.projects.filter(p => p.status !== 'completed' || p.id === projectId).sort((a, b) => Number(fits(b)) - Number(fits(a)));
  const usable = d.fabrics.filter(canReserve);
  const list = usable.filter(f => f.kind === kind && f.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <Sheet title={t(editing ? (mode === 'use' ? 'Material used' : 'Reserved material') : pickFabric ? 'Add material' : 'Reserve')} disabled={!ready || short > 0} onAction={() => save()}>
      {pickFabric ? (
        <>
          <Wrap>{KINDS.filter(k => k.id !== 'tools').map(k => <Chip key={k.id} label={k.label} icon={KIND_ICON[k.id]} on={k.id === kind} onPress={() => { setKind(k.id); setFabric(undefined); setCm(undefined); setOwned(undefined); }} />)}</Wrap>
          {usable.length ? <Segmented value={adding ? 'new' : 'mine'} onChange={v => { setAdding(v === 'new'); setTouched(true); }} options={[{ id: 'mine', label: t('My Supplies') }, { id: 'new', label: t('New item') }]} /> : null}
          {adding ? (
            <>
              <Field label={t('Material name')} value={name} onChangeText={setName} placeholder={t(kind === 'yarn' ? 'Merino DK, forest green' : kind === 'fabric' ? 'Blue striped cotton' : 'Invisible zip')} autoFocus />
              <Segmented label={t('Availability')} value={status} onChange={setStatus} options={[{ id: 'in_stock', label: t('I have it') }, { id: 'want', label: t('Want to buy') }]} />
            </>
          ) : (
            <View style={{ gap: 8 }}>
              {usable.filter(f => f.kind === kind).length > 6 ? <Input value={q} onChangeText={setQ} placeholder={t('Search your supplies')} accessibilityLabel={t('Search your supplies')} /> : null}
              {list.map(f => {
                const on = f.id === fabricId;
                return (
                  <Pressable key={f.id} role="radio" aria-checked={on} onPress={() => { setFabric(f.id); setTouched(true); }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, borderRadius: R.md, backgroundColor: C.card, borderWidth: 2, borderColor: on ? C.madder : C.card }}>
                    <FabricImage fabric={f} scale={0.6} style={{ width: 48, height: 48, borderRadius: R.sm }} />
                    <View style={{ flex: 1 }}><T bold={on}>{f.name}</T><T kind="small" soft>{f.status === 'want' ? t('Want to buy') : t('{length} free', { length: fmtQty(f, stockOf(f, d.allocations).free) })}</T></View>
                    {on ? <Check size={20} color={C.madder} strokeWidth={3} /> : null}
                  </Pressable>
                );
              })}
              {list.length ? null : <T soft>{q.trim() ? t('Nothing matches “{text}”.', { text: q }) : t('Nothing here yet. Tap “New item” to add it.')}</T>}
            </View>
          )}
        </>
      ) : fabric ? (
        <Row gap={12}>
          <FabricImage fabric={fabric} style={{ width: 64, height: 64, borderRadius: R.sm }} />
          <View style={{ flex: 1 }}><T bold>{fabric.name}</T>{project && editing ? <T kind="small" soft>{t('For {name}', { name: project.name })}</T> : null}</View>
        </Row>
      ) : null}

      {!editing && route.params.fabricId ? (
        <Labeled label={t('Which project?')}>
          {open.length ? <Wrap>{open.map(p => <Chip key={p.id} label={p.name} on={p.id === projectId} onPress={() => { setProject(p.id); setTouched(true); }} />)}</Wrap> : <T soft>{t('You have no unfinished project. Add one in My Projects first.')}</T>}
        </Labeled>
      ) : null}

      {adding && kind === 'yarn' ? (
        <Labeled label={t('One skein')} hint={t('From the label. With both, you can plan in grams or meters.')}>
          <Row gap={10}><NumInput label={t('One skein')} unit={t('g')} value={skein.skeinG} onChange={v => setSkein({ ...skein, skeinG: v || undefined })} /><NumInput label={t('One skein')} unit={t('m')} value={skein.skeinM} onChange={v => setSkein({ ...skein, skeinM: v || undefined })} /></Row>
        </Labeled>
      ) : null}

      <Labeled label={t(mode === 'use' ? 'How much was used' : 'How much this project needs')}
        hint={!adding && fabric?.status === 'in_stock' && Number.isFinite(max) ? t('Up to {length} available', { length: fmtQty(item, max) }) : undefined}>
        <QtyInput key={`${item.kind}${fabricId}`} item={item} label={t('Quantity')} value={cm} onChange={v => { setCm(v); setTouched(true); }} />
      </Labeled>
      {adding ? (
        <>
          {status === 'in_stock' ? <Labeled label={t('How much you have in total')} hint={t('Leave empty if it’s exactly what the project needs.')}><QtyInput item={draft} label={t('Total')} value={owned} onChange={setOwned} /></Labeled> : null}
          <Field label={t(kind === 'fabric' ? 'Price per meter ({currency})' : kind === 'yarn' ? 'Price per skein ({currency})' : 'Price per piece ({currency})', { currency: d.settings.currency })} value={price} onChangeText={setPrice} keyboardType="decimal-pad" inputMode="decimal" placeholder={t('Optional')} />
        </>
      ) : null}

      {short > 0 ? (
        <Card style={{ backgroundColor: C.brassTint }}>
          <T color={C.brass} bold role="alert">{t('{length} short', { length: fmtQty(item, short) })}</T>
          <T kind="small">{adding ? t('You said you have {length} in total.', { length: fmtQty(item, max) }) : t('{length} is available. The rest is reserved, used, or not recorded.', { length: fmtQty(item, Math.max(0, max)) })}</T>
          {adding || !ready ? null : <Button kind="link" label={t('I have more. Add {length} to my supplies', { length: fmtQty(item, short) })} onPress={() => save(short)} />}
        </Card>
      ) : item.pricePerMeter && need ? <T soft>{t('Costs {sum}', { sum: fmtMoney(costOf(item, need), d.settings.currency) })}</T> : null}

      {editing ? (
        <View style={{ gap: 4, marginTop: 8 }}>
          {mode === 'reserve' && fabric?.status === 'in_stock' ? <Button kind="quiet" label={t('Record what was used')} onPress={() => { setMode('use'); setTouched(true); }} /> : null}
          {mode === 'use' ? <Button kind="quiet" label={t('Change back to reserved')} onPress={() => { setMode('reserve'); setCm(editing.cm); setTouched(true); }} /> : null}
          <Button kind="danger" label={t('Remove from project')} onPress={() => isReserved(editing)
            ? ask(t('Was any of it used?'), t('What you didn’t use goes back to your supplies.'), [
              { label: t('No, put it all back'), run: remove },
              ...(fabric?.status === 'in_stock' ? [{ label: t('Yes, some was used'), run: () => { setMode('use'); setTouched(true); } }] : []),
            ])
            : ask(t('Remove this material?'), t('{length} goes back to your supplies as if it was never used.', { length: fmtQty(item, editing.usedCm!) }), [{ label: t('Remove'), danger: true, run: remove }])} />
        </View>
      ) : null}
    </Sheet>
  );
}
