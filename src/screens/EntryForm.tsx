import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { today } from '../domain/dates';
import { deleteEntry, newId, saveEntry } from '../domain/mutations';
import { ACTIVITIES, activity, type ActivityGroup, type ActivityLog, type ActivityType, type Entry, type Project } from '../domain/types';
import type { ScreenProps } from '../nav';
import { update, useData } from '../store/store';
import { Button, Card, Chip, Row, Segmented, T, Wrap } from '../ui/basics';
import { ask } from '../ui/dialog';
import { DateField, Field, Labeled, TimeInput } from '../ui/forms';
import { Check, Plus } from '../ui/icons';
import { Sheet, useSheet } from '../ui/layout';
import { C, R } from '../ui/theme';
import { ACTIVITY_ICON } from '../ui/visuals';
import { t } from '../i18n';

function Details({ log, onChange }: { log: ActivityLog; onChange: (x: ActivityLog) => void }) {
  const d = useData();
  const [timing, setTiming] = useState(!!log.minutes);
  const [picking, setPicking] = useState(false);
  const linked = d.projects.filter(p => log.projectIds.includes(p.id));
  const rest = d.projects.filter(p => !log.projectIds.includes(p.id) && p.status !== 'completed');
  const done = d.projects.filter(p => !log.projectIds.includes(p.id) && p.status === 'completed');
  // Projects of the matching craft first
  const fits = (p: Project) => { const a = activity(log.type); return a.craft ? p.craft === a.craft : p.craft !== 'sewing'; };
  rest.sort((a, b) => Number(fits(b)) - Number(fits(a)));
  const [showDone, setShowDone] = useState(false);
  const toggle = (id: string) => onChange({ ...log, projectIds: log.projectIds.includes(id) ? log.projectIds.filter(x => x !== id) : [...log.projectIds, id] });
  const small = (label: string, run: () => void) => (
    <Pressable role="button" onPress={run} hitSlop={6} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36 }}><Plus size={15} color={C.soft} /><T kind="small" soft>{label}</T></Pressable>
  );
  return (
    <Card style={{ gap: 8 }}>
      <T bold>{activity(log.type).short}</T>
      {linked.length ? <Wrap>{linked.map(p => <Chip key={p.id} label={p.name} on onPress={() => toggle(p.id)} />)}</Wrap> : null}
      {picking ? (
        <Wrap>
          {[...rest, ...(showDone ? done : [])].map(p => <Chip key={p.id} label={p.name} onPress={() => toggle(p.id)} />)}
          {done.length && !showDone ? <Chip label={t('Finished projects…')} onPress={() => setShowDone(true)} /> : null}
        </Wrap>
      ) : null}
      {timing ? (
        <View style={{ gap: 6 }}>
          <TimeInput label={t('Time for {name}', { name: activity(log.type).short })} value={log.minutes} onChange={m => onChange({ ...log, minutes: m || undefined })} />
          {linked.length > 1 ? <T kind="small" soft>{t('Split evenly between {n} projects.', { n: linked.length })}</T> : null}
        </View>
      ) : null}
      <Row gap={18}>
        {!picking && d.projects.length > linked.length ? small(t('Project'), () => setPicking(true)) : null}
        {timing ? null : small(t('Time'), () => setTiming(true))}
      </Row>
    </Card>
  );
}

export function EntryForm({ route, navigation }: ScreenProps<'EntryForm'>) {
  const d = useData(), { id, date, projectId } = route.params;
  const [first] = useState<Entry>(() => d.entries.find(e => e.id === id) ?? { id: newId(), date: date ?? today(), activities: [] });
  const [e, setE] = useState(first);
  const leave = useSheet(JSON.stringify(e) !== JSON.stringify(first));
  const [group, setGroup] = useState<ActivityGroup>(() => {
    if (first.activities.length) return activity(first.activities[0].type).group;
    const last = d.entries.reduce<Entry | undefined>((a, b) => (!a || b.date > a.date ? b : a), undefined)?.activities[0];
    const craft = d.projects.find(p => p.id === projectId)?.craft ?? (last ? undefined : d.projects[0]?.craft);
    return craft ? (craft === 'sewing' ? 'sewing' : 'yarn') : last ? activity(last.type).group : 'sewing';
  });
  const shown = ACTIVITIES.filter(a => a.group === group);
  const toggle = (type: ActivityType) => setE({
    ...e, activities: e.activities.some(a => a.type === type) ? e.activities.filter(a => a.type !== type)
      // A second activity usually belongs to the same project, so start from the last one.
      : [...e.activities, { type, projectIds: e.activities.at(-1)?.projectIds ?? (projectId ? [projectId] : []) }],
  });
  return (
    <Sheet title={t(id ? 'Edit entry' : 'Craft day')} disabled={!e.activities.length} onAction={() => { update(x => saveEntry(x, { ...e, note: e.note?.trim() || undefined })); leave(); }}>
      <DateField label={t('Date')} value={e.date} onChange={x => setE({ ...e, date: x })} />
      <Labeled label={t('What did you do?')}>
        <Segmented<ActivityGroup> label={t('Craft')} value={group} onChange={setGroup} options={[{ id: 'sewing', label: t('Sewing') }, { id: 'yarn', label: t('Knitting & crochet') }]} />
        <View style={{ backgroundColor: C.card, borderRadius: R.md, paddingHorizontal: 14 }}>
          {shown.map((a, i) => {
            const on = e.activities.some(x => x.type === a.id), Icon = ACTIVITY_ICON[a.id];
            return (
              <Pressable key={a.id} role="checkbox" aria-checked={on} onPress={() => toggle(a.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, paddingVertical: 8, borderBottomWidth: i < shown.length - 1 ? 1 : 0, borderColor: C.line }}>
                <Icon size={20} color={on ? C.madder : C.soft} /><T bold={on} style={{ flex: 1 }}>{a.label}</T>
                <View style={{ width: 22 }}>{on ? <Check size={20} color={C.madder} strokeWidth={3} /> : null}</View>
              </Pressable>
            );
          })}
        </View>
      </Labeled>
      {e.activities.length ? (
        <Labeled label={t('Details, if you like')}>
          <View style={{ gap: 10 }}>{e.activities.map(a => <Details key={a.type} log={a} onChange={x => setE({ ...e, activities: e.activities.map(y => (y.type === a.type ? x : y)) })} />)}</View>
        </Labeled>
      ) : null}
      <Field label={t('Note')} value={e.note ?? ''} onChangeText={note => setE({ ...e, note })} placeholder={t('Optional')} multiline style={{ minHeight: 72 }} />
      {id ? <Button kind="danger" label={t('Delete entry')} onPress={() => ask(t('Delete this entry?'), t('Its time is also taken off the linked projects.'), [{ label: t('Delete entry'), danger: true, run: () => leave(() => { navigation.goBack(); update(x => deleteEntry(x, id)); }) }])} /> : null}
    </Sheet>
  );
}
