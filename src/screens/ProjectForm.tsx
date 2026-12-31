import { useState } from 'react';
import { View } from 'react-native';
import { today } from '../domain/dates';
import { safeUrl } from '../domain/format';
import { deleteProject, newId, saveProject } from '../domain/mutations';
import { NEEDLE_TYPES, YARN_WEIGHTS, type Craft, type Project } from '../domain/types';
import type { ScreenProps } from '../nav';
import { update, useData } from '../store/store';
import { useView } from '../store/view';
import { Button, Chip, Row, Wrap } from '../ui/basics';
import { ask } from '../ui/dialog';
import { CraftPicker, Disclosure, Field, FlexDateField, Labeled, NumInput, PhotoField, TimeInput } from '../ui/forms';
import { Sheet, useSheet } from '../ui/layout';
import { t } from '../i18n';

type Draft = Omit<Project, 'craft'> & { craft?: Craft };
const blank = (craft?: Craft): Draft => ({ id: newId(), name: '', craft, status: 'planned', statusLog: [{ status: 'planned', date: today() }], createdAt: today(), timeAdjustMin: 0, supplies: [], expenses: [] });

export function ProjectForm({ route, navigation }: ScreenProps<'ProjectForm'>) {
  const d = useData(), view = useView.getState().projectCraft;
  const [first] = useState<Draft>(() => d.projects.find(p => p.id === route.params?.id)
    // Suggest the craft being looked at, or the one used last. Someone's very first project has to choose.
    ?? blank(view === 'all' ? d.projects[0]?.craft : view));
  const [p, setP] = useState(first);
  const isNew = !route.params?.id;
  const leave = useSheet(JSON.stringify(p) !== JSON.stringify(first));
  const set = (x: Partial<Draft>) => setP({ ...p, ...x });
  const badUrl = !!p.patternUrl?.trim() && !safeUrl(p.patternUrl);
  const save = () => {
    update(x => saveProject(x, { ...p, craft: p.craft!, name: p.name.trim(), patternUrl: safeUrl(p.patternUrl) }));
    if (view !== 'all' && view !== p.craft) useView.setState({ projectCraft: 'all' });
    leave(isNew ? () => navigation.replace('Project', { id: p.id }) : undefined);
  };
  const more = (
    <>
      <Field label={t('Link to the pattern')} value={p.patternUrl ?? ''} onChangeText={patternUrl => set({ patternUrl })} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} error={badUrl ? t('This doesn’t look like a web link.') : undefined} />
      <FlexDateField value={p.due} onChange={due => set({ due })} />
      <Labeled label={t('Estimated time')} hint={t('Your guess. Real time is tracked separately.')}><TimeInput label={t('Estimated time')} value={p.estimateMin} onChange={estimateMin => set({ estimateMin })} /></Labeled>
      <Field label={t('Notes')} value={p.notes ?? ''} onChangeText={notes => set({ notes })} multiline placeholder={t('Ideas, fit changes, lessons learned')} />
    </>
  );
  const yarnCraft = p.craft === 'knitting' || p.craft === 'crochet';
  const craftFields = yarnCraft ? (
    <>
      {p.craft === 'knitting' ? (
        <>
          <Field label={t('Needle size')} value={p.needleSize ?? ''} onChangeText={needleSize => set({ needleSize })} placeholder={t('4 mm, or several: 3.5, 4')} />
          <Labeled label={t('Needle type')}><Wrap>{NEEDLE_TYPES.map(n => { const on = !!p.needleTypes?.includes(n.id); return <Chip key={n.id} label={n.label} on={on} onPress={() => set({ needleTypes: on ? p.needleTypes!.filter(x => x !== n.id) : [...(p.needleTypes ?? []), n.id] })} />; })}</Wrap></Labeled>
        </>
      ) : <Field label={t('Hook size')} value={p.hookSize ?? ''} onChangeText={hookSize => set({ hookSize })} placeholder={t('5 mm')} />}
      <Labeled label={t('Yarn weight')}><Wrap>{YARN_WEIGHTS.map(w => <Chip key={w.id} label={w.label} on={p.yarnWeight === w.id} onPress={() => set({ yarnWeight: p.yarnWeight === w.id ? undefined : w.id })} />)}</Wrap></Labeled>
      <Labeled label={t('Gauge per 10 × 10 cm')}>
        <Row gap={10}><NumInput label={t('Gauge')} unit={t('sts')} digits={1} value={p.gaugeStitches} onChange={gaugeStitches => set({ gaugeStitches })} /><NumInput label={t('Gauge')} unit={t('rows')} digits={1} value={p.gaugeRows} onChange={gaugeRows => set({ gaugeRows })} /></Row>
      </Labeled>
      <Field label={t('Stitch patterns and techniques')} value={p.techniques ?? ''} onChangeText={techniques => set({ techniques })} placeholder={t(p.craft === 'knitting' ? 'Cables, twisted rib' : 'Mesh, granny squares')} multiline style={{ minHeight: 72 }} />
      <Field label={t(p.craft === 'knitting' ? 'Knitting notes' : 'Crochet notes')} value={p.craftNotes ?? ''} onChangeText={craftNotes => set({ craftNotes })} placeholder={t('Changes to the pattern, repeats, sizes')} multiline style={{ minHeight: 72 }} />
    </>
  ) : null;
  const craftTitle = t(p.craft === 'knitting' ? 'Needles, yarn weight and gauge' : 'Hook, yarn weight and gauge');
  return (
    <Sheet title={t(isNew ? 'New project' : 'Edit project')} onAction={save} disabled={!p.name.trim() || !p.craft || badUrl}>
      <Labeled label={t('Craft')}><CraftPicker value={p.craft} onChange={craft => set({ craft })} /></Labeled>
      <Field label={t('Name')} value={p.name} onChangeText={name => set({ name })} placeholder={t(p.craft === 'knitting' ? 'Cabled wool cardigan' : p.craft === 'crochet' ? 'Granny square blanket' : 'Linen summer dress')} autoFocus={isNew && !!first.craft} hint={isNew ? t('That’s all you need. You can add materials and costs on the next screen.') : undefined} />
      <Row gap={12}>
        <PhotoField label={t('Inspiration photo')} value={p.refPhoto} onChange={refPhoto => set({ refPhoto })} />
        {isNew ? null : <PhotoField label={t('Finished photo')} value={p.resultPhoto} onChange={resultPhoto => set({ resultPhoto })} />}
      </Row>
      {!craftFields ? null : isNew ? <Disclosure key={p.craft} label={craftTitle}>{craftFields}</Disclosure> : craftFields}
      {isNew ? <Disclosure label={t('Pattern link, target date and more')}>{more}</Disclosure> : more}
      {isNew ? null : (
        <View style={{ marginTop: 12 }}>
          <Button kind="danger" label={t('Delete project')} onPress={() => ask(t('Delete “{name}”?', { name: first.name }), t('Its notes, supplies and expenses are deleted. Reserved materials become free again, and your craft days stay.'), [{
            label: t('Delete project'), danger: true, run: () => leave(() => { navigation.popToTop(); update(x => deleteProject(x, p.id)); }),
          }])} />
        </View>
      )}
    </Sheet>
  );
}
