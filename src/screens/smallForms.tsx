import { useState } from 'react';
import { today } from '../domain/dates';
import { fmtMoney, fmtTime, numText, parseNum } from '../domain/format';
import { fmtQty, snap } from '../domain/quantity';
import { isReserved, maxFor, stockOf } from '../domain/inventory';
import { completeProject, deleteExpense, deleteSupply, newId, saveExpense, saveProject, saveSupply, setOnHand } from '../domain/mutations';
import { trackedMin } from '../domain/projects';
import { CATEGORIES, type Expense, type Supply } from '../domain/types';
import { useGo, type ScreenProps } from '../nav';
import { update, useData } from '../store/store';
import { Button, Card, Chip, Row, Segmented, T, Wrap } from '../ui/basics';
import { DateField, Field, Labeled, PhotoField, QtyInput, TimeInput } from '../ui/forms';
import { attempt, Sheet, useSheet } from '../ui/layout';
import { C, R } from '../ui/theme';
import { FabricImage } from '../ui/visuals';
import { t } from '../i18n';

export function ExpenseForm({ route }: ScreenProps<'ExpenseForm'>) {
  const d = useData(), { projectId, id, supplyId } = route.params;
  const p = d.projects.find(x => x.id === projectId);
  const [first] = useState<Expense>(() => p?.expenses.find(e => e.id === id) ?? {
    id: newId(), name: p?.supplies.find(s => s.id === supplyId)?.name ?? '', amount: 0, category: 'accessories', date: today(), supplyId,
  });
  const [e, setE] = useState(first);
  const [amount, setAmount] = useState(id ? numText(first.amount) : '');
  const leave = useSheet(JSON.stringify(e) !== JSON.stringify(first) || amount !== (id ? numText(first.amount) : ''));
  const n = parseNum(amount);
  return (
    <Sheet title={t(id ? 'Edit expense' : 'New expense')} disabled={n === undefined || n <= 0} onAction={() => {
      update(x => saveExpense(x, projectId, { ...e, amount: n!, name: e.name.trim() })); leave();
    }}>
      <Field label={t('Amount ({currency})', { currency: d.settings.currency })} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" inputMode="decimal" placeholder={numText(0.01).replace('1', '0')} autoFocus={!id} style={{ fontSize: 24, fontWeight: '700' }} />
      <Labeled label={t('Category')} hint={t('Materials from My Supplies are counted automatically.')}><Wrap>{CATEGORIES.map(c => <Chip key={c.id} label={c.label} on={e.category === c.id} onPress={() => setE({ ...e, category: c.id })} />)}</Wrap></Labeled>
      <Field label={t('What was it?')} value={e.name} onChangeText={name => setE({ ...e, name })} placeholder={t('Optional, e.g. invisible zip')} />
      <DateField label={t('Date')} value={e.date} onChange={date => setE({ ...e, date })} />
      {id ? <Button kind="danger" label={t('Delete expense')} onPress={() => { leave(); update(x => deleteExpense(x, projectId, id)); }} /> : null}
    </Sheet>
  );
}

export function SupplyForm({ route, navigation }: ScreenProps<'SupplyForm'>) {
  const d = useData(), { projectId, id } = route.params;
  const p = d.projects.find(x => x.id === projectId);
  const [first] = useState<Supply>(() => p?.supplies.find(s => s.id === id) ?? { id: newId(), name: '', done: false });
  const [s, setS] = useState(first);
  const cost = p?.expenses.find(e => e.supplyId === s.id);
  const leave = useSheet(JSON.stringify(s) !== JSON.stringify(first));
  const save = (then?: () => void) => { update(x => saveSupply(x, projectId, { ...s, name: s.name.trim(), qty: s.qty?.trim() || undefined })); leave(then); };
  return (
    <Sheet title={t(id ? 'Edit supply' : 'New supply')} disabled={!s.name.trim()} onAction={() => save()}>
      <Field label={t('Name')} value={s.name} onChangeText={name => setS({ ...s, name })} placeholder={t(!p || p.craft === 'sewing' ? 'Invisible zip' : 'Stitch markers')} autoFocus={!id} />
      <Field label={t('How much')} value={s.qty ?? ''} onChangeText={qty => setS({ ...s, qty })} placeholder={t('Optional, e.g. 40 cm or 6 pieces')} />
      <Button kind="quiet" disabled={!s.name.trim()} label={cost ? t('Edit cost ({sum})', { sum: fmtMoney(cost.amount, d.settings.currency) }) : t('Save and add its cost')} onPress={() => save(() => navigation.replace('ExpenseForm', { projectId, supplyId: s.id, id: cost?.id }))} />
      {id ? <Button kind="danger" label={t('Delete supply')} onPress={() => { leave(); update(x => deleteSupply(x, projectId, id)); }} /> : null}
    </Sheet>
  );
}

export function TimeForm({ route }: ScreenProps<'TimeForm'>) {
  const d = useData(), p = d.projects.find(x => x.id === route.params.projectId)!;
  const tracked = trackedMin(p.id, d.entries), now = Math.max(0, tracked + p.timeAdjustMin);
  const [total, setTotal] = useState<number | undefined>(now);
  const [est, setEst] = useState(p.estimateMin);
  const leave = useSheet(total !== now || est !== p.estimateMin);
  return (
    <Sheet title={t('Adjust time')} onAction={() => { update(x => saveProject(x, { ...p, timeAdjustMin: (total ?? 0) - tracked, estimateMin: est || undefined })); leave(); }}>
      <Labeled label={t('Actual time in total')} hint={t('{time} comes from your craft days. Time you log later is added on top of what you set here.', { time: fmtTime(tracked) })}><TimeInput label={t('Actual time')} value={total} onChange={setTotal} /></Labeled>
      {total !== tracked ? <Button kind="quiet" label={t('Use craft days only ({time})', { time: fmtTime(tracked) })} onPress={() => setTotal(tracked)} /> : null}
      <Labeled label={t('Estimated time')}><TimeInput label={t('Estimated time')} value={est} onChange={setEst} /></Labeled>
    </Sheet>
  );
}

export function Complete({ route }: ScreenProps<'Complete'>) {
  const d = useData(), p = d.projects.find(x => x.id === route.params.projectId)!;
  const [open] = useState(() => d.allocations.filter(a => a.projectId === p.id && isReserved(a)));
  const [used, setUsed] = useState<Record<string, number | undefined>>(() => Object.fromEntries(open.map(a => [a.id, a.cm])));
  const [date, setDate] = useState(today());
  const [photo, setPhoto] = useState(p.resultPhoto);
  const leave = useSheet(false);
  const rows = open.map(a => { const f = d.fabrics.find(x => x.id === a.fabricId)!; const max = maxFor(f, d.allocations, a.id); return { a, f, max, u: snap(f, used[a.id] ?? 0, max) }; });
  return (
    <Sheet title={t('Finish project')} action={t('Finish')} disabled={rows.some(r => r.u > r.max)} onAction={() => {
      if (attempt(x => completeProject(x, p.id, date, Object.fromEntries(rows.map(r => [r.a.id, r.u])), photo))) leave();
    }}>
      <T kind="h2">{t('{name} is done!', { name: p.name })}</T>
      {rows.length ? <T soft>{t('How much material did it really take? Leftovers go back to your supplies.')}</T> : null}
      {rows.map(({ a, f, max, u }) => (
        <Card key={a.id}>
          <Row gap={12}><FabricImage fabric={f} scale={0.6} style={{ width: 44, height: 44, borderRadius: R.sm }} /><T bold style={{ flex: 1 }}>{f.name}</T></Row>
          <QtyInput item={f} label={t('Used of {name}', { name: f.name })} value={used[a.id]} onChange={v => setUsed({ ...used, [a.id]: v })} />
          {u > max ? <T kind="small" color={C.danger} role="alert">{t('Only {length} is available.', { length: fmtQty(f, max) })}</T>
            : f.status === 'want' ? <T kind="small" soft>{t('This was on your Want to buy list. Finishing moves it to In stock.')}</T>
              : <T kind="small" soft>{u < a.cm ? t('{length} goes back to your supplies.', { length: fmtQty(f, a.cm - u) }) : u > a.cm ? t('{length} more than you reserved.', { length: fmtQty(f, u - a.cm) }) : t('All {length} you reserved.', { length: fmtQty(f, a.cm) })}</T>}
        </Card>
      ))}
      <DateField label={t('Finished on')} value={date} onChange={setDate} />
      <Row><PhotoField label={t('Finished photo')} value={photo} onChange={setPhoto} height={180} /></Row>
    </Sheet>
  );
}

export function AdjustFabric({ route }: ScreenProps<'AdjustFabric'>) {
  const d = useData(), f = d.fabrics.find(x => x.id === route.params.id)!, s = stockOf(f, d.allocations);
  const [cm, setCm] = useState<number | undefined>(s.onHand);
  const [kind, setKind] = useState<'used' | 'correction'>('used');
  const leave = useSheet(cm !== s.onHand);
  const v = cm ?? 0, low = v < s.reserved;
  return (
    <Sheet title={t('Update what’s left')} disabled={low} onAction={() => { if (attempt(x => setOnHand(x, f.id, v, kind, today()))) leave(); }}>
      <Labeled label={t('What you have now')} error={low ? t('{length} is reserved for projects. Release some first.', { length: fmtQty(f, s.reserved) }) : undefined} hint={s.reserved ? t('Includes {length} reserved for projects.', { length: fmtQty(f, s.reserved) }) : undefined}>
        <QtyInput item={f} label={t('What you have now')} value={cm} onChange={setCm} />
      </Labeled>
      {v < s.onHand ? (
        <Labeled label={t('Why is it {length} less?', { length: fmtQty(f, s.onHand - v) })} hint={t(kind === 'used' ? 'Counts as used in your statistics.' : 'Only fixes the number.')}>
          <Segmented value={kind} onChange={setKind} options={[{ id: 'used', label: t('I used it') }, { id: 'correction', label: t('Wrong number') }]} />
        </Labeled>
      ) : null}
    </Sheet>
  );
}
