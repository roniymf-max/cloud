// Renungan #12: where each set lives (sets are far apart on x; only the active one is drawn).
export type SetName = 'city' | 'hall' | 'paper' | 'void' | 'room' | 'dunes';
export const SET_X: Record<SetName, number> = {city: 0, hall: 3000, paper: 3200, void: -3000, room: 6000, dunes: -6000};

// ---- the great hall (Baitul Hikmah) ----
export const HX = SET_X.hall;
/** nave along z, centre x = HX; side walls at +-half, arcades at +-arcade */
export const HALL = {half: 5.6, arcade: 3.2, z0: -18, z1: 6, h: 7.4};
/** scholars' desks: the sitter is at (x, z) facing +z rotated by rot; the lectern is in front */
export type Desk = {x: number; z: number; rot: number};
export const DESKS: Desk[] = [
  {x: HX - 1.3, z: -4.2, rot: 0}, // 0: al-Khawarizmi
  {x: HX + 1.3, z: -5.6, rot: 0}, // 1: the old translator
  {x: HX - 1.3, z: -8.8, rot: 0}, // 2: the young translator
  {x: HX + 1.3, z: -10.2, rot: 0}, // 3: the copyist
  {x: HX - 1.3, z: -13.2, rot: 0}, // 4: (empty, background)
  {x: HX + 1.3, z: -14.4, rot: 0}, // 5: (empty, background)
];
export const SEAT_Y = 0.44;

// ---- paper workshop courtyard ----
export const PX = SET_X.paper;
export const VAT = {x: PX - 0.2, z: -0.9};

// ---- Raka's room ----
export const RX = SET_X.room;
export const RROOM = {x0: RX - 2.1, x1: RX + 2.1, z0: -1.9, z1: 1.9, h: 2.75};
export const RBED = {x0: RX - 2.05, x1: RX - 1.05, z0: -1.85, z1: 0.2, top: 0.5};
export const RDESK = {x0: RX + 1.2, x1: RX + 2.05, z0: -1.6, z1: -0.2, top: 0.75};
export const RSHELF = {x: RX + 0.4, z: -1.75};
/** Raka on the bed edge, facing +z */
export const RAKA_EDGE = {x: RX - 1.55, z: 0.02, y: 0.06};

// ---- the void ----
export const VX = SET_X.void;

// ---- dunes ----
export const DX = SET_X.dunes;

// ---- Baghdad ----
export const CITY = {x: 0, z: 0, plaza: 48, inner: 132, outer: 150};
export const RIVER = {x: 260, w: 90, fallZ: 380};
/** Baitul Hikmah facade (faces +z) */
export const BH = {x: 0, z: 84};
/** nightstand at the bed's foot side, to Raka's left as he sits on the edge */
export const NIGHTSTAND = {x: RX - 0.78, z: -0.42};
