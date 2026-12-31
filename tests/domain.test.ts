import { afterEach, describe, expect, it } from 'vitest';
import { count, setLang } from '../src/i18n';
import { RU } from '../src/i18n/ru';
import * as M from '../src/domain/mutations';
import { monthGrid, fmtDate, fmtDayLong, fmtFlex, shiftMonth, flexEnd } from '../src/domain/dates';
import { fmtLength, fmtMoney, fmtTime, parseNum, safeUrl } from '../src/domain/format';
import { matches, noFilter, stockOf } from '../src/domain/inventory';
import { actualMin, projectCost, trackedMin } from '../src/domain/projects';
import { changeLanguage, sampleData } from '../src/domain/sample';
import { computeStats, statusAt } from '../src/domain/stats';
import { emptyData, type Data, type Fabric, type Project } from '../src/domain/types';

const P = (id: string, x: Partial<Project> = {}): Project => ({ id, name: id, craft: 'sewing', status: 'planned', statusLog: [{ status: 'planned', date: '2026-01-10' }], createdAt: '2026-01-10', timeAdjustMin: 0, supplies: [], expenses: [], ...x });
const F = (id: string, x: Partial<Fabric> = {}): Fabric => ({ id, kind: 'fabric', name: id, status: 'in_stock', swatch: { color: '#000', pattern: 'plain' }, composition: [], purchasedCm: 300, purchasedAt: '2026-01-05', createdAt: '2026-01-05', adjustments: [], pricePerMeter: 10, ...x });
const base = (): Data => ({ ...emptyData(), projects: [P('a'), P('b')], fabrics: [F('f')] });
const stock = (d: Data, id = 'f') => stockOf(d.fabrics.find(f => f.id === id)!, d.allocations);

describe('inventory', () => {
  it('shares one fabric between projects but never past what is available', () => {
    let d = M.saveAllocation(base(), { id: '1', projectId: 'a', fabricId: 'f', cm: 180 });
    d = M.saveAllocation(d, { id: '2', projectId: 'b', fabricId: 'f', cm: 120 });
    expect(stock(d)).toMatchObject({ onHand: 300, reserved: 300, free: 0 });
    expect(() => M.saveAllocation(d, { id: '3', projectId: 'a', fabricId: 'f', cm: 1 })).toThrow(M.RuleError);
    expect(() => M.saveAllocation(d, { id: '2', projectId: 'b', fabricId: 'f', cm: 121 })).toThrow();
    d = M.saveAllocation(d, { id: '2', projectId: 'b', fabricId: 'f', cm: 100 });
    expect(stock(d).free).toBe(20);
  });
  it('returns unused fabric when a project is completed', () => {
    let d = M.saveAllocation(base(), { id: '1', projectId: 'a', fabricId: 'f', cm: 200 });
    d = M.completeProject(d, 'a', '2026-02-01', { '1': 150 });
    expect(stock(d)).toEqual({ onHand: 150, reserved: 0, free: 150, consumed: 150 });
    expect(d.projects[0]).toMatchObject({ status: 'completed', completedAt: '2026-02-01' });
    expect(projectCost(d.projects[0], d).total).toBe(15);
  });
  it('lets a project use more than reserved, up to the free amount', () => {
    let d = M.saveAllocation(base(), { id: '1', projectId: 'a', fabricId: 'f', cm: 200 });
    d = M.saveAllocation(d, { id: '2', projectId: 'b', fabricId: 'f', cm: 50 });
    expect(() => M.completeProject(d, 'a', '2026-02-01', { '1': 251 })).toThrow();
    expect(stock(M.completeProject(d, 'a', '2026-02-01', { '1': 250 })).free).toBe(0);
  });
  it('keeps want-to-buy out of stock, then stocks it when the project is finished', () => {
    let d = { ...base(), fabrics: [F('f', { status: 'want', purchasedCm: 0 })] };
    d = M.saveAllocation(d, { id: '1', projectId: 'a', fabricId: 'f', cm: 200 });
    d = M.saveAllocation(d, { id: '2', projectId: 'b', fabricId: 'f', cm: 100 });
    expect(stock(d)).toMatchObject({ onHand: 0, reserved: 300, free: 0 });
    expect(projectCost(d.projects[0], d)).toMatchObject({ total: 0, toBuy: 20 });
    d = M.completeProject(d, 'a', '2026-02-01', { '1': 220 });
    expect(stock(d)).toMatchObject({ onHand: 100, reserved: 100, free: 0, consumed: 220 });
  });
  it('blocks edits that would leave less than is reserved', () => {
    const d = M.saveAllocation(base(), { id: '1', projectId: 'a', fabricId: 'f', cm: 200 });
    expect(() => M.saveFabric(d, F('f', { purchasedCm: 199 }))).toThrow();
    expect(() => M.setOnHand(d, 'f', 150, 'used', '2026-03-01')).toThrow();
    expect(stock(M.setOnHand(d, 'f', 250, 'used', '2026-03-01'))).toMatchObject({ onHand: 250, consumed: 50 });
    expect(stock(M.setOnHand(d, 'f', 250, 'correction', '2026-03-01')).consumed).toBe(0);
  });
  it('deleting a project frees reservations but keeps cut fabric cut', () => {
    let d = M.saveAllocation(base(), { id: '1', projectId: 'a', fabricId: 'f', cm: 100 });
    d = M.completeProject(d, 'a', '2026-02-01', { '1': 90 });
    d = M.saveAllocation(d, { id: '2', projectId: 'b', fabricId: 'f', cm: 50 });
    d = M.saveEntry(d, { id: 'e', date: '2026-02-01', activities: [{ type: 'serger', projectIds: ['a', 'b'], minutes: 60 }] });
    d = M.deleteProject(M.deleteProject(d, 'a'), 'b');
    expect(stock(d)).toEqual({ onHand: 210, reserved: 0, free: 210, consumed: 90 });
    expect(d.entries[0].activities[0].projectIds).toEqual([]);
    expect(d.allocations).toEqual([]);
  });
  it('filters by minimum percentage, free length, status and reservation', () => {
    const f = F('f', { composition: [{ material: 'Cotton', pct: 70 }, { material: 'Linen', pct: 30 }] });
    const q = (x: object) => matches(f, [{ id: '1', projectId: 'a', fabricId: 'f', cm: 180 }], { ...noFilter, ...x });
    expect(q({ fibres: [{ material: 'cotton', min: 70 }] })).toBe(true);
    expect(q({ fibres: [{ material: 'cotton', min: 71 }] })).toBe(false);
    expect(q({ fibres: [{ material: 'cotton', min: 50 }, { material: 'linen', min: 30 }] })).toBe(true);
    expect(q({ fibres: [{ material: 'wool', min: 0 }] })).toBe(false);
    expect(q({ minFreeCm: 120 })).toBe(true);
    expect(q({ minFreeCm: 121 })).toBe(false);
    expect(q({ reservation: 'free' })).toBe(false);
    expect(q({ status: 'want' })).toBe(false);
  });
});

describe('time', () => {
  it('splits shared time and adds the manual correction', () => {
    let d = M.saveEntry(base(), { id: 'e', date: '2026-02-01', activities: [{ type: 'serger', projectIds: ['a', 'b'], minutes: 90 }, { type: 'sew_machine', projectIds: ['a'], minutes: 30 }, { type: 'prewash', projectIds: ['a'] }] });
    expect(trackedMin('a', d.entries)).toBe(75);
    expect(trackedMin('b', d.entries)).toBe(45);
    d = M.saveProject(d, { ...d.projects[0], timeAdjustMin: 60 });
    expect(actualMin(d.projects[0], d.entries)).toBe(135);
  });
});

describe('statistics', () => {
  it('counts each amount of money once and both breakdowns add up', () => {
    for (const p of [{ kind: 'all' }, { kind: 'year', y: 2026 }, { kind: 'month', y: 2026, m: 11 }] as const) {
      const s = computeStats(sampleData('EUR', '2026-12-30'), p, '2026-12-30').money;
      const add = (x: { value: number }[]) => x.reduce((a, b) => a + b.value, 0);
      expect(s.total).toBeGreaterThan(0);
      expect(add(s.byProject)).toBeCloseTo(s.total);
      expect(add(s.byCategory)).toBeCloseTo(s.total);
    }
  });
  it('agrees with a hand-worked total for the sample data', () => {
    const s = computeStats(sampleData('EUR', '2026-12-30'), { kind: 'all' }, '2026-12-30', 'sewing');
    // fabric 3.5×18.5 + 3×12 + 2.2×39 + 1.8×14 = 211.75; expenses 3.9 + 14 + 7.5 = 25.4; buttons 24×0.3 = 7.2
    expect(s.money.total).toBeCloseTo(244.35);
    expect(s.fabric).toMatchObject({ purchased: 1050, consumed: 220, onHand: 830 });
    expect(s.projects).toMatchObject({ created: 5, completed: 2, inProgress: 1, onHold: 1, completionRate: 0.4 });
    expect(s.activity).toMatchObject({ days: 14, minutes: 1190, timedDays: 12 });
  });
  it('reports the status a project had in that period', () => {
    let d = M.setStatus(base(), 'a', 'in_progress', '2026-02-05');
    d = M.setStatus(d, 'a', 'completed', '2026-03-05');
    expect(statusAt(d.projects[0], '2026-02-28')).toBe('in_progress');
    expect(computeStats(d, { kind: 'month', y: 2026, m: 2 }, '2026-06-01').projects).toMatchObject({ inProgress: 1, completed: 0 });
    expect(computeStats(d, { kind: 'month', y: 2026, m: 3 }, '2026-06-01').projects).toMatchObject({ inProgress: 0, completed: 1 });
    d = M.setStatus(d, 'a', 'in_progress', '2026-04-01');
    expect(computeStats(d, { kind: 'all' }, '2026-06-01').projects.completed).toBe(0);
  });
  it('splits purchased metres by fibre', () => {
    const d = { ...base(), fabrics: [F('f', { purchasedCm: 200, composition: [{ material: 'cotton', pct: 70 }] })] };
    expect(computeStats(d, { kind: 'all' }).fabric.byFibre).toEqual([{ label: 'Cotton', value: 140 }, { label: 'Not specified', value: 60 }]);
  });
});

describe('formatting and dates', () => {
  it('formats lengths, times and numbers', () => {
    expect([0, 5, 100, 120, 350].map(fmtLength)).toEqual(['0 m', '5 cm', '1 m', '1 m 20 cm', '3 m 50 cm']);
    expect([0, 45, 60, 95].map(fmtTime)).toEqual(['0 min', '45 min', '1 h', '1 h 35 min']);
    expect(['12,5', '12.5', ' 3 ', '', 'abc', '1.2.3', '5.'].map(parseNum)).toEqual([12.5, 12.5, 3, undefined, undefined, undefined, 5]);
  });
  it('handles the three precisions of a target date', () => {
    expect([{ y: 2027 }, { y: 2027, m: 4 }, { y: 2027, m: 4, d: 9 }].map(fmtFlex)).toEqual(['2027', 'April 2027', '9 April 2027']);
    expect(flexEnd({ y: 2028, m: 2 })).toBe('2028-02-29');
  });
  it('lays out months Monday first', () => {
    const g = monthGrid(2026, 2);
    expect(g[0]).toEqual([null, null, null, null, null, null, '2026-02-01']);
    expect(g.flat().filter(Boolean)).toHaveLength(28);
    expect(shiftMonth(2026, 1, -1)).toEqual({ y: 2025, m: 12 });
  });
  it('only opens web links', () => {
    expect(safeUrl('example.com/p')).toBe('https://example.com/p');
    expect(safeUrl('javascript:alert(1)')).toBeUndefined();
    expect(safeUrl('no link')).toBeUndefined();
  });
});

describe('Russian', () => {
  afterEach(() => setLang('en'));
  it('uses the right plural, month form, units and money format', () => {
    setLang('ru');
    expect([1, 2, 5, 11, 12, 21, 22, 111].map(n => count(n, 'project'))).toEqual(['1 проект', '2 проекта', '5 проектов', '11 проектов', '12 проектов', '21 проект', '22 проекта', '111 проектов']);
    expect(fmtDate('2026-05-09')).toBe('9 мая 2026');
    expect(fmtDayLong('2026-11-20')).toBe('Пятница, 20 ноября');
    expect(fmtFlex({ y: 2027, m: 4 })).toBe('апрель 2027');
    expect([fmtLength(250), fmtTime(95)]).toEqual(['2 м 50 см', '1 ч 35 мин']);
    expect(fmtMoney(1234.5, 'EUR').replace(/\s/g, ' ')).toBe('1 234,50 €');
  });
  it('treats fibres as the same thing in both languages', () => {
    const f = F('f', { composition: [{ material: 'Cotton', pct: 70 }] });
    expect(matches(f, [], { ...noFilter, fibres: [{ material: 'хлопок', min: 70 }] })).toBe(true);
    setLang('ru');
    expect(computeStats({ ...base(), fabrics: [F('a', { composition: [{ material: 'Linen', pct: 100 }] }), F('b', { composition: [{ material: 'лен', pct: 100 }] })] }, { kind: 'all' }).fabric.byFibre).toEqual([{ label: 'Лён', value: 600 }]);
  });
  it('translates untouched samples both ways and leaves the user’s own words alone', () => {
    const en = sampleData('EUR', '2026-12-30');
    en.projects[1].name = 'My own name';
    const ru = changeLanguage({ ...en, projects: [...en.projects, P('mine', { name: 'PDF pattern' })] }, 'ru', 'en');
    expect(ru.projects[0]).toMatchObject({ name: 'Летнее платье с запахом', expenses: [{ name: 'Нитки в тон' }, { name: 'Выкройка в PDF' }] });
    expect([ru.projects[1].name, ru.projects.at(-1)!.name]).toEqual(['My own name', 'PDF pattern']);
    expect(changeLanguage(ru, 'auto', 'en').projects.slice(0, -1)).toEqual(en.projects);
  });
  it('keeps every {placeholder} in the translations', () => {
    const holes = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort();
    for (const [en, ru] of Object.entries(RU)) expect(holes(ru), en).toEqual(holes(en));
  });
});
