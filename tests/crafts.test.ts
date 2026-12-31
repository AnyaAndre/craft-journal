import { afterEach, describe, expect, it } from 'vitest';
import v1 from './fixtures/v1.json';
import { setLang } from '../src/i18n';
import * as M from '../src/domain/mutations';
import { filterCount, matches, noFilter, stockOf, type FabricFilter } from '../src/domain/inventory';
import { migrate, NewerDataError } from '../src/domain/migrate';
import { actualMin, projectCost } from '../src/domain/projects';
import { fmtQty as fmt, SKEIN, snap } from '../src/domain/quantity';
import { sampleData } from '../src/domain/sample';
import { computeStats, type Period } from '../src/domain/stats';
import { ACTIVITIES, CRAFTS, emptyData, KINDS, type Craft, type Data, type Fabric, type Project } from '../src/domain/types';

const fmtQty = (f: Fabric, q: number) => fmt(f, q).replace(/\u00a0/g, ' ');
const P = (id: string, craft: Craft, x: Partial<Project> = {}): Project => ({ id, name: id, craft, status: 'planned', statusLog: [{ status: 'planned', date: '2026-01-10' }], createdAt: '2026-01-10', timeAdjustMin: 0, supplies: [], expenses: [], ...x });
const Y = (id: string, x: Partial<Fabric> = {}): Fabric => ({ id, kind: 'yarn', name: id, status: 'in_stock', swatch: { color: '#000', pattern: 'knit' }, composition: [], purchasedCm: 5 * SKEIN, purchasedAt: '2026-01-05', createdAt: '2026-01-05', adjustments: [], pricePerMeter: 8, skeinG: 50, skeinM: 120, ...x });
const base = (): Data => ({ ...emptyData(), projects: [P('sweater', 'knitting'), P('bag', 'crochet'), P('dress', 'sewing')], fabrics: [Y('y')] });
const stock = (d: Data, id = 'y') => stockOf(d.fabrics.find(f => f.id === id)!, d.allocations);
const all = { kind: 'all' } as const;

describe('data saved by the sewing-only version', () => {
  const d = migrate(structuredClone(v1.data));
  it('keeps every record exactly, only adding the craft and the category', () => {
    expect(d.version).toBe(2);
    expect(d.projects.map(({ craft, ...p }) => { expect(craft).toBe('sewing'); return p; })).toEqual(v1.data.projects);
    expect(d.fabrics.map(({ kind, ...f }) => { expect(kind).toBe('fabric'); return f; })).toEqual(v1.data.fabrics);
    expect({ a: d.allocations, e: d.entries, s: d.settings }).toEqual({ a: v1.data.allocations, e: v1.data.entries, s: v1.data.settings });
  });
  it('can be read again without changing, and is not guessed at if it comes from a newer app', () => {
    expect(migrate(structuredClone(d))).toEqual(d);
    expect(() => migrate({ ...d, version: 3 })).toThrow(NewerDataError);
  });
  it('has the same stock, project hours and project costs', () => {
    for (const f of d.fabrics) expect(stockOf(f, d.allocations)).toEqual((v1.stock as Record<string, object>)[f.id]);
    for (const p of d.projects) {
      const old = (v1.projects as Record<string, { min: number; cost: number }>)[p.id];
      expect(actualMin(p, d.entries)).toBe(old.min);
      expect(projectCost(p, d).total).toBeCloseTo(old.cost, 6);
    }
  });
  // Every figure the old version reported, for every period, both under "All" and under "Sewing".
  const near = (now: any, old: any, path = ''): void => {
    if (typeof old === 'number') expect(now, path).toBeCloseTo(old, 6);
    else if (Array.isArray(old)) { expect(now, path).toHaveLength(old.length); old.forEach((o, i) => near(now[i], o, `${path}[${i}]`)); }
    else if (old && typeof old === 'object') for (const k of Object.keys(old)) near(now[k], old[k], `${path}.${k}`);
    else expect(now, path).toBe(old);
  };
  for (const { period, result } of v1.stats) for (const craft of ['all', 'sewing'] as const)
    it(`has the same statistics: ${JSON.stringify(period)} ${craft}`, () => near(computeStats(d, period as Period, v1.now, craft), result));
});

describe('yarn', () => {
  it('shows grams and meters from its own label, and skeins when the label is unknown', () => {
    expect(fmtQty(Y('a'), 3 * SKEIN)).toBe('150 g, 360 m');
    expect(fmtQty(Y('b', { skeinG: 100, skeinM: 420 }), 1.5 * SKEIN)).toBe('150 g, 630 m');
    expect(fmtQty(Y('c', { skeinM: undefined }), 3 * SKEIN)).toBe('150 g');
    expect(fmtQty(Y('d', { skeinG: undefined }), 3 * SKEIN)).toBe('360 m');
    expect(fmtQty(Y('e', { skeinG: undefined, skeinM: undefined }), 1.5 * SKEIN)).toBe('1.5 skeins');
    setLang('ru');
    expect(fmtQty(Y('e', { skeinG: undefined, skeinM: undefined }), 1.5 * SKEIN)).toBe('1,5 мотка');
    expect(fmtQty(Y('e', { skeinG: undefined, skeinM: undefined }), 5 * SKEIN)).toBe('5 мотков');
    setLang('en');
  });
  it('is shared between projects with the same rules as fabric', () => {
    let d = M.saveAllocation(base(), { id: '1', projectId: 'sweater', fabricId: 'y', cm: 3 * SKEIN });
    d = M.saveAllocation(d, { id: '2', projectId: 'bag', fabricId: 'y', cm: 2 * SKEIN });
    expect(stock(d)).toMatchObject({ onHand: 5 * SKEIN, reserved: 5 * SKEIN, free: 0 });
    expect(() => M.saveAllocation(d, { id: '3', projectId: 'bag', fabricId: 'y', cm: 1 })).toThrow(M.RuleError);
    d = M.completeProject(d, 'sweater', '2026-02-01', { '1': 2.5 * SKEIN });
    expect(fmtQty(d.fabrics[0], stock(d).free)).toBe('25 g, 60 m');
    expect(projectCost(d.projects[0], d)).toMatchObject({ total: 20, byKind: [{ kind: 'yarn', amount: 20 }] });
    d = M.deleteProject(d, 'sweater');
    expect(stock(d)).toMatchObject({ onHand: 2.5 * SKEIN, consumed: 2.5 * SKEIN });
  });
  it('accepts the rounded "all of it" that the screen shows, but no more', () => {
    const y = Y('y', { skeinG: 100, skeinM: 420 }), max = 666_667; // 66.7 g, shown as 67 g
    expect(snap(y, 670_000, max)).toBe(max);
    expect(snap(y, 680_000, max)).toBe(680_000);
    expect(snap({ kind: 'fabric' }, 101, 100)).toBe(101);
  });
});

describe('inventory filters', () => {
  const y = Y('Silky green', { composition: [{ material: 'Merino wool', pct: 70 }, { material: 'Silk', pct: 30 }], yarnWeight: 'dk', brand: 'Northfold', colorName: 'Forest', colorCode: '412' });
  const fabric: Fabric = { ...Y('f'), kind: 'fabric', purchasedCm: 300, skeinG: undefined, skeinM: undefined };
  const q = (x: Partial<FabricFilter>, f = y) => matches(f, [], { ...noFilter, ...x });
  it('finds yarn by fiber, weight, brand, color, grams and meters', () => {
    expect([q({ fibres: [{ material: 'Wool', min: 70 }] }), q({ fibres: [{ material: 'Wool', min: 71 }] }), q({ fibres: [{ material: 'меринос', min: 70 }] })]).toEqual([true, false, true]);
    expect([q({ yarnWeights: ['dk', 'aran'] }), q({ yarnWeights: ['lace'] })]).toEqual([true, false]);
    expect([q({ brands: ['northfold'] }), q({ brands: ['Other'] })]).toEqual([true, false]);
    expect([q({ color: 'forest' }), q({ color: '412' }), q({ color: 'GREEN' }), q({ color: 'red' })]).toEqual([true, true, true, false]);
    expect([q({ minG: 250 }), q({ minG: 251 }), q({ minM: 600 }), q({ minM: 601 })]).toEqual([true, false, true, false]);
    expect(q({ minM: 1 }, Y('x', { skeinM: undefined }))).toBe(false);
  });
  it('never mixes yarn into fabric length or the other way round', () => {
    expect([q({ minFreeCm: 100 }), q({ minFreeCm: 100 }, fabric), q({ minG: 1 }, fabric), q({ kind: 'yarn' }, fabric), q({ kind: 'fabric' }, fabric)]).toEqual([false, true, false, false, true]);
    expect(filterCount({ ...noFilter, kind: 'yarn', minG: 5, brands: ['a'] })).toBe(3);
  });
});

describe('statistics by craft', () => {
  const log = (type: any, projectIds: string[], minutes?: number) => ({ type, projectIds, minutes });
  it('splits time by the crafts of the linked projects, then by the activity itself', () => {
    let d = base();
    d = M.saveEntry(d, { id: '1', date: '2026-02-01', activities: [log('knit', ['sweater'], 60), log('wind_yarn', ['sweater', 'bag'], 30)] });
    d = M.saveEntry(d, { id: '2', date: '2026-02-02', activities: [log('crochet', [], 40), log('block', [], 10)] });
    d = M.saveEntry(d, { id: '3', date: '2026-02-03', activities: [log('serger', ['dress'], 25)] });
    const s = (c: Craft | 'all') => computeStats(d, all, '2026-03-01', c).activity;
    expect(s('all')).toMatchObject({ days: 3, minutes: 165, noCraftMinutes: 10 });
    expect([s('knitting').minutes, s('crochet').minutes, s('sewing').minutes]).toEqual([75, 55, 25]);
    expect([s('knitting').days, s('crochet').days, s('sewing').days]).toEqual([1, 2, 1]);
    expect([actualMin(d.projects[0], d.entries), actualMin(d.projects[1], d.entries)]).toEqual([75, 15]);
  });
  it('counts yarn in grams and meters, bought, used and left', () => {
    let d = { ...base(), fabrics: [Y('y'), Y('z', { skeinG: 100, skeinM: 300, purchasedCm: 2 * SKEIN }), Y('w', { status: 'want' })] };
    d = M.saveAllocation(d, { id: '1', projectId: 'sweater', fabricId: 'y', cm: 2 * SKEIN, usedCm: 2 * SKEIN, usedAt: '2026-02-01' });
    d = M.saveAllocation(d, { id: '2', projectId: 'bag', fabricId: 'z', cm: SKEIN, usedCm: SKEIN, usedAt: '2026-02-01' });
    const y = computeStats(d, all, '2026-03-01').yarn;
    expect(y).toMatchObject({ purchased: { g: 450, m: 1200, skeins: 7 }, consumed: { g: 200, m: 540 }, onHand: { g: 250, m: 660 }, incomplete: false });
    expect(computeStats(d, all, '2026-03-01', 'knitting').yarn.consumed).toMatchObject({ g: 100, m: 240 });
    expect(computeStats(d, all, '2026-03-01').fabric).toMatchObject({ purchased: 0, consumed: 0, onHand: 0 });
  });
  it('adds up: crafts plus unassigned yarn and tools equal the total, in every period', () => {
    const d = sampleData('EUR', '2026-12-30');
    const add = (x: { value: number }[]) => x.reduce((a, b) => a + b.value, 0);
    for (const p of [all, { kind: 'year', y: 2026 }, { kind: 'month', y: 2026, m: 11 }] as Period[]) {
      const s = computeStats(d, p, '2026-12-30'), parts = CRAFTS.map(c => computeStats(d, p, '2026-12-30', c.id));
      expect(parts.reduce((n, x) => n + x.money.total, s.money.noCraft)).toBeCloseTo(s.money.total);
      expect(parts.reduce((n, x) => n + x.activity.minutes, s.activity.noCraftMinutes)).toBeCloseTo(s.activity.minutes);
      expect(parts.reduce((n, x) => n + x.projects.created, 0)).toBe(s.projects.created);
      for (const x of [s, ...parts]) { expect(add(x.money.byProject)).toBeCloseTo(x.money.total); expect(add(x.money.byCategory)).toBeCloseTo(x.money.total); }
    }
  });
});

describe('Russian', () => {
  afterEach(() => setLang('en'));
  it('has every new label', () => {
    setLang('ru');
    for (const x of [...ACTIVITIES, ...KINDS, ...CRAFTS]) expect(x.label).toMatch(/[а-яё]/i);
  });
});
