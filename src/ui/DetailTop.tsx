import { StatusBar } from 'expo-status-bar';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, IconButton, T } from './basics';
import { Back } from './icons';
import { C } from './theme';
import { t } from '../i18n';

/** Full-width picture with back and edit on top, content below. */
export function Detail({ title, hero, onEdit, children }: { title: string; hero: ReactNode; onEdit: () => void; children: ReactNode }) {
  const nav = useNavigation(), i = useSafeAreaInsets();
  const [past, setPast] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="dark" />
      <ScrollView scrollEventThrottle={32} onScroll={e => { const y = e.nativeEvent.contentOffset.y > 170; if (y !== past) setPast(y); }} automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: i.bottom + 32 }}>
        <View style={{ height: 230 + i.top }}>{hero}</View>
        <View style={{ padding: 16, gap: 12 }}>{children}</View>
      </ScrollView>
      <View style={{ position: 'absolute', top: 0, left: 0, right: 0, paddingTop: i.top + 8, paddingBottom: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: past ? C.bg : 'transparent' }} pointerEvents="box-none">
        <IconButton icon={Back} label={t('Back')} onPress={() => nav.goBack()} />
        {past ? <T kind="h3" numberOfLines={1} style={{ flex: 1, textAlign: 'center' }}>{title}</T> : null}
        <Button label={t('Edit')} kind="quiet" onPress={onEdit} style={{ minHeight: 42, borderRadius: 21, backgroundColor: C.card }} />
      </View>
    </View>
  );
}
