import { getLang, resolveLang, setLang, type Lang, type LangChoice } from '../i18n';
import { SAMPLE_RU, type SampleKey } from '../i18n/sample';
import { addDays, parts, today } from './dates';
import { SKEIN } from './quantity';
import type { ActivityLog, Data, Fabric, Project, Status } from './types';

const s = (k: SampleKey): string => (getLang() === 'ru' ? SAMPLE_RU[k] : k);

/** A believable half year of sewing, dated relative to today, so new users can look around. */
export function sampleData(currency: string, now = today()): Data {
  const ago = (n: number) => addDays(now, -n);
  const y = parts(now).y;
  const fab = (id: string, name: string, color: string, pattern: Fabric['swatch']['pattern'], cm: number, price: number, comp: [string, number][], bought: number, extra: Partial<Fabric> = {}): Fabric => ({
    id, kind: 'fabric', name, status: 'in_stock', swatch: { color, pattern }, composition: comp.map(([material, pct]) => ({ material, pct })),
    pricePerMeter: price, purchasedCm: cm, purchasedAt: ago(bought), createdAt: ago(bought), adjustments: [], ...extra,
  });
  const pro = (id: string, name: string, log: [Status, number][], extra: Partial<Project> = {}): Project => {
    const last = log[log.length - 1];
    return {
      id, name, craft: 'sewing', status: last[0], statusLog: log.map(([status, d]) => ({ status, date: ago(d) })), createdAt: ago(log[0][1]),
      completedAt: last[0] === 'completed' ? ago(last[1]) : undefined, timeAdjustMin: 0, supplies: [], expenses: [], ...extra,
    };
  };
  const yarn = (id: string, name: string, color: string, pattern: Fabric['swatch']['pattern'], skeins: number, g: number, m: number, price: number, comp: [string, number][], bought: number, extra: Partial<Fabric> = {}): Fabric =>
    ({ ...fab(id, name, color, pattern, skeins * SKEIN, price, comp, bought), kind: 'yarn', skeinG: g, skeinM: m, ...extra });
  const day = (i: number, n: number, activities: ActivityLog[], note?: string) => ({ id: `s-e${i}`, date: ago(n), activities, note });

  return {
    version: 2,
    settings: { currency },
    fabrics: [
      fab('s-f1', s('Washed linen, raspberry'), '#C2416B', 'plain', 350, 18.5, [['Linen', 100]], 40, { store: s('The Cloth Room'), notes: s('Shrinks about 5% on the first wash.') }),
      fab('s-f2', s('Blue gingham'), '#4C78B8', 'gingham', 300, 12, [['Cotton', 100]], 96, { store: s('The Cloth Room') }),
      fab('s-f3', s('Wool herringbone'), '#6B5A74', 'herringbone', 220, 39, [['Wool', 80], ['Polyamide', 20]], 60),
      fab('s-f4', s('Mustard dots'), '#DC9A1E', 'dots', 180, 14, [['Cotton', 70], ['Linen', 30]], 130),
      fab('s-f5', s('Striped viscose'), '#2F7F79', 'stripe', 250, 16, [['Viscose', 95], ['Elastane', 5]], 0, { status: 'want', notes: s('Seen online, order a sample first.') }),
      yarn('s-y1', s('Merino DK, sage'), '#7F9A78', 'knit', 8, 50, 120, 7.9, [['Merino wool', 100]], 45, { brand: 'Northfold', colorName: s('Sage'), colorCode: '412', yarnWeight: 'dk', store: s('Skein & Co') }),
      yarn('s-y2', s('Cotton aran, terracotta'), '#C96F4A', 'knit', 3, 100, 170, 6.2, [['Cotton', 100]], 75, { brand: 'Plain Cotton', colorName: s('Terracotta'), colorCode: '08', yarnWeight: 'aran' }),
      yarn('s-y3', s('Silk mohair, rose'), '#D98BA6', 'marled', 2, 25, 210, 11.5, [['Mohair', 70], ['Silk', 30]], 45, { brand: 'Northfold', colorName: s('Rose'), yarnWeight: 'lace' }),
      { ...fab('s-t1', s('Circular needles 4 mm'), '#B9A28A', 'plain', 1, 9.5, [], 45), kind: 'tools' },
      { ...fab('s-t2', s('Shirt buttons, white'), '#8A5A9E', 'plain', 24, 0.3, [], 96), kind: 'sewing' },
    ],
    projects: [
      pro('s-p1', s('Wrap summer dress'), [['planned', 38], ['in_progress', 20]], {
        due: { y: y + 1, m: 4 }, estimateMin: 900, notes: s('Lengthen the bodice by 2 cm next time.'),
        supplies: [{ id: 's-s1', name: s('Matching thread'), qty: s('1 spool'), done: true }, { id: 's-s2', name: s('Light interfacing'), qty: s('50 cm'), done: false }],
        expenses: [{ id: 's-x1', name: s('Matching thread'), amount: 3.9, category: 'thread', date: ago(36), supplyId: 's-s1' }, { id: 's-x2', name: s('PDF pattern'), amount: 14, category: 'patterns', date: ago(38) }],
      }),
      pro('s-p2', s('Gingham picnic blouse'), [['planned', 95], ['in_progress', 90], ['completed', 62]], {
        estimateMin: 480, notes: s('First time doing a proper button placket. Go slowly around the collar.'),
        expenses: [{ id: 's-x3', name: s('Shell buttons'), amount: 7.5, category: 'accessories', date: ago(80) }],
      }),
      pro('s-p3', s('Winter waistcoat'), [['planned', 58], ['on_hold', 30]], { due: { y: y + 1 }, estimateMin: 1200 }),
      pro('s-p4', s('Drawstring project bag'), [['in_progress', 128], ['completed', 121]], { estimateMin: 120 }),
      pro('s-p6', s('Cabled cardigan'), [['planned', 44], ['in_progress', 35]], {
        craft: 'knitting', due: { y: y + 1, m: 2 }, estimateMin: 2400, needleSize: '3.5, 4', needleTypes: ['circular', 'double_pointed'], yarnWeight: 'dk',
        gaugeStitches: 22, gaugeRows: 30, techniques: s('Six-stitch cables, twisted rib'), craftNotes: s('Go down a needle size for the ribbing.'),
        expenses: [{ id: 's-x4', name: s('Wooden buttons'), amount: 8.4, category: 'accessories', date: ago(30) }],
      }),
      pro('s-p7', s('Market bag'), [['in_progress', 72], ['completed', 55]], { craft: 'crochet', estimateMin: 360, hookSize: '5', yarnWeight: 'aran', gaugeStitches: 14, techniques: s('Mesh stitch') }),
      pro('s-p5', s('Pleated trousers'), [['planned', 6]]),
    ],
    allocations: [
      { id: 's-a1', projectId: 's-p1', fabricId: 's-f1', cm: 260 },
      { id: 's-a2', projectId: 's-p2', fabricId: 's-f2', cm: 180, usedCm: 165, usedAt: ago(62) },
      { id: 's-a3', projectId: 's-p3', fabricId: 's-f3', cm: 120 },
      { id: 's-a4', projectId: 's-p4', fabricId: 's-f4', cm: 60, usedCm: 55, usedAt: ago(121) },
      { id: 's-a5', projectId: 's-p5', fabricId: 's-f5', cm: 220 },
      { id: 's-a6', projectId: 's-p6', fabricId: 's-y1', cm: 7 * SKEIN },
      { id: 's-a7', projectId: 's-p7', fabricId: 's-y2', cm: 2.5 * SKEIN, usedCm: 2.2 * SKEIN, usedAt: ago(55) },
    ],
    entries: [
      day(1, 128, [{ type: 'cut_fabric', projectIds: ['s-p4'], minutes: 30 }]),
      day(2, 121, [{ type: 'sew_machine', projectIds: ['s-p4'], minutes: 95 }]),
      day(3, 96, [{ type: 'store_visit', projectIds: ['s-p2'] }]),
      day(4, 90, [{ type: 'prewash', projectIds: ['s-p2'] }, { type: 'cut_pattern', projectIds: ['s-p2'], minutes: 50 }]),
      day(5, 84, [{ type: 'cut_fabric', projectIds: ['s-p2'], minutes: 70 }]),
      day(6, 76, [{ type: 'sew_machine', projectIds: ['s-p2'], minutes: 180 }]),
      day(7, 69, [{ type: 'sew_machine', projectIds: ['s-p2'], minutes: 150 }, { type: 'serger', projectIds: ['s-p2'], minutes: 40 }]),
      day(8, 62, [{ type: 'sew_machine', projectIds: ['s-p2'], minutes: 90 }], s('Buttons on. Finished!')),
      day(9, 40, [{ type: 'store_visit', projectIds: ['s-p1', 's-p3'], minutes: 60 }]),
      day(10, 27, [{ type: 'cut_pattern', projectIds: ['s-p1'], minutes: 75 }]),
      day(11, 20, [{ type: 'prewash', projectIds: ['s-p1'] }, { type: 'cut_fabric', projectIds: ['s-p1'], minutes: 90 }]),
      day(12, 13, [{ type: 'sew_machine', projectIds: ['s-p1'], minutes: 130 }]),
      day(13, 6, [{ type: 'patterns_search', projectIds: ['s-p5'] }]),
      day(15, 72, [{ type: 'swatch', projectIds: ['s-p7'], minutes: 25 }, { type: 'crochet', projectIds: ['s-p7'], minutes: 90 }]),
      day(16, 60, [{ type: 'crochet', projectIds: ['s-p7'], minutes: 140 }]),
      day(17, 55, [{ type: 'weave_ends', projectIds: ['s-p7'], minutes: 20 }, { type: 'photograph', projectIds: ['s-p7'] }]),
      day(18, 45, [{ type: 'yarn_store', projectIds: ['s-p6'] }]),
      day(19, 35, [{ type: 'wind_yarn', projectIds: ['s-p6'] }, { type: 'swatch', projectIds: ['s-p6'], minutes: 60 }]),
      day(20, 24, [{ type: 'knit', projectIds: ['s-p6'], minutes: 120 }]),
      day(21, 10, [{ type: 'knit', projectIds: ['s-p6'], minutes: 150 }, { type: 'frog', projectIds: ['s-p6'], minutes: 15 }], s('Misread the cable chart, ripped back 8 rows.')),
      day(22, 1, [{ type: 'knit', projectIds: ['s-p6'], minutes: 95 }]),
      day(14, 2, [{ type: 'sew_machine', projectIds: ['s-p1'], minutes: 105 }, { type: 'serger', projectIds: ['s-p1'], minutes: 25 }], s('Skirt panels joined.')),
    ],
  };
}

/** Switch language. Sample records the user has not renamed follow along; everything they typed stays as typed. */
export function changeLanguage(d: Data, lang: LangChoice, device: Lang): Data {
  setLang(resolveLang(lang, device));
  const known = new Map(Object.entries(SAMPLE_RU).flatMap(([en, ru]) => [[en, en], [ru, en]]) as [string, SampleKey][]);
  const tr = <T,>(v: T): T => {
    if (Array.isArray(v)) return v.map(tr) as T;
    if (!v || typeof v !== 'object') return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) =>
      [k, typeof x === 'string' ? (['name', 'notes', 'note', 'store', 'qty', 'colorName', 'techniques', 'craftNotes'].includes(k) && known.has(x) ? s(known.get(x)!) : x) : tr(x)])) as T;
  };
  const only = <T extends { id: string }>(l: T[]) => l.map(x => (x.id.startsWith('s-') ? tr(x) : x));
  return { ...d, projects: only(d.projects), fabrics: only(d.fabrics), entries: only(d.entries), settings: { ...d.settings, lang } };
}
