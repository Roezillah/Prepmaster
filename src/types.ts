export type Template = {
  id: string;
  name: string;
  category: string;
  cookTimeMinutes: number;
  holdTimeMinutes: number;
};

export type PlanItem = {
  templateId: string;
  target: number;
  carryOver: number;
  need: number;
  actualProduced?: number;
  actualWaste?: number;
  unplanned?: number;
};

export type Drop = {
  qty: string;
  checked: boolean;
  initials: string | null;
};

export type WorkbookEntry = {
  drops: Record<number, Drop>;
  coChecked: boolean;
  waste: string;
  unplanned: string;
};

export type Workbook = Record<string, WorkbookEntry>;

export type Sheet = {
  id: string;
  date: string;
  storeIdentity: string;
  plan: PlanItem[];
  totalProduced: number;
  totalWaste: number;
};

export type Preset = {
  id: string;
  name: string;
  openTime: string;
  closeTime: string;
  storeIdentity: string;
  numDrops: number;
  customDropTimes: string[];
  targets: Record<string, number>;
  prefilledDrops?: Record<string, Record<string, string>>;
};

export type Settings = {
  storeIdentity: string;
  numDrops: number;
  openTime: string;
  closeTime: string;
  customDropTimes: string[];
  profiles: Preset[];
  activeProfileId: string | null;
};

export type AppState = {
  settings: Settings;
  plan: PlanItem[];
  workbook: Workbook;
  sheets: Sheet[];
  openingMic: string;
  closingMic: string;
  activeMic: 'opening' | 'closing' | null;
  footerNotes: string[];
  pendingTargets: Record<string, number> | null;
  pendingDrops: Record<string, Record<string, string>> | null;
};
