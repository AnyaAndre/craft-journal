import { Linking, Platform, Pressable, Text, View } from 'react-native';
import { fmtDate, fmtFlex, flexEnd, today } from '../domain/dates';
import { fmtMoney, fmtTime, safeUrl } from '../domain/format';
import { fmtQty, num } from '../domain/quantity';
import { isReserved } from '../domain/inventory';
import { saveProject, saveSupply, setStatus } from '../domain/mutations';
import { actualMin, allocationCost, projectCost } from '../domain/projects';
import { categoryLabel, craftLabel, kindLabel, NEEDLE_TYPES, STATUSES, yarnWeightLabel, type Project as P } from '../domain/types';
import { useGo, type ScreenProps } from '../nav';
import { update, useData } from '../store/store';
import { Button, Card, Fact, ListRow, Row, Section, Segmented, Stitch, T } from '../ui/basics';
import { CRAFT_ICON } from '../ui/craftIcons';
import { Detail } from '../ui/DetailTop';
import { Input, PhotoField } from '../ui/forms';
import { Check, Clock, Link } from '../ui/icons';
import { C, R } from '../ui/theme';
import { FabricImage, ProjectImage } from '../ui/visuals';
import { t } from '../i18n';

function PatternLink({ url }: { url: string }) {
  const label = <><Link size={16} color={C.madder} /><T bold color={C.madder} numberOfLines={1} style={{ flexShrink: 1 }}>{t('Open pattern')}</T></>;
  const style = { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 } as const;
  // On the web this must be a real link; on the phone it opens in the browser.
  if (Platform.OS === 'web') return <Text {...({ href: url, hrefAttrs: { target: 'blank', rel: 'noopener noreferrer' } } as object)}><Row gap={6} style={style}>{label}</Row></Text>;
  return <Pressable role="link" onPress={() => { Linking.openURL(url).catch(() => {}); }} style={style}>{label}</Pressable>;
}

function CraftDetails({ p, onEdit }: { p: P; onEdit: () => void }) {
  const gauge = [p.gaugeStitches ? `${num(p.gaugeStitches)} ${t('sts')}` : '', p.gaugeRows ? `${num(p.gaugeRows)} ${t('rows')}` : ''].filter(Boolean).join(' × ');
  const facts: [string, string | undefined][] = [
    ...(p.craft === 'knitting'
      ? [[t('Needles'), [p.needleSize, p.needleTypes?.map(n => NEEDLE_TYPES.find(x => x.id === n)!.label.toLowerCase()).join(', ')].filter(Boolean).join('; ')] as [string, string]]
      : [[t('Hook'), p.hookSize] as [string, string | undefined]]),
    [t('Yarn weight'), p.yarnWeight && yarnWeightLabel(p.yarnWeight)],
    [t('Gauge'), gauge && t('{gauge} per 10 × 10 cm', { gauge })],
    [t('Techniques'), p.techniques], [t('Notes'), p.craftNotes],
  ];
  const shown = facts.filter(f => f[1]?.trim());
  return (
    <Section title={t(p.craft === 'knitting' ? 'Knitting details' : 'Crochet details')} action={shown.length ? undefined : t('Add')} onAction={onEdit}>
      {shown.length ? <View>{shown.map(([l, v]) => <Fact key={l} label={l} value={v} />)}</View>
        : <T soft>{t(p.craft === 'knitting' ? 'Needles, gauge and stitch patterns, if you want to remember them.' : 'Hook, gauge and stitch patterns, if you want to remember them.')}</T>}
    </Section>
  );
}

export function Project({ route }: ScreenProps<'Project'>) {
  const d = useData(), go = useGo();
  const p = d.projects.find(x => x.id === route.params.id);
  if (!p) return null;
  const cur = d.settings.currency, projectId = p.id;
  const save = (x: Partial<P>) => update(dd => saveProject(dd, { ...dd.projects.find(q => q.id === p.id)!, ...x }));
  const allocs = d.allocations.filter(a => a.projectId === p.id);
  const actual = actualMin(p, d.entries), cost = projectCost(p, d);
  const url = safeUrl(p.patternUrl);
  const yarnCraft = p.craft !== 'sewing', CraftIcon = CRAFT_ICON[p.craft];
  const late = p.due && p.status !== 'completed' && flexEnd(p.due) < today();

  return (
    <Detail title={p.name} onEdit={() => go('ProjectForm', { id: p.id })} hero={<ProjectImage project={p} data={d} style={{ flex: 1 }} iconSize={56} />}>
      <View style={{ gap: 12, marginBottom: 4 }}>
        <T kind="title">{p.name}</T>
        <Row gap={6} style={{ marginTop: -6 }}><CraftIcon size={18} color={C.soft} /><T soft>{craftLabel(p.craft)}</T></Row>
        <Segmented label={t('Status')} value={p.status} options={STATUSES} onChange={s => { if (s === p.status) return; if (s === 'completed') go('Complete', { projectId }); else update(x => setStatus(x, p.id, s, today())); }} />
        {p.status === 'completed' && p.completedAt ? <T soft>{t('Finished on {date}', { date: fmtDate(p.completedAt) })}</T>
          : p.due ? <T color={late ? C.danger : C.soft}>{t(late ? 'Was planned for {date}' : 'Want it done by {date}', { date: fmtFlex(p.due) })}</T> : null}
        {url ? <PatternLink url={url} /> : null}
      </View>

      {yarnCraft ? <CraftDetails p={p} onEdit={() => go('ProjectForm', { id: p.id })} /> : null}

      <Section title={t('Materials')} action={t(yarnCraft ? 'Add yarn' : 'Add fabric')} onAction={() => go('AllocationForm', { projectId })}>
        {allocs.length ? allocs.map((a, i) => {
          const f = d.fabrics.find(x => x.id === a.fabricId);
          if (!f) return null;
          const state = isReserved(a) ? t(f.status === 'want' ? 'Needs {length}, still to buy' : '{length} reserved', { length: fmtQty(f, a.cm) }) : t('{length} used', { length: fmtQty(f, a.usedCm!) });
          return <ListRow key={a.id} last={i === allocs.length - 1} title={f.name} detail={state} right={f.pricePerMeter ? fmtMoney(allocationCost(a, d), cur) : undefined}
            left={<FabricImage fabric={f} scale={0.6} style={{ width: 48, height: 48, borderRadius: R.sm }} />} onPress={() => go('AllocationForm', { id: a.id })} />;
        }) : <T soft>{t(yarnCraft ? 'Reserve yarn from your supplies, or add a new one.' : 'Reserve fabric from your supplies, or add a new one.')}</T>}
      </Section>

      <Section title={t('Other supplies')} action={t('Add supply')} onAction={() => go('SupplyForm', { projectId })}>
        {p.supplies.length ? p.supplies.map((s, i) => {
          const e = p.expenses.find(x => x.supplyId === s.id);
          return (
            <Row key={s.id} gap={4}>
              <Pressable role="checkbox" aria-checked={s.done} aria-label={t('Have {name}', { name: s.name })} onPress={() => update(x => saveSupply(x, p.id, { ...s, done: !s.done }))} style={{ width: 44, height: 48, justifyContent: 'center' }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: s.done ? C.teal : C.faint, backgroundColor: s.done ? C.teal : 'transparent', alignItems: 'center', justifyContent: 'center' }}>{s.done ? <Check size={16} color="#fff" strokeWidth={3} /> : null}</View>
              </Pressable>
              <View style={{ flex: 1 }}><ListRow title={s.name} detail={s.qty} right={e ? fmtMoney(e.amount, cur) : undefined} last={i === p.supplies.length - 1} onPress={() => go('SupplyForm', { projectId, id: s.id })} /></View>
            </Row>
          );
        }) : <T soft>{t(yarnCraft ? 'Buttons, stitch markers, ribbon. Tick things off once you have them.' : 'Thread, zips, interfacing. Tick things off once you have them.')}</T>}
      </Section>

      <Section title={t('Cost')} action={t('Add expense')} onAction={() => go('ExpenseForm', { projectId })}>
        <T kind="number">{fmtMoney(cost.total, cur)}</T>
        {cost.byKind.map((k, i) => <ListRow key={k.kind} title={kindLabel(k.kind)} detail={t(k.kind === 'fabric' ? 'From price per meter' : k.kind === 'yarn' ? 'From price per skein' : 'From price per piece')} right={fmtMoney(k.amount, cur)} last={!p.expenses.length && i === cost.byKind.length - 1} />)}
        {p.expenses.map((e, i) => <ListRow key={e.id} title={e.name || categoryLabel(e.category)} detail={`${categoryLabel(e.category)}, ${fmtDate(e.date)}`} right={fmtMoney(e.amount, cur)} last={i === p.expenses.length - 1} onPress={() => go('ExpenseForm', { projectId, id: e.id })} />)}
        {cost.toBuy ? <T kind="small" soft>{t('Plus about {sum} for materials you still want to buy.', { sum: fmtMoney(cost.toBuy, cur) })}</T> : null}
      </Section>

      <Card>
        <T kind="h3">{t('Notes')}</T>
        <Input multiline value={p.notes ?? ''} onChangeText={notes => save({ notes })} accessibilityLabel={t('Project notes')} placeholder={t('What went well? What would you change next time?')} style={{ backgroundColor: C.bg, borderWidth: 0 }} />
      </Card>

      <Card>
        <T kind="h3">{t('Photos')}</T>
        <Row gap={12}>
          <PhotoField label={t('Inspiration photo')} value={p.refPhoto} onChange={refPhoto => save({ refPhoto })} />
          <PhotoField label={t('Finished photo')} value={p.resultPhoto} onChange={resultPhoto => save({ resultPhoto })} />
        </Row>
      </Card>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T kind="h3">{t('Time')}</T>
          <Pressable role="button" onPress={() => go('TimeForm', { projectId })} hitSlop={10}><T color={C.madder} bold>{t('Adjust')}</T></Pressable>
        </Row>
        <Row style={{ alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}><T kind="h2">{fmtTime(actual)}</T><T kind="small" soft>{t('Actual')}</T></View>
          <View style={{ flex: 1 }}><T kind="h2" color={C.soft}>{p.estimateMin ? fmtTime(p.estimateMin) : t('Not set')}</T><T kind="small" soft>{t('Estimated')}</T></View>
        </Row>
        {p.estimateMin ? <Stitch value={actual / p.estimateMin} color={actual > p.estimateMin ? C.brass : C.madder} /> : null}
        {p.timeAdjustMin ? <T kind="small" soft>{t('Includes {time} added by hand.', { time: `${p.timeAdjustMin > 0 ? '+' : ''}${fmtTime(p.timeAdjustMin)}` })}</T> : null}
        <Button kind="quiet" icon={Clock} label={t('Log a craft day')} onPress={() => go('EntryForm', { projectId })} />
      </Card>
    </Detail>
  );
}
