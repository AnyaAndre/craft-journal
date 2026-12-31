import { View } from 'react-native';
import { fmtDate } from '../domain/dates';
import { fmtMoney } from '../domain/format';
import { costOf, fmtGrams, fmtQty, fmtSkeins, fmtYarnMeters } from '../domain/quantity';
import { kindLabel, yarnWeightLabel } from '../domain/types';
import { canReserve, isReserved, stockOf } from '../domain/inventory';
import { useGo, type ScreenProps } from '../nav';
import { useData } from '../store/store';
import { Button, Card, Fact, ListRow, Row, Section, T } from '../ui/basics';
import { Detail } from '../ui/DetailTop';
import { C, R } from '../ui/theme';
import { FabricImage, PinkedEdge, ProjectImage } from '../ui/visuals';
import { t, materialLabel } from '../i18n';

export function Fabric({ route }: ScreenProps<'Fabric'>) {
  const d = useData(), go = useGo();
  const f = d.fabrics.find(x => x.id === route.params.id);
  if (!f) return null;
  const s = stockOf(f, d.allocations), want = f.status === 'want', cur = d.settings.currency;
  const allocs = d.allocations.filter(a => a.fabricId === f.id);
  const skein = [f.skeinG ? fmtGrams(f.skeinG) : '', f.skeinM ? fmtYarnMeters(f.skeinM) : ''].filter(Boolean).join(', ');
  const bought = f.kind === 'yarn' && skein ? `${fmtSkeins(f.purchasedCm)} (${fmtQty(f, f.purchasedCm)})` : fmtQty(f, f.purchasedCm);
  return (
    <Detail title={f.name} onEdit={() => go('FabricForm', { id: f.id })} hero={<><FabricImage fabric={f} style={{ flex: 1 }} scale={1.6} />{f.kind === 'fabric' ? <PinkedEdge color={C.bg} /> : null}</>}>
      <T kind="title">{f.name}</T>
      {want ? (
        <Card style={{ backgroundColor: C.brassTint }}>
          <T kind="h3" color={C.brass}>{t('Want to buy')}</T>
          <T>{f.purchasedCm ? `${fmtQty(f, f.purchasedCm)}${f.pricePerMeter ? t(', about {sum}', { sum: fmtMoney(costOf(f, f.purchasedCm), cur) }) : ''}. ` : ''}{t('Not counted as stock until you buy it.')}</T>
          {s.reserved ? <T>{t('Your projects need {length}.', { length: fmtQty(f, s.reserved) })}</T> : null}
          <Button label={t('I bought it')} onPress={() => go('FabricForm', { id: f.id, buy: true })} style={{ marginTop: 6 }} />
        </Card>
      ) : (
        <Card style={{ gap: 12 }}>
          <View><T kind="number" color={C.teal}>{fmtQty(f, s.free)}</T><T soft>{t(canReserve(f) ? 'free for other projects' : 'on hand now')}</T>{f.kind === 'yarn' && (f.skeinG || f.skeinM) ? <T soft>{fmtSkeins(s.free)}</T> : null}</View>
          {/* A ruler of the whole piece: used, reserved, free */}
          <View style={{ flexDirection: 'row', height: 16, borderRadius: 8, overflow: 'hidden', backgroundColor: C.line, gap: 2 }}>
            {[[s.reserved, C.madder], [s.free, C.teal], [s.consumed, C.line]].map(([n, c], i) => (Number(n) > 0 ? <View key={i} style={{ flex: Number(n), backgroundColor: c as string }} /> : null))}
          </View>
          <Row style={{ alignItems: 'flex-start' }}>
            {([[t('On hand'), s.onHand, C.ink], [t('Reserved'), s.reserved, C.madder], [t('Used'), s.consumed, C.soft]] as const).filter((_, i) => i !== 1 || canReserve(f)).map(([l, n, c]) => <View key={l} style={{ flex: 1 }}><T bold color={c}>{fmtQty(f, n)}</T><T kind="small" soft>{l}</T></View>)}
          </Row>
          <Button kind="quiet" label={t('Update what’s left')} onPress={() => go('AdjustFabric', { id: f.id })} />
        </Card>
      )}
      {canReserve(f) ? <Section title={t('Projects')} action={t('Reserve')} onAction={() => go('AllocationForm', { fabricId: f.id })}>
        {allocs.length ? allocs.map((a, i) => {
          const p = d.projects.find(x => x.id === a.projectId);
          return p ? <ListRow key={a.id} title={p.name} detail={isReserved(a) ? t(want ? '{length} needed' : '{length} reserved', { length: fmtQty(f, a.cm) }) : t('{length} used', { length: fmtQty(f, a.usedCm!) })} last={i === allocs.length - 1}
            left={<ProjectImage project={p} data={d} iconSize={16} style={{ width: 48, height: 48, borderRadius: R.sm }} />} onPress={() => go('AllocationForm', { id: a.id })} /> : null;
        }) : <T soft>{t('Not reserved for anything yet.')}</T>}
      </Section> : null}
        <Card style={{ gap: 2 }}>
          <T kind="h3">{t('Details')}</T>
          <Fact label={t('Category')} value={kindLabel(f.kind)} />
          <Fact label={t('Brand')} value={f.brand} />
          <Fact label={t('Color')} value={[f.colorName, f.colorCode].filter(Boolean).join(', ')} />
          <Fact label={t('Yarn weight')} value={f.yarnWeight && yarnWeightLabel(f.yarnWeight)} />
          <Fact label={t('One skein')} value={skein} />
          <Fact label={t('Composition')} value={f.composition.map(c => `${c.pct}% ${materialLabel(c.material).toLowerCase()}`).join(', ')} />
          <Fact label={t('Price')} value={f.pricePerMeter ? t(f.kind === 'fabric' ? '{sum} per meter' : f.kind === 'yarn' ? '{sum} per skein' : '{sum} per piece', { sum: fmtMoney(f.pricePerMeter, cur) }) : undefined} />
          <Fact label={t('Bought')} value={want ? undefined : t('{length} on {date}', { length: bought, date: fmtDate(f.purchasedAt) })} />
          <Fact label={t('Store')} value={f.store} /><Fact label={t('Address')} value={f.address} />
        </Card>
      {f.notes ? <Card><T kind="h3">{t('Notes')}</T><T>{f.notes}</T></Card> : null}
    </Detail>
  );
}
