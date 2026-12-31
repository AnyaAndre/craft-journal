import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { Data } from '../domain/types';
import { RuleError } from '../domain/mutations';
import { update } from '../store/store';
import { Row, T } from './basics';
import { ask, tell } from './dialog';
import { C } from './theme';
import { t } from '../i18n';

/** A tab: large title, actions on the right, scrolling content. */
export function TabScreen({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  const i = useSafeAreaInsets(), { width } = useWindowDimensions();
  // Longer titles, such as “Мои проекты”, share the row with up to three buttons.
  const size = title.length > 12 ? (width < 360 ? 16 : width < 430 ? 23 : 28) : title.length > 10 ? (width < 360 ? 19 : width < 430 ? 26 : 30) : width < 360 ? 24 : 32;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: i.top }}>
      <Row style={{ paddingHorizontal: 16, paddingTop: 10, paddingBottom: 10 }}>
        <T kind="title" style={[{ flex: 1 }, { fontSize: size }]} numberOfLines={1} adjustsFontSizeToFit>{title}</T>{actions}
      </Row>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 4, paddingBottom: 32, gap: 12, flexGrow: 1 }}>{children}</ScrollView>
    </View>
  );
}

/** Leaves a form safely: asks before throwing away typed text, including on swipe-down. */
export function useSheet(dirty: boolean) {
  const nav = useNavigation<any>();
  const [leave, setLeave] = useState<(() => void) | null>(null);
  useEffect(() => { leave?.(); }, [leave]);
  usePreventRemove(dirty && !leave, ({ data }) =>
    ask(t('Discard what you typed?'), undefined, [{ label: t('Discard'), danger: true, run: () => nav.dispatch(data.action) }], t('Keep editing')));
  return (then: () => void = () => nav.goBack()) => setLeave(() => then);
}

/** A modal form with Cancel and one clear action. */
export function Sheet({ title, action = t('Save'), onAction, disabled, children }: { title: string; action?: string; onAction?: () => void; disabled?: boolean; children: ReactNode }) {
  const nav = useNavigation();
  const i = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <Row style={{ paddingHorizontal: 16, paddingTop: Math.min(i.top, 12) + 8, paddingBottom: 8, justifyContent: 'space-between' }}>
        <Pressable role="button" onPress={() => nav.goBack()} hitSlop={8} style={{ minWidth: 64, minHeight: 44, justifyContent: 'center' }}><T color={C.madder}>{t(onAction ? 'Cancel' : 'Close')}</T></Pressable>
        <T kind="h3" numberOfLines={1} style={{ flexShrink: 1 }}>{title}</T>
        {onAction ? (
          <Pressable role="button" disabled={disabled} accessibilityState={{ disabled: !!disabled }} onPress={onAction} hitSlop={8} style={{ minWidth: 64, minHeight: 44, justifyContent: 'center', alignItems: 'flex-end', opacity: disabled ? 0.4 : 1 }}>
            <T bold color={C.madder}>{action}</T>
          </Pressable>
        ) : <View style={{ minWidth: 64 }} />}
      </Row>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ padding: 16, paddingBottom: i.bottom + 40, gap: 18 }}>{children}</ScrollView>
    </View>
  );
}

/** Run a change; if it breaks a stock rule, explain and leave everything as it was. */
export function attempt(change: (d: Data) => Data): boolean {
  try { update(change); return true; } catch (e) {
    if (e instanceof RuleError) { tell(t('That doesn’t add up'), e.message); return false; }
    throw e;
  }
}
