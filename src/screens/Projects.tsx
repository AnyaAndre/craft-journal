import { Pressable, ScrollView, View } from 'react-native';
import { sampleData } from '../domain/sample';
import { sortProjects, type ProjectSort } from '../domain/projects';
import { CRAFTS, craftLabel, STATUSES, statusLabel } from '../domain/types';
import { useGo } from '../nav';
import { update, useData } from '../store/store';
import { useView } from '../store/view';
import { Button, Chip, Empty, IconButton, Row, Segmented, StatusTag, T } from '../ui/basics';
import { ask } from '../ui/dialog';
import { Plus, Settings, Shirt, Sort } from '../ui/icons';
import { CRAFT_ICON } from '../ui/craftIcons';
import { TabScreen } from '../ui/layout';
import { C, R } from '../ui/theme';
import { ProjectImage } from '../ui/visuals';
import { t, type Key } from '../i18n';

const SORTS: [ProjectSort, Key][] = [['newest', 'Newest first'], ['name', 'Name'], ['due', 'Target date'], ['status', 'Status']];

export function Projects() {
  const d = useData(), go = useGo();
  const { projectStatus: st, projectCraft: craft, projectSort } = useView();
  const list = sortProjects(d.projects.filter(p => (st === 'all' || p.status === st) && (craft === 'all' || p.craft === craft)), projectSort);
  const blank = !d.projects.length && !d.fabrics.length && !d.entries.length;
  return (
    <TabScreen title={t('My Projects')} actions={<>
      <IconButton icon={Settings} label={t('Settings')} onPress={() => go('Settings')} />
      {d.projects.length > 1 ? <IconButton icon={Sort} label={t('Sort projects')} onPress={() => ask(t('Sort projects by'), undefined, SORTS.map(([id, label]) => ({ label: id === projectSort ? `✓ ${t(label)}` : t(label), run: () => useView.setState({ projectSort: id }) })))} /> : null}
      <IconButton icon={Plus} label={t('Add project')} filled onPress={() => go('ProjectForm', {})} />
    </>}>
      {d.projects.length ? (
        <>
          <Segmented label={t('Craft')} value={craft} onChange={projectCraft => useView.setState({ projectCraft })} options={[{ id: 'all', label: t('All') }, ...CRAFTS]} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            {[{ id: 'all' as const, label: t('All') }, ...STATUSES].map(s => <Chip key={s.id} label={s.label} on={st === s.id} onPress={() => useView.setState({ projectStatus: s.id })} />)}
          </ScrollView>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
            {list.map(p => { const Icon = CRAFT_ICON[p.craft]; return (
              <View key={p.id} style={{ width: '50%', padding: 6 }}>
                <Pressable role="button" aria-label={`${p.name}, ${craftLabel(p.craft)}, ${statusLabel(p.status)}`} onPress={() => go('Project', { id: p.id })}
                  style={({ pressed }) => ({ backgroundColor: C.card, borderRadius: R.md, overflow: 'hidden', flex: 1, opacity: pressed ? 0.8 : 1 })}>
                  <ProjectImage project={p} data={d} style={{ aspectRatio: 1 }} />
                  <View style={{ padding: 12, gap: 8, flex: 1, justifyContent: 'space-between' }}>
                    <T bold numberOfLines={2}>{p.name}</T>
                    <Row style={{ justifyContent: 'space-between' }}><StatusTag status={p.status} /><Icon size={18} color={C.soft} /></Row>
                  </View>
                </Pressable>
              </View>
            ); })}
          </View>
          {list.length ? null : <T soft style={{ textAlign: 'center', padding: 32 }}>{t('No projects match.')}</T>}
        </>
      ) : (
        <Empty icon={Shirt} title={t('What are you making?')} body={t('Sewing, knitting or crochet: a name is enough to start. Materials, photos and costs can come later.')}>
          <Button label={t('Add your first project')} icon={Plus} onPress={() => go('ProjectForm', {})} />
          {blank ? <Button kind="quiet" label={t('Look around with sample data')} onPress={() => update(x => ({ ...sampleData(x.settings.currency), settings: x.settings }))} /> : null}
        </Empty>
      )}
    </TabScreen>
  );
}
