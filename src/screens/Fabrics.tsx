import { Pressable, ScrollView, View } from 'react-native';
import { fmtQty } from '../domain/quantity';
import { KINDS } from '../domain/types';
import { canReserve, filterCount, isReserved, matches, noFilter, sortFabrics, stockOf, type FabricSort } from '../domain/inventory';
import { useGo } from '../nav';
import { useData } from '../store/store';
import { useView } from '../store/view';
import { Button, Chip, Empty, IconButton, Row, Segmented, T } from '../ui/basics';
import { ask } from '../ui/dialog';
import { Filter, Layers, Plus, Sort } from '../ui/icons';
import { CRAFT_ICON, KIND_ICON } from '../ui/craftIcons';
import { TabScreen } from '../ui/layout';
import { C, R } from '../ui/theme';
import { FabricImage, PinkedEdge } from '../ui/visuals';
import { count, t, type Key } from '../i18n';

const SORTS: [FabricSort, Key][] = [['newest', 'Newest first'], ['name', 'Name'], ['most', 'Most available'], ['least', 'Least available'], ['price', 'Price']];

export function Fabrics() {
  const d = useData(), go = useGo();
  const { fabricFilter: f, fabricSort } = useView();
  const list = sortFabrics(d.fabrics.filter(x => matches(x, d.allocations, f)), d.allocations, fabricSort);
  const n = filterCount(f) - (f.status !== 'all' ? 1 : 0) - (f.kind !== 'all' ? 1 : 0);
  return (
    <TabScreen title={t('My Supplies')} actions={<>
      {d.fabrics.length > 1 ? <>
        <IconButton icon={Filter} label={t('Filter supplies')} badge={n} onPress={() => go('FabricFilter')} />
        <IconButton icon={Sort} label={t('Sort supplies')} onPress={() => ask(t('Sort supplies by'), undefined, SORTS.map(([id, label]) => ({ label: id === fabricSort ? `✓ ${t(label)}` : t(label), run: () => useView.setState({ fabricSort: id }) })))} />
      </> : null}
      <IconButton icon={Plus} label={t('Add to supplies')} filled onPress={() => go('FabricForm', { kind: f.kind === 'all' ? undefined : f.kind })} />
    </>}>
      {d.fabrics.length ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
            {[{ id: 'all' as const, label: t('All') }, ...KINDS].map(k => <Chip key={k.id} label={k.label} icon={k.id === 'all' ? undefined : KIND_ICON[k.id]} on={f.kind === k.id} onPress={() => useView.setState({ fabricFilter: { ...f, kind: k.id } })} />)}
          </ScrollView>
          <Segmented label={t('Availability')} value={f.status} onChange={status => useView.setState({ fabricFilter: { ...f, status } })} options={[{ id: 'all', label: t('All') }, { id: 'in_stock', label: t('In stock') }, { id: 'want', label: t('Want to buy') }]} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 }}>
            {list.map(x => {
              const s = stockOf(x, d.allocations), users = [...new Set(d.allocations.filter(a => a.fabricId === x.id && isReserved(a)).map(a => a.projectId))], n1 = users.length;
              const UserIcon = CRAFT_ICON[d.projects.find(p => p.id === users[0])?.craft ?? 'sewing'];
              const want = x.status === 'want';
              const amount = want ? (x.purchasedCm ? t('Want {length}', { length: fmtQty(x, x.purchasedCm) }) : t('Want to buy')) : canReserve(x) ? t('{length} free', { length: fmtQty(x, s.free) }) : fmtQty(x, s.free);
              return (
                <View key={x.id} style={{ width: '50%', padding: 6 }}>
                  <Pressable role="button" aria-label={`${x.name}, ${amount}${n1 ? `, ${t('Reserved')}: ${count(n1, 'project')}` : ''}`} onPress={() => go('Fabric', { id: x.id })}
                    style={({ pressed }) => ({ backgroundColor: C.card, borderRadius: R.md, overflow: 'hidden', flex: 1, opacity: pressed ? 0.8 : 1 })}>
                    <View style={{ aspectRatio: 1.15, opacity: want ? 0.55 : 1 }}><FabricImage fabric={x} style={{ flex: 1 }} />{x.kind === 'fabric' ? <PinkedEdge /> : null}</View>
                    {n1 ? (
                      <Row gap={4} style={{ position: 'absolute', top: 8, right: 8, backgroundColor: C.card, borderRadius: 14, height: 28, paddingHorizontal: 8 }}>
                        <UserIcon size={15} color={C.madder} strokeWidth={2.4} /><T kind="small" bold color={C.madder}>{n1}</T>
                      </Row>
                    ) : null}
                    <View style={{ padding: 12, paddingTop: x.kind === 'fabric' ? 6 : 10, gap: 3 }}>
                      <T bold numberOfLines={2}>{x.name}</T>
                      <T kind="small" bold={!want} color={want ? C.brass : s.free > 0 ? C.teal : C.soft}>{amount}</T>
                      {!want && s.reserved ? <T kind="small" soft>{t('{length} reserved', { length: fmtQty(x, s.reserved) })}</T> : null}
                    </View>
                  </Pressable>
                </View>
              );
            })}
          </View>
          {list.length ? null : <View style={{ alignItems: 'center', gap: 12, padding: 32 }}><T soft>{t('Nothing matches these filters.')}</T><Button kind="quiet" label={t('Clear filters')} onPress={() => useView.setState({ fabricFilter: noFilter })} /></View>}
        </>
      ) : (
        <Empty icon={Layers} title={t('Your supplies')} body={t('Fabric, yarn, needles, buttons: add what you have and what you’d love to buy, so you always know what is free for the next idea.')}>
          <Button label={t('Add fabric')} icon={KIND_ICON.fabric} onPress={() => go('FabricForm', { kind: 'fabric' })} />
          <Button label={t('Add yarn')} icon={KIND_ICON.yarn} onPress={() => go('FabricForm', { kind: 'yarn' })} />
          <Button kind="quiet" label={t('Add something else')} onPress={() => go('FabricForm', { kind: 'tools' })} />
        </Empty>
      )}
    </TabScreen>
  );
}
