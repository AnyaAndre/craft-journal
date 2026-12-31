import { CURRENCIES } from '../domain/format';
import { changeLanguage, sampleData } from '../domain/sample';
import { emptyData } from '../domain/types';
import type { ScreenProps } from '../nav';
import { deviceLang, update, useData } from '../store/store';
import { Button, Card, Chip, Segmented, T, Wrap } from '../ui/basics';
import { ask } from '../ui/dialog';
import { Labeled } from '../ui/forms';
import { Sheet } from '../ui/layout';
import { t, type LangChoice } from '../i18n';

export function Settings({ navigation }: ScreenProps<'Settings'>) {
  const d = useData();
  const empty = !d.projects.length && !d.fabrics.length && !d.entries.length;
  return (
    <Sheet title={t('Settings')}>
      <Labeled label={t('Language')}>
        <Segmented<LangChoice> label={t('Language')} value={d.settings.lang ?? 'auto'} onChange={lang => update(x => changeLanguage(x, lang, deviceLang()))}
          options={[{ id: 'auto', label: t('Same as iPhone') }, { id: 'en', label: 'English' }, { id: 'ru', label: 'Русский' }]} />
      </Labeled>
      <Labeled label={t('Currency')} hint={t('Changes the symbol only. Amounts are not converted.')}>
        <Wrap>{CURRENCIES.map(c => <Chip key={c} label={c} on={c === d.settings.currency} onPress={() => update(x => ({ ...x, settings: { ...x.settings, currency: c } }))} />)}</Wrap>
      </Labeled>
      <Card>
        <T kind="h3">{t('Your data')}</T>
        <T soft>{t('Everything is saved on this device only.')}</T>
        {empty
          ? <Button kind="quiet" label={t('Load sample data')} onPress={() => { update(x => ({ ...sampleData(x.settings.currency), settings: x.settings })); navigation.goBack(); }} />
          : <Button kind="danger" label={t('Erase everything')} onPress={() => ask(t('Erase everything?'), t('All projects, supplies and craft days are deleted. This can’t be undone.'), [{ label: t('Erase everything'), danger: true, run: () => { update(x => ({ ...emptyData(), settings: x.settings })); navigation.goBack(); } }])} />}
      </Card>
    </Sheet>
  );
}
