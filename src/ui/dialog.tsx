import { Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { create } from 'zustand';
import { T } from './basics';
import { C, R } from './theme';
import { t } from '../i18n';

export type Option = { label: string; run?: () => void; danger?: boolean };
type Dialog = { title: string; message?: string; options: Option[]; cancel: string };
const useDialog = create<{ d?: Dialog }>(() => ({}));

/** Native alert on the phone; an in-page equivalent on the web, where browser alerts can be blocked. */
export function ask(title: string, message: string | undefined, options: Option[], cancel = t('Cancel')) {
  if (Platform.OS === 'web') useDialog.setState({ d: { title, message, options, cancel } });
  else Alert.alert(title, message, [
    ...options.map(o => ({ text: o.label, onPress: o.run, style: o.danger ? ('destructive' as const) : ('default' as const) })),
    { text: cancel, style: 'cancel' as const },
  ]);
}
export const tell = (title: string, message?: string) => ask(title, message, [], t('OK'));

export function DialogHost() {
  const d = useDialog(s => s.d);
  if (!d) return null;
  const close = () => useDialog.setState({ d: undefined });
  return (
    <View style={s.wrap} accessibilityViewIsModal role="dialog" aria-label={d.title}>
      <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel={t('Close dialog')} />
      <View style={s.box}>
        <View style={{ padding: 20, gap: 6 }}>
          <T kind="h3" style={{ textAlign: 'center' }}>{d.title}</T>
          {d.message ? <T soft style={{ textAlign: 'center' }}>{d.message}</T> : null}
        </View>
        {[...d.options, { label: d.cancel } as Option].map(o => (
          <Pressable key={o.label} role="button" style={s.opt} onPress={() => { close(); o.run?.(); }}>
            <T style={{ color: o.danger ? C.danger : C.madder, fontWeight: '600', textAlign: 'center' }}>{o.label}</T>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill as object, zIndex: 50, backgroundColor: '#35203B88', alignItems: 'center', justifyContent: 'center', padding: 32 },
  box: { backgroundColor: C.card, borderRadius: R.lg, width: '100%', maxWidth: 320, overflow: 'hidden' },
  opt: { minHeight: 48, justifyContent: 'center', borderTopWidth: 1, borderColor: C.line, paddingHorizontal: 12 },
});
