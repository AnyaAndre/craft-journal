import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { fmtDayLong, monthTitle, parts, shiftMonth, today } from '../domain/dates';
import { fmtTime } from '../domain/format';
import { activity } from '../domain/types';
import { useGo } from '../nav';
import { useData } from '../store/store';
import { Button, Card, IconButton, Row, T } from '../ui/basics';
import { MonthGrid, Stepper } from '../ui/forms';
import { Plus } from '../ui/icons';
import { TabScreen } from '../ui/layout';
import { C } from '../ui/theme';
import { ACTIVITY_ICON } from '../ui/visuals';
import { count, t } from '../i18n';

export function SewingDays() {
  const d = useData(), go = useGo(), now = today();
  const [date, setDate] = useState(now);
  const [v, setV] = useState(() => parts(now));
  const byDay = new Map<string, number>();
  d.entries.forEach(e => byDay.set(e.date, (byDay.get(e.date) ?? 0) + e.activities.length));
  const list = d.entries.filter(e => e.date === date);
  const move = (by: number) => { const n = shiftMonth(v.y, v.m, by); setV({ ...v, ...n }); };
  const names = (ids: string[]) => ids.map(i => d.projects.find(p => p.id === i)?.name).filter(Boolean).join(', ');
  const offToday = date !== now || v.y !== parts(now).y || v.m !== parts(now).m;
  return (
    <TabScreen title={t('Craft Days')} actions={<>
      {offToday ? <Button kind="quiet" label={t('Today')} onPress={() => { setDate(now); setV(parts(now)); }} style={{ minHeight: 42, borderRadius: 21 }} /> : null}
      <IconButton icon={Plus} label={t('Add to this day')} filled onPress={() => go('EntryForm', { date })} />
    </>}>
      <Card style={{ padding: 12 }}>
        <Stepper label={monthTitle(v.y, v.m)} onBack={() => move(-1)} onNext={() => move(1)} />
        <MonthGrid y={v.y} m={v.m} selected={date} onSelect={setDate} renderDay={x => ({ marked: byDay.has(x), label: byDay.has(x) ? count(byDay.get(x)!, 'activity') : undefined })} />
      </Card>
      <T kind="h2" style={{ marginTop: 6 }}>{date === now ? t('Today') : fmtDayLong(date)}</T>
      {list.map(e => (
        <Pressable key={e.id} role="button" aria-label={t('Edit entry')} onPress={() => go('EntryForm', { id: e.id })} style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}>
          <Card style={{ gap: 12 }}>
            {e.activities.map((a, i) => {
              const Icon = ACTIVITY_ICON[a.type];
              return (
                <Row key={i} gap={12}>
                  <View style={{ width: 38, height: 38, borderRadius: 12, backgroundColor: C.tealTint, alignItems: 'center', justifyContent: 'center' }}><Icon size={19} color={C.teal} /></View>
                  <View style={{ flex: 1 }}><T bold>{activity(a.type).short}</T>{a.projectIds.length ? <T kind="small" soft>{names(a.projectIds)}</T> : null}</View>
                  {a.minutes ? <T kind="small" soft>{fmtTime(a.minutes)}</T> : null}
                </Row>
              );
            })}
            {e.note ? <T soft>{e.note}</T> : null}
          </Card>
        </Pressable>
      ))}
      {list.length
        ? <Button kind="quiet" icon={Plus} label={t('Add another entry')} onPress={() => go('EntryForm', { date })} />
        : (
          <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 24 }}>
            <T soft style={{ textAlign: 'center', maxWidth: 280 }}>{t(d.entries.length ? 'Nothing recorded on this day.' : 'Sewed, knitted, wound yarn or just browsed patterns? It all counts as a craft day.')}</T>
            <Button icon={Plus} label={t('Record what you did')} onPress={() => go('EntryForm', { date })} />
          </Card>
        )}
    </TabScreen>
  );
}
