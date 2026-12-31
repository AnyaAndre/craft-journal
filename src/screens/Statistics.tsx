import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { parts, shiftMonth, today } from '../domain/dates';
import { fmtMeters, fmtMoney, fmtTime } from '../domain/format';
import { computeStats, firstYear, periodLabel, type Period } from '../domain/stats';
import { fmtGrams, fmtSkeins, fmtYarnMeters, SKEIN } from '../domain/quantity';
import { CRAFTS, type Craft } from '../domain/types';
import { useData } from '../store/store';
import { Bars, Columns } from '../ui/bars';
import { Card, Empty, ListRow, Row, Segmented, T } from '../ui/basics';
import { CRAFT_ICON } from '../ui/craftIcons';
import { Stepper } from '../ui/forms';
import { Chart } from '../ui/icons';
import { TabScreen } from '../ui/layout';
import { C } from '../ui/theme';
import { count, t, word } from '../i18n';

const DAY = { all: 'craftDay', sewing: 'sewingDay', knitting: 'knittingDay', crochet: 'crochetDay' } as const;

const Stat = ({ value, label }: { value: string; label: string }) => (
  <View style={{ width: '50%', paddingVertical: 8, paddingRight: 8 }}><T kind="h2">{value}</T><T kind="small" soft>{label}</T></View>
);
const Grid = ({ children }: { children: ReactNode }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>{children}</View>;
const Sub = ({ title, children }: { title: string; children: ReactNode }) => <View style={{ gap: 12, marginTop: 10 }}><T bold>{title}</T>{children}</View>;

export function Statistics() {
  const d = useData(), now = parts(today());
  const [kind, setKind] = useState<Period['kind']>('all');
  const [craft, setCraft] = useState<Craft | 'all'>('all');
  const [at, setAt] = useState({ y: now.y, m: now.m });
  const period: Period = kind === 'all' ? { kind } : kind === 'year' ? { kind, y: at.y } : { kind, ...at };
  const s = computeStats(d, period, undefined, craft), money = (n: number) => fmtMoney(n, d.settings.currency);
  const min = Math.min(firstYear(d), now.y);
  const step = (by: number) => {
    const n = kind === 'year' ? { ...at, y: at.y + by } : shiftMonth(at.y, at.m, by);
    if (n.y >= min - 1) setAt(n);
  };
  const atEnd = kind === 'year' ? at.y >= now.y : at.y * 12 + at.m >= now.y * 12 + now.m;
  if (!d.projects.length && !d.fabrics.length && !d.entries.length) return (
    <TabScreen title={t('Statistics')}><Empty icon={Chart} title={t('Nothing to count yet')} body={t('Add projects, materials or craft days in the other tabs and your totals appear here by themselves.')} /></TabScreen>
  );
  const when = kind === 'all' ? '' : kind === 'year' ? t(atEnd ? ' now' : ' at year’s end') : t(atEnd ? ' now' : ' at month’s end');
  return (
    <TabScreen title={t('Statistics')}>
      <Segmented label={t('Craft')} value={craft} onChange={setCraft} options={[{ id: 'all', label: t('All') }, ...CRAFTS]} />
      <Segmented label={t('Period')} value={kind} onChange={setKind} options={[{ id: 'all', label: t('All time') }, { id: 'year', label: t('Year') }, { id: 'month', label: t('Month') }]} />
      {kind === 'all' ? null : <Stepper label={periodLabel(period)} onBack={() => step(-1)} onNext={() => step(1)} nextDisabled={atEnd} />}

      <Card>
        <T kind="h3">{t(craft === 'all' ? 'Craft time' : craft === 'sewing' ? 'Sewing' : craft === 'knitting' ? 'Knitting|activity' : 'Crochet|activity')}</T>
        <Grid>
          <Stat value={String(s.activity.days)} label={word(s.activity.days, DAY[craft])} />
          <Stat value={fmtTime(s.activity.minutes)} label={t('time logged')} />
          {s.activity.avgMinPerDay ? <Stat value={fmtTime(s.activity.avgMinPerDay)} label={t('on average, over {days} with time logged', { days: count(s.activity.timedDays, 'day') })} /> : null}
        </Grid>
        {s.timeline.some(x => x.value) ? <Sub title={t('Craft days')}><Columns items={s.timeline} unit={t('craft days')} /></Sub> : null}
        {s.activity.byType.length ? <Sub title={t('What you did')}><Bars color={C.teal} format={n => `${n}×`} items={s.activity.byType.map(a => ({ label: a.label, value: a.value, note: a.minutes ? fmtTime(a.minutes) : undefined }))} /></Sub> : null}
        {s.activity.noCraftMinutes ? <T kind="small" soft>{t('{time} of yarn work isn’t linked to a project, so it counts here but not under Knitting or Crochet.', { time: fmtTime(s.activity.noCraftMinutes) })}</T> : null}
      </Card>

      {craft === 'all' ? (
        <Card style={{ gap: 0 }}>
          <T kind="h3" style={{ marginBottom: 4 }}>{t('By craft')}</T>
          {CRAFTS.map((c, i) => {
            const x = computeStats(d, period, undefined, c.id), Icon = CRAFT_ICON[c.id];
            return <ListRow key={c.id} last={i === CRAFTS.length - 1} onPress={() => setCraft(c.id)} title={c.label} right={money(x.money.total)}
              left={<View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: C.madderTint, alignItems: 'center', justifyContent: 'center' }}><Icon size={22} color={C.madder} /></View>}
              detail={`${count(x.projects.created, 'project')}, ${t('{n} completed', { n: x.projects.completed })}\n${count(x.activity.days, 'day')}, ${fmtTime(x.activity.minutes)}`} />;
          })}
          {s.money.noCraft > 0.004 ? <T kind="small" soft style={{ marginTop: 8 }}>{t('Plus {sum} for yarn and tools that aren’t in a project yet.', { sum: money(s.money.noCraft) })}</T> : null}
        </Card>
      ) : null}

      <Card>
        <T kind="h3">{t('Projects')}</T>
        <Grid>
          <Stat value={String(s.projects.created)} label={t('created')} />
          <Stat value={String(s.projects.completed)} label={t('completed')} />
          <Stat value={String(s.projects.inProgress)} label={t('in progress') + when} />
          <Stat value={String(s.projects.onHold)} label={t('on hold') + when} />
          <Stat value={s.projects.completionRate === undefined ? t('None yet') : `${Math.round(s.projects.completionRate * 100)}%`} label={t(kind === 'all' ? 'completion rate' : 'of projects created then are finished')} />
          <Stat value={s.projects.avgMinPerCompleted ? fmtTime(s.projects.avgMinPerCompleted) : t('No time yet')} label={t('average per completed project')} />
        </Grid>
      </Card>

      <Card>
        <T kind="h3">{t('Spending')}</T>
        <T kind="number">{money(s.money.total)}</T>
        {s.money.materials > 0.004 ? <T soft>{t('Materials: {sum}', { sum: money(s.money.materials) })}</T> : null}
        {s.money.byCategory.length ? <Sub title={t('By category')}><Bars items={s.money.byCategory} format={money} /></Sub> : <T soft>{t('Nothing spent in this period.')}</T>}
        {s.money.byProject.length ? <Sub title={t('By project')}><Bars items={s.money.byProject} format={money} /></Sub> : null}
      </Card>

      {craft === 'sewing' || (craft === 'all' && (d.fabrics.some(f => f.kind === 'fabric') || !s.yarn.any)) ? <Card>
        <T kind="h3">{t('Fabric')}</T>
        <Row style={{ alignItems: 'flex-start' }}>
          {([[t('bought'), s.fabric.purchased], [t('used'), s.fabric.consumed], [t('on hand now'), s.fabric.onHand]] as const).map(([l, n]) => <View key={l} style={{ flex: 1 }}><T kind="h3">{fmtMeters(n)}</T><T kind="small" soft>{l}</T></View>)}
        </Row>
        {s.fabric.byFibre.length ? <Sub title={t('Bought, by material')}><Bars color={C.teal} items={s.fabric.byFibre} format={fmtMeters} /></Sub> : null}
      </Card> : null}

      {craft === 'knitting' || craft === 'crochet' || (craft === 'all' && s.yarn.any) ? <Card>
        <T kind="h3">{t('Yarn')}</T>
        <Row style={{ alignItems: 'flex-start' }}>
          {([[t('bought'), s.yarn.purchased], [t('used'), s.yarn.consumed], [t('on hand now'), s.yarn.onHand]] as const).map(([l, y]) => (
            <View key={l} style={{ flex: 1 }}><T kind="h3">{fmtGrams(y.g)}</T><T bold>{fmtYarnMeters(y.m)}</T><T kind="small" soft>{fmtSkeins(y.skeins * SKEIN)}</T><T kind="small" soft>{l}</T></View>
          ))}
        </Row>
        {s.yarn.byFibre.length ? <Sub title={t('Bought, by material')}><Bars color={C.teal} items={s.yarn.byFibre} format={fmtGrams} /></Sub> : null}
        {craft !== 'all' ? <T kind="small" soft>{t('Used counts this craft only. Bought and on hand include all your yarn.')}</T> : null}
        {s.yarn.incomplete ? <T kind="small" soft>{t('Some yarn has no weight or length per skein, so it is missing from the grams or meters.')}</T> : null}
      </Card> : null}
    </TabScreen>
  );
}
