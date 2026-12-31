import { t, type LangChoice } from '../i18n';

/**
 * All durations are whole minutes, all dates local 'YYYY-MM-DD' strings.
 *
 * Inventory amounts (`purchasedCm`, `cm`, `usedCm`, adjustments) are whole numbers in the base unit of the item's kind:
 * fabric = centimetres, yarn = millionths of a skein, everything else = pieces. The field names date from when the app
 * only had fabric; they are kept so that saved data never has to be rewritten. See quantity.ts.
 */
export type Craft = 'sewing' | 'knitting' | 'crochet';
export type Kind = 'fabric' | 'yarn' | 'sewing' | 'tools' | 'other';
export type YarnWeight = 'lace' | 'light_fingering' | 'fingering' | 'sport' | 'dk' | 'worsted' | 'aran' | 'bulky' | 'super_bulky' | 'jumbo';
export type NeedleType = 'straight' | 'circular' | 'double_pointed' | 'interchangeable';
export type ISODate = string;
export type Status = 'planned' | 'in_progress' | 'on_hold' | 'completed';
/** Year only, year + month, or an exact day. */
export type FlexDate = { y: number; m?: number; d?: number };
export type ExpenseCategory = 'accessories' | 'thread' | 'patterns' | 'tools' | 'services' | 'other';

export type Expense = { id: string; name: string; amount: number; category: ExpenseCategory; date: ISODate; supplyId?: string };
export type Supply = { id: string; name: string; qty?: string; done: boolean };

export type Project = {
  id: string;
  name: string;
  craft: Craft;
  status: Status;
  statusLog: { status: Status; date: ISODate }[];
  createdAt: ISODate;
  completedAt?: ISODate;
  refPhoto?: string;
  resultPhoto?: string;
  patternUrl?: string;
  due?: FlexDate;
  estimateMin?: number;
  /** Manual correction added to the time that comes from Craft Days. */
  timeAdjustMin: number;
  notes?: string;
  supplies: Supply[];
  expenses: Expense[];
  // Knitting and crochet, all optional
  needleSize?: string;
  needleTypes?: NeedleType[];
  hookSize?: string;
  yarnWeight?: YarnWeight;
  /** Per 10 × 10 cm. */
  gaugeStitches?: number;
  gaugeRows?: number;
  techniques?: string;
  craftNotes?: string;
};

export type FabricStatus = 'in_stock' | 'want';
export type Fibre = { material: string; pct: number };
export type Swatch = { color: string; pattern: 'plain' | 'gingham' | 'stripe' | 'dots' | 'check' | 'herringbone' | 'knit' | 'marled' | 'striping' };
/** 'used' = cut up outside any project (counts as consumed). 'correction' = the recorded number was wrong. */
export type Adjustment = { id: string; date: ISODate; cm: number; kind: 'used' | 'correction' };

/** Anything in My Supplies. `kind` decides the unit and which optional fields are shown. */
export type Fabric = {
  id: string;
  kind: Kind;
  name: string;
  status: FabricStatus;
  photo?: string;
  swatch: Swatch;
  composition: Fibre[];
  store?: string;
  address?: string;
  /** Per meter of fabric, per skein of yarn, per piece of anything else. */
  pricePerMeter?: number;
  /** In stock: total bought. Want to buy: how much to buy. */
  purchasedCm: number;
  purchasedAt: ISODate;
  createdAt: ISODate;
  notes?: string;
  adjustments: Adjustment[];
  // Yarn only, all optional
  brand?: string;
  colorName?: string;
  colorCode?: string;
  yarnWeight?: YarnWeight;
  /** Grams and meters of one skein, from this yarn's own label. */
  skeinG?: number;
  skeinM?: number;
};

/** Links a fabric to a project. A reservation until `usedCm` is set, then a record of consumption. */
export type Allocation = { id: string; projectId: string; fabricId: string; cm: number; usedCm?: number; usedAt?: ISODate };

export type ActivityType =
  | 'patterns_search' | 'prewash' | 'store_visit' | 'online_shopping' | 'cut_pattern'
  | 'draft_pattern' | 'cut_fabric' | 'sew_machine' | 'serger'
  | 'knit' | 'crochet' | 'swatch' | 'yarn_inspiration' | 'learn' | 'wind_yarn' | 'prep_yarn' | 'yarn_store' | 'yarn_online'
  | 'frog' | 'seam_pieces' | 'weave_ends' | 'block' | 'wash_finish' | 'photograph';
export type ActivityGroup = 'sewing' | 'yarn';
export type ActivityLog = { type: ActivityType; projectIds: string[]; minutes?: number };
export type Entry = { id: string; date: ISODate; activities: ActivityLog[]; note?: string };

export type Data = {
  version: 2;
  projects: Project[];
  fabrics: Fabric[];
  allocations: Allocation[];
  entries: Entry[];
  settings: { currency: string; /** 'auto' follows the phone. */ lang?: LangChoice };
};

export const CRAFTS: { id: Craft; label: string }[] = [
  { id: 'sewing', get label() { return t('Sewing'); } },
  { id: 'knitting', get label() { return t('Knitting'); } },
  { id: 'crochet', get label() { return t('Crochet'); } },
];
export const craftLabel = (c: Craft) => CRAFTS.find(x => x.id === c)!.label;

export const KINDS: { id: Kind; label: string }[] = [
  { id: 'fabric', get label() { return t('Fabric'); } },
  { id: 'yarn', get label() { return t('Yarn'); } },
  { id: 'sewing', get label() { return t('Sewing supplies'); } },
  { id: 'tools', get label() { return t('Knitting & crochet tools'); } },
  { id: 'other', get label() { return t('Other'); } },
];
export const kindLabel = (k: Kind) => KINDS.find(x => x.id === k)!.label;

export const YARN_WEIGHTS: { id: YarnWeight; label: string }[] = [
  { id: 'lace', get label() { return t('Lace'); } },
  { id: 'light_fingering', get label() { return t('Light fingering'); } },
  { id: 'fingering', get label() { return t('Fingering'); } },
  { id: 'sport', get label() { return t('Sport'); } },
  { id: 'dk', get label() { return t('DK'); } },
  { id: 'worsted', get label() { return t('Worsted'); } },
  { id: 'aran', get label() { return t('Aran'); } },
  { id: 'bulky', get label() { return t('Bulky'); } },
  { id: 'super_bulky', get label() { return t('Super bulky'); } },
  { id: 'jumbo', get label() { return t('Jumbo'); } },
];
export const yarnWeightLabel = (w: YarnWeight) => YARN_WEIGHTS.find(x => x.id === w)!.label;

export const NEEDLE_TYPES: { id: NeedleType; label: string }[] = [
  { id: 'straight', get label() { return t('Straight'); } },
  { id: 'circular', get label() { return t('Circular'); } },
  { id: 'double_pointed', get label() { return t('Double-pointed'); } },
  { id: 'interchangeable', get label() { return t('Interchangeable'); } },
];

export const STATUSES: { id: Status; label: string }[] = [
  { id: 'planned', get label() { return t('Planned'); } },
  { id: 'in_progress', get label() { return t('In progress'); } },
  { id: 'on_hold', get label() { return t('On hold'); } },
  { id: 'completed', get label() { return t('Completed'); } },
];
export const statusLabel = (s: Status) => STATUSES.find(x => x.id === s)!.label;

export const CATEGORIES: { id: ExpenseCategory; label: string }[] = [
  { id: 'accessories', get label() { return t('Accessories'); } },
  { id: 'thread', get label() { return t('Thread'); } },
  { id: 'patterns', get label() { return t('Patterns'); } },
  { id: 'tools', get label() { return t('Tools'); } },
  { id: 'services', get label() { return t('Services'); } },
  { id: 'other', get label() { return t('Other'); } },
];
export const categoryLabel = (c: ExpenseCategory) => CATEGORIES.find(x => x.id === c)!.label;

/** `craft` says which craft the activity counts for when no project is linked. */
export const ACTIVITIES: { id: ActivityType; group: ActivityGroup; craft?: Craft; label: string; short: string }[] = [
  { id: 'sew_machine', group: 'sewing', craft: 'sewing', get label() { return t('Sewing with a sewing machine'); }, get short() { return t('Machine sewing'); } },
  { id: 'serger', group: 'sewing', craft: 'sewing', get label() { return t('Sewing with a serger / overlocker'); }, get short() { return t('Serger / overlocker'); } },
  { id: 'cut_fabric', group: 'sewing', craft: 'sewing', get label() { return t('Cutting fabric'); }, get short() { return t('Cutting fabric'); } },
  { id: 'cut_pattern', group: 'sewing', craft: 'sewing', get label() { return t('Cutting out paper patterns'); }, get short() { return t('Cutting patterns'); } },
  { id: 'draft_pattern', group: 'sewing', craft: 'sewing', get label() { return t('Drafting or designing patterns'); }, get short() { return t('Drafting patterns'); } },
  { id: 'prewash', group: 'sewing', craft: 'sewing', get label() { return t('Pre-washing or preparing fabric (incl. decatizing)'); }, get short() { return t('Preparing fabric'); } },
  { id: 'patterns_search', group: 'sewing', craft: 'sewing', get label() { return t('Looking for sewing patterns'); }, get short() { return t('Finding patterns'); } },
  { id: 'store_visit', group: 'sewing', craft: 'sewing', get label() { return t('Visiting a sewing or fabric store'); }, get short() { return t('Store visit'); } },
  { id: 'online_shopping', group: 'sewing', craft: 'sewing', get label() { return t('Buying fabric and supplies online'); }, get short() { return t('Online shopping'); } },
  { id: 'knit', group: 'yarn', craft: 'knitting', get label() { return t('Knitting|activity'); }, get short() { return t('Knitting|activity'); } },
  { id: 'crochet', group: 'yarn', craft: 'crochet', get label() { return t('Crocheting'); }, get short() { return t('Crocheting'); } },
  { id: 'swatch', group: 'yarn', get label() { return t('Swatching and testing gauge'); }, get short() { return t('Swatching'); } },
  { id: 'yarn_inspiration', group: 'yarn', get label() { return t('Looking for patterns and inspiration'); }, get short() { return t('Finding inspiration'); } },
  { id: 'learn', group: 'yarn', get label() { return t('Learning new stitches or techniques'); }, get short() { return t('Learning techniques'); } },
  { id: 'wind_yarn', group: 'yarn', get label() { return t('Winding yarn into balls or cakes'); }, get short() { return t('Winding yarn'); } },
  { id: 'prep_yarn', group: 'yarn', get label() { return t('Preparing yarn and organizing materials'); }, get short() { return t('Preparing yarn'); } },
  { id: 'yarn_store', group: 'yarn', get label() { return t('Buying yarn and supplies in a store'); }, get short() { return t('Yarn store visit'); } },
  { id: 'yarn_online', group: 'yarn', get label() { return t('Buying yarn and supplies online'); }, get short() { return t('Yarn shopping online'); } },
  { id: 'frog', group: 'yarn', get label() { return t('Frogging (undoing finished work)'); }, get short() { return t('Frogging'); } },
  { id: 'seam_pieces', group: 'yarn', get label() { return t('Sewing knitted or crocheted pieces together'); }, get short() { return t('Joining pieces'); } },
  { id: 'weave_ends', group: 'yarn', get label() { return t('Weaving in ends'); }, get short() { return t('Weaving in ends'); } },
  { id: 'block', group: 'yarn', get label() { return t('Blocking pieces'); }, get short() { return t('Blocking'); } },
  { id: 'wash_finish', group: 'yarn', get label() { return t('Washing and finishing'); }, get short() { return t('Washing and finishing'); } },
  { id: 'photograph', group: 'yarn', get label() { return t('Photographing finished projects'); }, get short() { return t('Photographing'); } },
];
export const activity = (t: ActivityType) => ACTIVITIES.find(a => a.id === t)!;

export const MATERIALS = ['Cotton', 'Linen', 'Wool', 'Silk', 'Viscose', 'Polyester', 'Elastane', 'Polyamide', 'Lyocell', 'Cashmere', 'Hemp', 'Acrylic'];
export const YARN_MATERIALS = ['Wool', 'Merino wool', 'Alpaca', 'Mohair', 'Cashmere', 'Silk', 'Cotton', 'Linen', 'Bamboo', 'Viscose', 'Acrylic', 'Polyamide', 'Elastane'];

export const emptyData = (currency = 'EUR'): Data => ({
  version: 2, projects: [], fabrics: [], allocations: [], entries: [], settings: { currency },
});
