import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';
import { daysInMonth, fmtDate, fmtFlex, monthGrid, monthTitle, monthsShort, weekdays, parts, shiftMonth, today } from '../domain/dates';
import { numText, parseNum } from '../domain/format';
import { fmtGrams, fmtSkeins, fmtYarnMeters, gramsOf, metersOf, SKEIN } from '../domain/quantity';
import { CRAFTS, type Craft, type Fabric, type FlexDate, type ISODate } from '../domain/types';
import { CRAFT_ICON } from './craftIcons';
import { savePhoto } from '../store/photos';
import { Chip, IconButton, Row, Segmented, T, Wrap } from './basics';
import { ask, tell } from './dialog';
import { Back, Camera, Down, Forward, Minus, Plus } from './icons';
import { C, R } from './theme';
import { Photo } from './visuals';
import { t } from '../i18n';

export const Labeled = ({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) => (
  <View style={{ gap: 6 }}>
    <T kind="small" bold>{label}</T>
    {children}
    {error ? <T kind="small" color={C.danger} role="alert">{error}</T> : hint ? <T kind="small" soft>{hint}</T> : null}
  </View>
);
export const Input = ({ style, ...p }: TextInputProps) => (
  <TextInput placeholderTextColor={C.faint} maxFontSizeMultiplier={1.5} {...p} style={[st.input, p.multiline && { minHeight: 96, paddingTop: 12, textAlignVertical: 'top' }, style]} />
);
export const Field = ({ label, hint, error, ...p }: TextInputProps & { label: string; hint?: string; error?: string }) =>
  <Labeled label={label} hint={hint} error={error}><Input accessibilityLabel={label} {...p} /></Labeled>;

/** Two small number boxes that read and write one integer: metres + centimetres, or hours + minutes. */
function Pair({ value, onChange, base, units, label }: { value?: number; onChange: (v?: number) => void; base: number; units: [string, string]; label: string }) {
  const split = (v?: number): [string, string] => (v === undefined ? ['', ''] : [String(Math.floor(v / base)), v % base ? String(v % base) : '']);
  const [txt, setTxt] = useState(split(value));
  const [last, setLast] = useState(value);
  if (value !== last) { setLast(value); setTxt(split(value)); }
  const edit = (i: 0 | 1, s: string) => {
    const next: [string, string] = i ? [txt[0], s.replace(/\D/g, '')] : [s.replace(/[^\d.,]/g, ''), txt[1]];
    setTxt(next);
    const big = parseNum(next[0]), small = parseNum(next[1]);
    const v = big === undefined && small === undefined ? undefined : Math.round((big ?? 0) * base + (small ?? 0));
    setLast(v);
    onChange(v);
  };
  return (
    <Row gap={10}>
      {units.map((u, i) => (
        <Row key={u} gap={6} style={st.pair}>
          <TextInput value={txt[i]} onChangeText={s => edit(i as 0 | 1, s)} keyboardType={i ? 'number-pad' : 'decimal-pad'} inputMode={i ? 'numeric' : 'decimal'} placeholder="0" placeholderTextColor={C.faint}
            accessibilityLabel={`${label}, ${u}`} selectTextOnFocus maxLength={6} maxFontSizeMultiplier={1.4} style={st.pairInput} />
          <T soft>{u}</T>
        </Row>
      ))}
    </Row>
  );
}
/** One number box. Accepts a comma or a point; keeps what was typed while it still means the same number. */
export function NumInput({ value, onChange, label, unit, placeholder = '0', digits = 2, style }: { value?: number; onChange: (v?: number) => void; label: string; unit?: string; placeholder?: string; digits?: number; style?: StyleProp<ViewStyle> }) {
  const cut = (v?: number) => (v === undefined ? undefined : Math.round(v * 10 ** digits) / 10 ** digits);
  const shown = cut(value);
  const [txt, setTxt] = useState(numText(shown));
  const [last, setLast] = useState(shown);
  if (shown !== last) { setLast(shown); setTxt(numText(shown)); }
  return (
    <Row gap={6} style={[st.pair, style]}>
      <TextInput value={txt} accessibilityLabel={unit ? `${label}, ${unit}` : label} keyboardType={digits ? 'decimal-pad' : 'number-pad'} inputMode={digits ? 'decimal' : 'numeric'} placeholder={placeholder} placeholderTextColor={C.faint} selectTextOnFocus maxLength={8} maxFontSizeMultiplier={1.4} style={st.pairInput}
        onChangeText={s => {
          const clean = s.replace(digits ? /[^\d.,]/g : /\D/g, ''), v = cut(parseNum(clean));
          setTxt(clean); setLast(v); onChange(v);
        }} />
      {unit ? <T soft>{unit}</T> : null}
    </Row>
  );
}

/** Amount of any inventory item, in the units that make sense for it. The value is in base units (see quantity.ts). */
export function QtyInput({ item, value, onChange, label }: PairProps & { item: Pick<Fabric, 'kind' | 'skeinG' | 'skeinM'> }) {
  const units = [...(item.skeinG ? ['g' as const] : []), ...(item.skeinM ? ['m' as const] : []), 'skeins' as const];
  const [picked, setPicked] = useState<'g' | 'm' | 'skeins'>(units[0]);
  if (item.kind === 'fabric') return <LengthInput label={label} value={value} onChange={onChange} />;
  if (item.kind !== 'yarn') return <NumInput label={label} unit={t('pcs')} digits={0} value={value} onChange={onChange} />;
  const unit = units.includes(picked) ? picked : units[0];
  const per = unit === 'g' ? item.skeinG! : unit === 'm' ? item.skeinM! : 1;
  const name = { g: t('g'), m: t('m'), skeins: t('skeins') };
  const other = value ? [unit !== 'g' && item.skeinG ? fmtGrams(gramsOf(item, value)!) : '', unit !== 'm' && item.skeinM ? fmtYarnMeters(metersOf(item, value)!) : '', unit !== 'skeins' ? fmtSkeins(value) : ''].filter(Boolean).join(', ') : '';
  return (
    <View style={{ gap: 6 }}>
      <Row gap={10}>
        <NumInput label={label} unit={name[unit]} value={value === undefined ? undefined : (value / SKEIN) * per} onChange={v => onChange(v === undefined ? undefined : Math.round((v / per) * SKEIN))} />
        {units.length > 1 ? <View style={{ flex: 1.3 }}><Segmented label={t('Unit')} value={unit} onChange={setPicked} options={units.map(u => ({ id: u, label: name[u] }))} /></View> : null}
      </Row>
      {other ? <T kind="small" soft>= {other}</T> : null}
    </View>
  );
}

type PairProps = { value?: number; onChange: (v?: number) => void; label: string };
export const LengthInput = (p: PairProps) => <Pair {...p} base={100} units={[t('m'), t('cm')]} />;
export const TimeInput = (p: PairProps) => <Pair {...p} base={60} units={[t('h'), t('min')]} />;

export function MonthGrid({ y, m, selected, onSelect, renderDay }: {
  y: number; m: number; selected?: ISODate; onSelect: (d: ISODate) => void;
  renderDay?: (d: ISODate) => { marked?: boolean; label?: string };
}) {
  const now = today();
  return (
    <View style={{ gap: 2 }}>
      <Row gap={0}>{weekdays().map(d => <Text key={d} maxFontSizeMultiplier={1.2} style={st.wd}>{d}</Text>)}</Row>
      {monthGrid(y, m).map((w, i) => (
        <Row key={i} gap={0}>
          {w.map((d, j) => {
            if (!d) return <View key={j} style={st.cell} />;
            const on = d === selected, x = renderDay?.(d);
            return (
              <Pressable key={j} style={st.cell} onPress={() => onSelect(d)} role="button" aria-label={`${fmtDate(d)}${x?.label ? `, ${x.label}` : ''}`} accessibilityState={{ selected: on }}>
                <View style={[st.day, x?.marked && st.marked, on && st.dayOn]}>
                  <Text maxFontSizeMultiplier={1.2} style={{ fontSize: 16, fontWeight: on || x?.marked || d === now ? '700' : '400', color: on ? '#fff' : x?.marked ? C.teal : d === now ? C.madder : C.ink }}>{parts(d).d}</Text>
                </View>
                <View style={{ height: 4, width: 4, borderRadius: 2, backgroundColor: d === now ? C.madder : 'transparent' }} />
              </Pressable>
            );
          })}
        </Row>
      ))}
    </View>
  );
}
export function Stepper({ label, onBack, onNext, nextDisabled }: { label: string; onBack: () => void; onNext: () => void; nextDisabled?: boolean }) {
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <IconButton icon={Back} label={t('Previous')} onPress={onBack} />
      <T kind="h3" aria-live="polite">{label}</T>
      <IconButton icon={Forward} label={t('Next')} onPress={() => { if (!nextDisabled) onNext(); }} style={nextDisabled ? { opacity: 0.3 } : undefined} />
    </Row>
  );
}

export function DateField({ label, value, onChange }: { label: string; value: ISODate; onChange: (d: ISODate) => void }) {
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(() => parts(value));
  return (
    <Labeled label={label}>
      <Pressable role="button" aria-expanded={open} aria-label={`${label}: ${fmtDate(value)}`} onPress={() => { setV(parts(value)); setOpen(!open); }} style={[st.input, st.select]}>
        <T>{value === today() ? t('Today') : fmtDate(value)}</T><Down size={18} color={C.soft} />
      </Pressable>
      {open ? (
        <View style={st.panel}>
          <Stepper label={monthTitle(v.y, v.m)} onBack={() => setV({ ...v, ...shiftMonth(v.y, v.m, -1) })} onNext={() => setV({ ...v, ...shiftMonth(v.y, v.m, 1) })} />
          <MonthGrid y={v.y} m={v.m} selected={value} onSelect={d => { onChange(d); setOpen(false); }} />
        </View>
      ) : null}
    </Labeled>
  );
}

type Precision = 'none' | 'year' | 'month' | 'day';
export function FlexDateField({ value, onChange }: { value?: FlexDate; onChange: (v?: FlexDate) => void }) {
  const kind: Precision = !value ? 'none' : value.d ? 'day' : value.m ? 'month' : 'year';
  const now = parts(today());
  const v = value ?? { y: now.y };
  const pick = (k: Precision) => {
    const m = v.m ?? now.m;
    if (k === 'none') onChange(undefined);
    else if (k === 'year') onChange({ y: v.y });
    else if (k === 'month') onChange({ y: v.y, m });
    else onChange({ y: v.y, m, d: Math.min(v.d ?? now.d, daysInMonth(v.y, m)) });
  };
  return (
    <Labeled label={t('Want it done by')} hint={value ? fmtFlex(value) : undefined}>
      <Segmented<Precision> label={t('How exact')} value={kind} onChange={pick} options={[{ id: 'none', label: t('Any time') }, { id: 'year', label: t('Year') }, { id: 'month', label: t('Month') }, { id: 'day', label: t('Exact day') }]} />
      {kind === 'none' ? null : (
        <View style={st.panel}>
          {kind === 'day'
            ? <Stepper label={monthTitle(v.y, v.m!)} onBack={() => { const n = shiftMonth(v.y, v.m!, -1); onChange({ ...n, d: Math.min(v.d!, daysInMonth(n.y, n.m)) }); }} onNext={() => { const n = shiftMonth(v.y, v.m!, 1); onChange({ ...n, d: Math.min(v.d!, daysInMonth(n.y, n.m)) }); }} />
            : <Stepper label={String(v.y)} onBack={() => onChange({ ...v, y: v.y - 1 })} onNext={() => onChange({ ...v, y: v.y + 1 })} />}
          {kind === 'month' ? <Wrap>{monthsShort().map((n, i) => <Chip key={n} label={n} on={v.m === i + 1} onPress={() => onChange({ y: v.y, m: i + 1 })} />)}</Wrap> : null}
          {kind === 'day' ? <MonthGrid y={v.y} m={v.m!} selected={`${v.y}-${String(v.m).padStart(2, '0')}-${String(v.d).padStart(2, '0')}`} onSelect={d => onChange(parts(d))} /> : null}
        </View>
      )}
    </Labeled>
  );
}

async function pickPhoto(camera: boolean): Promise<string | undefined> {
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
  if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
    tell(t('Camera is off'), t('Allow the camera for this app in the iPhone Settings, or choose a photo from your library.'));
    return;
  }
  const r = camera ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  const a = r.canceled ? undefined : r.assets[0];
  return a && savePhoto(a.uri, a.width, a.height);
}
export function PhotoField({ label, value, onChange, height = 150 }: { label: string; value?: string; onChange: (id?: string) => void; height?: number }) {
  const go = (camera: boolean) => pickPhoto(camera).then(id => { if (id) onChange(id); }, () => tell(t('That photo couldn’t be added'), t('Try a different photo.')));
  const press = () => {
    const remove = value ? [{ label: t('Remove photo'), danger: true, run: () => onChange(undefined) }] : [];
    if (Platform.OS === 'web' && !value) go(false);
    else ask(label, undefined, [
      ...(Platform.OS === 'web' ? [] : [{ label: t('Take a photo'), run: () => { go(true); } }]),
      { label: t('Choose from library'), run: () => { go(false); } }, ...remove,
    ]);
  };
  return (
    <Pressable role="button" aria-label={t(value ? 'Change: {name}' : 'Add: {name}', { name: label })} onPress={press} style={[st.photo, { height }, !value && st.photoEmpty]}>
      {value ? <Photo id={value} label={label} /> : <><Camera size={24} color={C.madder} /><T kind="small" bold color={C.madder} style={{ textAlign: 'center' }}>{label}</T></>}
    </Pressable>
  );
}

export function Disclosure({ label, children, startOpen = false }: { label: string; children: ReactNode; startOpen?: boolean }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <View style={{ gap: 18 }}>
      <Pressable role="button" aria-expanded={open} onPress={() => setOpen(!open)} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 44 }}>
        {open ? <Minus size={18} color={C.madder} /> : <Plus size={18} color={C.madder} />}<T bold color={C.madder}>{label}</T>
      </Pressable>
      {open ? children : null}
    </View>
  );
}

const st = StyleSheet.create({
  input: { minHeight: 48, borderRadius: R.sm + 2, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingHorizontal: 14, paddingVertical: 10, fontSize: 16, color: C.ink },
  select: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pair: { flex: 1, borderRadius: R.sm + 2, borderWidth: 1, borderColor: C.line, backgroundColor: C.card, paddingRight: 14, minHeight: 48 },
  pairInput: { flex: 1, minWidth: 0, minHeight: 46, paddingHorizontal: 14, fontSize: 18, fontWeight: '600', color: C.ink },
  wd: { flex: 1, textAlign: 'center', color: C.soft, fontSize: 13, paddingVertical: 4 },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 48 },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  marked: { backgroundColor: C.tealTint, borderWidth: 1.8, borderColor: C.teal, borderStyle: 'dashed' },
  dayOn: { backgroundColor: C.madder, borderColor: C.madder, borderStyle: 'solid' },
  panel: { backgroundColor: C.card, borderRadius: R.md, padding: 12, gap: 10 },
  photo: { borderRadius: R.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 6, flex: 1, backgroundColor: C.tint, paddingHorizontal: 8 },
  photoEmpty: { backgroundColor: C.madderTint, borderWidth: 2, borderStyle: 'dashed', borderColor: '#D98BA6' },
});

/** Sewing, knitting or crochet: three tiles, so the choice is one tap. */
export function CraftPicker({ value, onChange }: { value?: Craft; onChange: (c: Craft) => void }) {
  return (
    <Row gap={10}>
      {CRAFTS.map(c => {
        const on = c.id === value, Icon = CRAFT_ICON[c.id];
        return (
          <Pressable key={c.id} role="radio" aria-checked={on} aria-label={c.label} onPress={() => onChange(c.id)}
            style={{ flex: 1, minHeight: 84, borderRadius: R.md, borderWidth: 2, borderColor: on ? C.madder : C.line, backgroundColor: on ? C.madderTint : C.card, alignItems: 'center', justifyContent: 'center', gap: 6, padding: 6 }}>
            <Icon size={28} color={on ? C.madder : C.soft} strokeWidth={1.8} /><T kind="small" bold={on} style={{ textAlign: 'center' }}>{c.label}</T>
          </Pressable>
        );
      })}
    </Row>
  );
}
