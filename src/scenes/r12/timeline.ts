// Renungan #12 "Baitul Hikmah": story timeline in seconds (narration A from 0, recitation, narration B).
import {FPS} from '../../config';
import type {ClipKey, HoldKey, PathKey} from '../../components/Character';
import type {CamKey2, Ease} from '../../components/CameraRig2';
import type {CityLook} from '../../components/r12/CityWorld';
import type {HallState} from '../../components/r12/HallWorld';
import {duneY} from '../../components/r12/DunesWorld';
import {DESKS, DX, HX, NIGHTSTAND, PX, RAKA_EDGE, RX, SET_X, SetName, VX} from './layout';

export const f = (sec: number) => Math.round(sec * FPS);

// ---------------------------------------------------------------------------
// Audio layout
// ---------------------------------------------------------------------------
/** narration file part A (0..87.3) plays from 0 */
export const NARR_A_END = 87.3;
/** the recitation of QS 58:11 starts here */
export const QARI_AT = 88.5;
export const QARI_LEN = 35.42;
/** narration part B (the translation, raw 87.5..110.25) starts here */
export const NARR_B_AT = 125.0;
export const NARR_B_RAW = 87.5;
export const NARR_B_OFF = NARR_B_AT - NARR_B_RAW;
export const AUDIO_END = NARR_B_AT + (110.25 - NARR_B_RAW);
export const OUTRO = 4.2;
export const ENDCARD_FROM = AUDIO_END + 1.1;
export const DURATION = f(AUDIO_END + OUTRO);

const PI = Math.PI;
type K3 = [number, number, number];

// ---------------------------------------------------------------------------
// Shots
// ---------------------------------------------------------------------------
export type Look =
  | 'dusk' | 'night' | 'siege' | 'ink' | 'hallDay' | 'hallWarm' | 'hallNight' | 'hallFire' | 'voidGold' | 'voidRed'
  | 'paper' | 'dunes' | 'room' | 'roomWarm' | 'desk';

type SK = {s: number; pos: K3; look: K3; fov?: number; roll?: number; ease?: Ease};
export type CityS = {look: CityLook; pages?: number; ink?: number; fall?: number; siege?: number};
export type RoomS = {lamp: number; ghost: number; dust: number; bookOnStand: boolean; phoneGlow: number; exterior?: boolean; swirl?: number};
export type Shot = {
  from: number; to: number; set: SetName; look: Look; keys: SK[]; drift?: number;
  shake?: {s: number; amp: number; dur: number}[];
  city?: (s: number) => CityS;
  hall?: (s: number) => Omit<HallState, 's'>;
  room?: (s: number) => RoomS;
  paper?: (s: number) => number;
  voidTone?: 'gold' | 'red' | 'blue';
  scale?: number; // balance appears at
  ms?: [number, number]; // manuscripts progress 0..1 over this range
  flash?: number;
};

const ramp = (s: number, a: number, b: number, v0 = 0, v1 = 1) => v0 + (v1 - v0) * Math.min(1, Math.max(0, (s - a) / (b - a)));
const smooth = (s: number, a: number, b: number, v0 = 0, v1 = 1) => {
  const t = Math.min(1, Math.max(0, (s - a) / (b - a)));
  return v0 + (v1 - v0) * t * t * (3 - 2 * t);
};

// eye points
const D = DESKS;
const eyeAt = (i: number): K3 => [D[i].x, 1.12, D[i].z + 0.02];
const R = RAKA_EDGE;
const RE: K3 = [R.x, 1.2, R.z + 0.2]; // Raka's eyes
const RP: K3 = [R.x, 0.98, R.z + 0.36]; // his phone / book in hand
const NB: K3 = [NIGHTSTAND.x, 0.55, NIGHTSTAND.z]; // the dusty book

const HALL_DAY = (grow = 1): Omit<HallState, 's'> => ({grow, sun: 1, lamps: 0.3, fire: 0});
const HALL_NIGHT: Omit<HallState, 's'> = {grow: 1, sun: 0, lamps: 1, fire: 0};
const ROOM_NIGHT: RoomS = {lamp: 1, ghost: 0, dust: 0, bookOnStand: true, phoneGlow: 1};

/** traveller in the dunes: x along the path, y on the sand */
const DUNE_Z = 0;
const duneAt = (x: number) => duneY(x, DUNE_Z);

export const SHOTS: Shot[] = [
  // 1. Baghdad at dusk from above (title)
  {from: 0, to: 2.4, set: 'city', look: 'dusk', city: () => ({look: 'dusk'}), keys: [
    {s: 0, pos: [460, 280, 660], look: [0, 0, 20], fov: 40},
    {s: 2.4, pos: [380, 230, 560], look: [0, 0, 30], fov: 40, ease: 'linear'},
  ]},
  // 2. the balance: books outweigh gold
  {from: 2.4, to: 4.85, set: 'void', look: 'voidGold', voidTone: 'gold', scale: 2.4, keys: [
    {s: 2.4, pos: [VX + 4.3, 2.1, 3.9], look: [VX, 1.75, 0], fov: 44},
    {s: 4.85, pos: [VX + 3.8, 1.95, 3.4], look: [VX, 1.7, 0], fov: 44, ease: 'linear'},
  ]},
  // 3. flying in over the round city (location card)
  {from: 4.85, to: 7.45, set: 'city', look: 'dusk', city: () => ({look: 'dusk'}), keys: [
    {s: 4.85, pos: [330, 70, 330], look: [0, 10, 30], fov: 42},
    {s: 7.45, pos: [140, 75, 255], look: [0, 12, 84], fov: 42, ease: 'linear'},
  ]},
  // 4. the Baitul Hikmah facade
  {from: 7.45, to: 9.6, set: 'city', look: 'dusk', city: () => ({look: 'dusk'}), keys: [
    {s: 7.45, pos: [9, 4.2, 129], look: [0, 13, 84], fov: 46},
    {s: 9.6, pos: [5, 3.4, 114], look: [0, 11, 84], fov: 46, ease: 'linear'},
  ]},
  // 5. inside: the great hall
  {from: 9.6, to: 11.7, set: 'hall', look: 'hallDay', hall: () => HALL_DAY(), keys: [
    {s: 9.6, pos: [HX + 0.5, 1.6, 5.4], look: [HX, 2.4, -10], fov: 44},
    {s: 11.7, pos: [HX + 0.3, 2.3, 2.6], look: [HX, 2.8, -12], fov: 44, ease: 'linear'},
  ]},
  // 6. it began as a palace library (few shelves)
  {from: 11.7, to: 14.4, set: 'hall', look: 'hallWarm', hall: () => ({grow: 0.15, sun: 0.7, lamps: 0.6, fire: 0}), keys: [
    {s: 11.7, pos: [HX + 3.0, 1.7, -1.6], look: [D[1].x - 0.4, 1.1, D[1].z], fov: 38},
    {s: 14.4, pos: [HX + 2.6, 1.6, -2.6], look: [D[1].x - 0.4, 1.1, D[1].z], fov: 36, ease: 'linear'},
  ]},
  // 7. and grew under al-Ma'mun (time-lapse: shelves fill the hall)
  {from: 14.4, to: 17.95, set: 'hall', look: 'hallDay', hall: (s) => ({grow: smooth(s, 14.6, 17.6, 0.15, 1), sun: 1, lamps: 0.3, fire: 0}), keys: [
    {s: 14.4, pos: [HX, 1.5, 3.4], look: [HX, 2.0, -9], fov: 44},
    {s: 17.95, pos: [HX, 5.2, 4.8], look: [HX, 2.4, -10], fov: 44, ease: 'inOut'},
  ]},
  // 8. translators working day and night (time-lapse of light)
  {from: 17.95, to: 21.45, set: 'hall', look: 'hallDay', hall: (s) => ({grow: 1, sun: ramp(s, 18.6, 20.6, 1, 0), lamps: ramp(s, 19.2, 20.8, 0.3, 1), fire: 0, dusk: ramp(s, 18.6, 20.0)}), keys: [
    {s: 17.95, pos: [HX + 0.7, 1.5, D[2].z + 2.7], look: eyeAt(2), fov: 36},
    {s: 21.45, pos: [HX - 0.05, 1.42, D[2].z + 2.2], look: eyeAt(2), fov: 34, ease: 'linear'},
  ]},
  // 9. Greek, Persian, Indian manuscripts ... into Arabic
  {from: 21.45, to: 27.7, set: 'void', look: 'voidGold', voidTone: 'gold', ms: [21.6, 27.0], keys: [
    {s: 21.45, pos: [VX, 1.7, 4.2], look: [VX, 1.55, 0], fov: 38},
    {s: 27.7, pos: [VX, 1.62, 3.1], look: [VX, 1.55, 0], fov: 36, ease: 'linear'},
  ]},
  // 10. paper made in Baghdad
  {from: 27.7, to: 30.6, set: 'paper', look: 'paper', paper: () => 0, keys: [
    {s: 27.7, pos: [PX + 1.9, 1.5, 2.4], look: [PX + 0.4, 1.35, -0.3], fov: 38},
    {s: 30.6, pos: [PX + 1.4, 1.55, 1.8], look: [PX + 0.4, 1.4, -0.3], fov: 36, ease: 'linear'},
  ]},
  // 11. the pages fly out over the city
  {from: 30.6, to: 33.7, set: 'city', look: 'dusk', city: (s) => ({look: 'dusk', pages: ramp(s, 30.6, 33.7)}), keys: [
    {s: 30.6, pos: [120, 60, 260], look: [0, 40, 40], fov: 50},
    {s: 33.7, pos: [80, 90, 230], look: [0, 50, 20], fov: 50, ease: 'linear'},
  ]},
  // 12. among such scholars: finding al-Khawarizmi
  {from: 33.7, to: 36.2, set: 'hall', look: 'hallDay', hall: () => HALL_DAY(), keys: [
    {s: 33.7, pos: [HX + 0.6, 2.4, 4.5], look: [HX, 1.6, -8], fov: 42},
    {s: 36.2, pos: [HX - 0.7, 1.5, -1.6], look: eyeAt(0), fov: 38, ease: 'inOut'},
  ]},
  // 13. name card close-up
  {from: 36.2, to: 38.9, set: 'hall', look: 'hallDay', hall: () => HALL_DAY(), drift: 0.3, keys: [
    {s: 36.2, pos: [D[0].x + 0.45, 0.98, D[0].z + 1.3], look: [D[0].x, 1.12, D[0].z + 0.05], fov: 30},
    {s: 38.9, pos: [D[0].x + 0.4, 0.98, D[0].z + 1.15], look: [D[0].x, 1.12, D[0].z + 0.05], fov: 28, ease: 'linear'},
  ]},
  // 14-15. al-jabr / algorithm (diagram overlays over his desk)
  {from: 38.9, to: 44.4, set: 'hall', look: 'desk', hall: () => HALL_DAY(), keys: [
    {s: 38.9, pos: [D[0].x - 0.7, 1.6, D[0].z + 1.2], look: [D[0].x, 0.95, D[0].z + 0.3], fov: 34},
    {s: 44.4, pos: [D[0].x - 0.55, 1.5, D[0].z + 1.0], look: [D[0].x, 0.95, D[0].z + 0.3], fov: 32, ease: 'linear'},
  ]},
  // 16. ...the phone in our hands today
  {from: 44.4, to: 48.95, set: 'room', look: 'room', room: () => ROOM_NIGHT, drift: 0.3, keys: [
    {s: 44.4, pos: [R.x + 0.45, 1.25, R.z + 0.95], look: RP, fov: 30},
    {s: 48.95, pos: [R.x + 0.32, 1.22, R.z + 0.8], look: RP, fov: 28, ease: 'linear'},
  ]},
  // 17. they read: a young translator by lamplight
  {from: 48.95, to: 51.3, set: 'hall', look: 'hallNight', hall: () => HALL_NIGHT, keys: [
    {s: 48.95, pos: [D[2].x + 0.8, 1.3, D[2].z + 1.5], look: eyeAt(2), fov: 32},
    {s: 51.3, pos: [D[2].x + 0.65, 1.28, D[2].z + 1.3], look: eyeAt(2), fov: 31, ease: 'linear'},
  ]},
  // 18. because the first revelation was one word (the lamp light rises)
  {from: 51.3, to: 55.0, set: 'hall', look: 'hallNight', hall: (s) => ({grow: 1, sun: 0, lamps: ramp(s, 52.5, 54.8, 1, 1.8), fire: 0}), keys: [
    {s: 51.3, pos: [D[2].x + 0.9, 1.15, D[2].z + 1.9], look: eyeAt(2), fov: 34},
    {s: 55.0, pos: [D[2].x + 1.4, 0.9, D[2].z + 2.6], look: [D[2].x, 4.5, D[2].z - 1], fov: 40, ease: 'inOut'},
  ]},
  // 19. Iqra' (calligraphy of light)
  {from: 55.0, to: 57.45, set: 'void', look: 'voidGold', voidTone: 'gold', keys: [
    {s: 55.0, pos: [VX, 2.2, 5.0], look: [VX, 2.0, 0], fov: 40},
    {s: 57.45, pos: [VX, 2.1, 4.4], look: [VX, 2.0, 0], fov: 38, ease: 'linear'},
  ]},
  // 20. 1258: the sky turns red
  {from: 57.45, to: 59.75, set: 'city', look: 'siege', city: (s) => ({look: 'siege', siege: ramp(s, 57.6, 59.6, 0.2, 0.6)}), shake: [{s: 57.92, amp: 0.6, dur: 14}], flash: 57.92, keys: [
    {s: 57.45, pos: [380, 140, 520], look: [0, 10, 0], fov: 42},
    {s: 59.75, pos: [340, 120, 470], look: [0, 10, 0], fov: 42, ease: 'linear'},
  ]},
  // 21. the Mongol army on the ridge
  {from: 59.75, to: 61.8, set: 'city', look: 'siege', city: () => ({look: 'siege', siege: 1}), keys: [
    {s: 59.75, pos: [60, 40, 1180], look: [0, 20, 0], fov: 40},
    {s: 61.8, pos: [30, 18, 1070], look: [0, 40, 0], fov: 40, ease: 'linear'},
  ]},
  // 22. the hall burns; a young scholar runs out with books
  {from: 61.8, to: 65.25, set: 'hall', look: 'hallFire', hall: (s) => ({grow: 1, sun: 0, lamps: 0, fire: ramp(s, 61.8, 63.2, 0.45, 1)}), shake: [{s: 62.3, amp: 0.3, dur: 12}], keys: [
    {s: 61.8, pos: [HX + 0.8, 1.5, 2.6], look: [HX - 0.6, 1.3, -6], fov: 42},
    {s: 65.25, pos: [HX + 0.5, 1.4, 1.2], look: [HX - 0.2, 1.3, -2], fov: 42, ease: 'linear'},
  ]},
  // 23. books thrown into the Tigris
  {from: 65.25, to: 67.7, set: 'city', look: 'ink', city: (s) => ({look: 'inkDusk', fall: s - 65.25, ink: ramp(s, 66.4, 67.7, 0, 0.12)}), keys: [
    {s: 65.25, pos: [205, 4, 395], look: [232, 1, 378], fov: 40},
    {s: 67.7, pos: [203, 4.6, 397], look: [232, 1, 378], fov: 38, ease: 'linear'},
  ]},
  // 24. the river turns black with ink
  {from: 67.7, to: 70.0, set: 'city', look: 'ink', city: (s) => ({look: 'inkDusk', fall: s - 65.25, ink: ramp(s, 67.7, 70.0, 0.12, 0.85)}), keys: [
    {s: 67.7, pos: [200, 70, 600], look: [260, 0, 200], fov: 44},
    {s: 70.0, pos: [195, 95, 650], look: [260, 0, 220], fov: 44, ease: 'linear'},
  ]},
  // 25. once you crossed deserts for a single manuscript
  {from: 70.0, to: 72.95, set: 'dunes', look: 'dunes', keys: [
    {s: 70.0, pos: [DX - 1.2, duneY(DX - 1.2, 9) + 1.4, 9], look: [DX - 1.6, duneAt(DX - 1.6) + 1.0, DUNE_Z], fov: 34},
    {s: 72.95, pos: [DX + 0.6, duneY(DX + 0.6, 8.4) + 1.4, 8.4], look: [DX + 0.3, duneAt(DX + 0.3) + 1.0, DUNE_Z], fov: 34, ease: 'linear'},
  ]},
  // 26. today the world's library is in our hands (books swirl out of the phone)
  {from: 72.95, to: 76.45, set: 'room', look: 'room', room: (s) => ({...ROOM_NIGHT, swirl: ramp(s, 73.7, 76.45)}), keys: [
    {s: 72.95, pos: [R.x + 0.1, 1.1, R.z + 1.5], look: [R.x, 1.05, R.z + 0.3], fov: 34},
    {s: 76.45, pos: [R.x + 0.05, 1.12, R.z + 1.15], look: [R.x, 1.1, R.z + 0.3], fov: 36, ease: 'linear'},
  ]},
  // 27. but how many pages... (scrolling; focus pulls to the dusty book)
  {from: 76.45, to: 80.15, set: 'room', look: 'room', room: () => ({...ROOM_NIGHT, dust: 0.4}), keys: [
    {s: 76.45, pos: [R.x - 0.35, 1.38, R.z + 0.7], look: RP, fov: 30},
    {s: 78.2, pos: [R.x - 0.35, 1.38, R.z + 0.7], look: RP, fov: 30},
    {s: 79.6, pos: [R.x - 0.25, 1.3, R.z + 0.65], look: NB, fov: 30, ease: 'inOut'},
    {s: 80.15, pos: [R.x - 0.22, 1.28, R.z + 0.6], look: NB, fov: 29, ease: 'linear'},
  ]},
  // 28. the Baitul Hikmah fell (the dusty book, close)
  {from: 80.15, to: 81.9, set: 'room', look: 'room', room: () => ({...ROOM_NIGHT, dust: 1, phoneGlow: 0.3}), keys: [
    {s: 80.15, pos: [NB[0] - 0.25, 0.85, NB[2] + 0.45], look: NB, fov: 30},
    {s: 81.9, pos: [NB[0] - 0.2, 0.8, NB[2] + 0.38], look: NB, fov: 28, ease: 'linear'},
  ]},
  // 29. ...its spirit can be rebuilt: he picks up the book and opens it
  {from: 81.9, to: 86.0, set: 'room', look: 'roomWarm', room: (s) => ({lamp: 1, ghost: smooth(s, 84.2, 86.0, 0, 0.7), dust: ramp(s, 81.9, 83.0, 1, 0), bookOnStand: false, phoneGlow: 0}), keys: [
    {s: 81.9, pos: [R.x + 0.3, 1.18, R.z + 1.25], look: [R.x, 1.0, R.z + 0.2], fov: 34},
    {s: 86.0, pos: [R.x + 0.9, 1.35, R.z + 1.8], look: [R.x, 1.15, R.z + 0.2], fov: 36, ease: 'linear'},
  ]},
  // 30. ...one page, in our own home: pull out through the window into the night
  {from: 86.0, to: 100.5, set: 'room', look: 'roomWarm', room: (s) => ({lamp: 1, ghost: smooth(s, 86.0, 89.0, 0.7, 1), dust: 0, bookOnStand: false, phoneGlow: 0, exterior: s > 87.2}), keys: [
    {s: 86.0, pos: [R.x + 0.9, 1.35, R.z + 1.8], look: [R.x, 1.15, R.z + 0.2], fov: 36},
    {s: 87.2, pos: [R.x + 1.25, 1.55, R.z + 1.85], look: [R.x, 1.1, R.z + 0.1], fov: 36, ease: 'linear'},
    // cut to outside the back window (same frame time) and pull away slowly
    {s: 87.2 + 1 / FPS, pos: [RX + 1.5, 1.75, -4.3], look: [R.x, 1.1, R.z], fov: 30},
    {s: 100.5, pos: [RX + 4.2, 2.8, -14], look: [RX - 0.3, 0.9, 0], fov: 38, ease: 'inOut'},
  ]},
  // recitation: 31. the round city at night
  {from: 100.5, to: 112.5, set: 'city', look: 'night', city: () => ({look: 'night'}), keys: [
    {s: 100.5, pos: [340, 70, 300], look: [0, 10, 40], fov: 42},
    {s: 112.5, pos: [190, 45, 300], look: [0, 12, 84], fov: 42, ease: 'linear'},
  ]},
  // 32. the hall at night, everyone reading
  {from: 112.5, to: 124.6, set: 'hall', look: 'hallNight', hall: () => HALL_NIGHT, keys: [
    {s: 112.5, pos: [HX + 0.2, 1.7, 3.5], look: [HX, 1.4, -8], fov: 42},
    {s: 124.6, pos: [HX + 0.15, 1.5, -3.2], look: [HX, 1.2, -10], fov: 40, ease: 'linear'},
  ]},
  // translation: 33. morning light in the hall
  {from: 124.6, to: 132.4, set: 'hall', look: 'hallDay', hall: () => HALL_DAY(), keys: [
    {s: 124.6, pos: [HX - 0.2, 4.6, 3.0], look: [HX, 1.6, -8], fov: 44},
    {s: 132.4, pos: [HX - 0.1, 2.4, 0.6], look: [HX, 1.6, -9], fov: 42, ease: 'inOut'},
  ]},
  // 34. al-Khawarizmi writing, the old translator reading in a sunbeam
  {from: 132.4, to: 139.6, set: 'hall', look: 'hallDay', hall: () => HALL_DAY(), drift: 0.3, keys: [
    {s: 132.4, pos: [D[0].x + 1.2, 1.35, D[0].z + 1.4], look: eyeAt(0), fov: 34},
    {s: 136.0, pos: [D[0].x + 1.5, 1.4, D[0].z + 1.0], look: [D[1].x, 1.1, D[1].z], fov: 34, ease: 'inOut'},
    {s: 139.6, pos: [D[1].x + 0.2, 1.4, D[1].z + 1.5], look: eyeAt(1), fov: 32, ease: 'inOut'},
  ]},
  // 35. "...raises those who believe and those given knowledge by degrees": Raka, the ghost hall rising
  {from: 139.6, to: 160, set: 'room', look: 'roomWarm', room: () => ({lamp: 1, ghost: 1, dust: 0, bookOnStand: false, phoneGlow: 0}), keys: [
    {s: 139.6, pos: [R.x + 0.7, 1.15, R.z + 1.4], look: RE, fov: 32},
    {s: 148.6, pos: [R.x + 1.6, 2.2, R.z + 2.6], look: [R.x - 0.2, 1.4, R.z - 0.2], fov: 40, ease: 'inOut'},
  ]},
];

export const shotAt = (s: number) => SHOTS.find((sh) => s >= sh.from && s < sh.to) ?? SHOTS[SHOTS.length - 1];

export const camKeys = (shot: Shot): CamKey2[] =>
  shot.keys.map((k) => ({at: f(k.s), pos: k.pos, look: k.look, fov: k.fov, roll: k.roll, ease: k.ease}));

export const clipFor = (set: SetName): [number, number] => (set === 'city' ? [0.5, 5000] : set === 'dunes' ? [0.1, 1500] : [0.02, 300]);

// ---------------------------------------------------------------------------
// Characters
// ---------------------------------------------------------------------------
export type Track = {clips: ClipKey[]; path: PathKey[]; holds?: HoldKey[]; hide?: [number, number][]};
const C = (s: number, clip: string, fade = 8): ClipKey => ({at: f(s), clip, fade});
const Hk = (a: number, b: number, item: HoldKey['item'], hand: 'L' | 'R' = 'R'): HoldKey => ({from: f(a), to: f(b), item, hand});
type PE = [number, number, number, number, boolean?, number?]; // s, x, z, rotY, jump, y
const path = (list: PE[]): PathKey[] => {
  const out: PathKey[] = [];
  list.forEach(([s, x, z, r, jump, y], i) => {
    if (jump && i > 0) {
      const p = out[out.length - 1];
      out.push({...p, at: f(s) - 1});
    }
    out.push({at: f(s), x, z, rotY: r, y: y ?? 0});
  });
  return out;
};
const seat = (i: number): PE => [0, D[i].x, D[i].z - 0.1, D[i].rot, false, 0];
const END = 999;

export const KHAW: Track = {
  // he looks up from his book for the name card
  clips: [C(0, 'sit_write_qalam'), C(36.2, 'sit_read_up', 1), C(38.9, 'sit_write_qalam', 1)],
  path: path([seat(0)]),
  holds: [Hk(0, 36.15, 'qalam'), Hk(36.2, 38.85, 'book'), Hk(38.9, END, 'qalam')],
  hide: [[48.95, 57.45], [61.8, 65.25]],
};
export const TUA: Track = {
  clips: [C(0, 'sit_read')],
  path: path([seat(1)]),
  holds: [Hk(0, END, 'book')],
  hide: [[48.95, 57.45], [61.8, 65.25]],
};
export const MUDA: Track = {
  clips: [C(0, 'sit_read'), C(61.8, 'hurry_book', 1), C(65.3, 'sit_read', 1)],
  path: path([
    seat(2),
    [61.8, D[2].x + 0.35, D[2].z + 1.4, 0.12, true],
    [65.25, D[2].x + 1.05, D[2].z + 1.4 + 5.3, 0.12],
    [65.3, D[2].x, D[2].z - 0.1, 0, true],
  ]),
  holds: [Hk(0, END, 'book')],
  hide: [[11.7, 14.4]],
};
const dunePath = (): PE[] => {
  const out: PE[] = [[69.9, D[3].x, D[3].z - 0.1, 0, true]];
  for (let k = 0; k <= 12; k++) {
    const s = 70.0 + k * 0.25;
    const x = DX - 2.6 + (s - 70.0) * 1.0;
    out.push([s, x, DUNE_Z, PI / 2, k === 0, duneAt(x)]);
  }
  out.push([73.0, D[3].x, D[3].z - 0.1, 0, true]);
  return out;
};
export const PENYALIN: Track = {
  clips: [C(0, 'sit_write_qalam'), C(70.0, 'walk_book', 1), C(73.0, 'sit_write_qalam', 1)],
  path: path([seat(3), ...dunePath()]),
  holds: [Hk(0, 69.95, 'qalam'), Hk(70.0, 72.98, 'book'), Hk(73.0, END, 'qalam')],
  hide: [[11.7, 14.4], [48.95, 57.45], [61.8, 65.25]],
};
export const KERTAS: Track = {
  clips: [C(0, 'stand_read')],
  path: path([[0, PX + 0.45, -0.35, -0.35]]),
  holds: [Hk(0, END, 'sheet')],
};
export const RAKA: Track = {
  clips: [C(0, 'sit_phone'), C(81.9, 'sit_read', 1), C(139.6, 'sit_read', 1)],
  path: path([[0, R.x, R.z, 0, false, R.y]]),
  holds: [Hk(0, 81.85, 'phone'), Hk(81.9, END, 'book')],
};

/** Raka's feed scroll position (cards) */
export const feedScroll = (s: number) => {
  // a flick every ~1.4 s, eased
  const flick = (a: number, n: number, every: number) => {
    let v = 0;
    for (let k = 0; k < n; k++) {
      const t = (s - (a + k * every)) / 0.35;
      v += t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(1 - t, 3);
    }
    return v;
  };
  return flick(44.9, 3, 1.4) + flick(72.9, 3, 1.3) + flick(76.6, 6, 0.55);
};

// ---------------------------------------------------------------------------
// Subtitles
// ---------------------------------------------------------------------------
const SEGMENTS: [number, number, string][] = [
  [0.0, 4.3, 'Bayangkan sebuah kota yang menganggap buku lebih berharga daripada emas.'],
  [4.9, 6.8, 'Baghdad, abad kesembilan Masehi.'],
  [7.52, 9.9, 'Di jantung kota itu berdiri Baitul Hikmah,'],
  [10.04, 11.3, 'Rumah Kebijaksanaan.'],
  [11.76, 14.2, 'Ia berawal dari perpustakaan Khalifah Harun ar-Rasyid,'],
  [14.48, 17.84, 'lalu tumbuh besar di masa putranya, Khalifah al-Ma’mun.'],
  [18.48, 21.38, 'Di sana, para penerjemah bekerja siang dan malam.'],
  [21.98, 24.4, 'Naskah-naskah dari Yunani, Persia, dan India'],
  [24.42, 27.2, 'dikumpulkan, lalu dialihbahasakan ke bahasa Arab.'],
  [27.78, 30.6, 'Kertas, yang saat itu mulai dibuat di Baghdad,'],
  [30.76, 33.1, 'membuat ilmu menyebar lebih cepat dari sebelumnya.'],
  [33.72, 36.0, 'Dari lingkungan ilmuwan seperti inilah'],
  [36.12, 38.9, 'lahir karya Muhammad bin Musa al-Khawarizmi'],
  [38.92, 41.8, 'tentang al-jabr, yang kini kita kenal sebagai aljabar.'],
  [42.3, 44.9, 'Namanya bahkan diabadikan dalam kata algoritma,'],
  [45.0, 48.46, 'dasar dari setiap ponsel di genggaman kita hari ini.'],
  [49.0, 50.9, 'Mereka membaca bukan sekadar mengejar gelar.'],
  [51.36, 54.3, 'Mereka membaca karena wahyu pertama yang turun adalah satu kata:'],
  [55.0, 56.9, '“Iqra’.” Bacalah.'],
  [57.42, 60.95, 'Lalu tahun 1258, pasukan Mongol menyerbu Baghdad.'],
  [61.82, 64.6, 'Kota itu dihancurkan, dan Baitul Hikmah ikut lenyap.'],
  [65.28, 67.4, 'Dikisahkan, Sungai Tigris menghitam'],
  [67.5, 69.6, 'oleh tinta dari buku-buku yang dibuang ke dalamnya.'],
  [70.0, 73.1, 'Hari ini, kita tidak perlu menyeberangi gurun untuk mencari satu naskah.'],
  [73.82, 75.95, 'Perpustakaan seluruh dunia ada di genggaman kita.'],
  [76.52, 77.6, 'Tapi coba jujur,'],
  [77.78, 79.6, 'berapa halaman yang sudah kita baca minggu ini?'],
  [80.18, 81.9, 'Baitul Hikmah memang telah runtuh,'],
  [82.18, 83.78, 'tapi semangatnya bisa dibangun lagi.'],
  [84.34, 85.9, 'Dimulai dari satu halaman,'],
  [86.02, 87.2, 'di rumah kita sendiri.'],
];
/** the translation of QS 58:11, narrated after the recitation (raw times + offset) */
const TRANSLATION: [number, number, string, boolean?][] = [
  [88.04, 89.6, 'Wahai orang-orang yang beriman,'],
  [89.84, 93.9, 'apabila dikatakan kepadamu, “Berilah kelapangan di dalam majelis-majelis,”'],
  [94.44, 95.6, 'maka lapangkanlah,'],
  [95.72, 98.0, 'niscaya Allah akan memberi kelapangan untukmu.'],
  [98.4, 101.3, 'Dan apabila dikatakan, “Berdirilah kamu,” maka berdirilah,'],
  [101.62, 104.65, 'niscaya Allah akan mengangkat orang-orang yang beriman di antaramu', true],
  [104.74, 107.3, 'dan orang-orang yang diberi ilmu beberapa derajat.', true],
  [107.56, 110.2, 'Dan Allah Mahateliti terhadap apa yang kamu kerjakan.'],
];

export type Sub = {from: number; to: number; text: string; hi?: boolean};
export const SUBTITLES: Sub[] = SEGMENTS.map(([a, b, text]) => ({from: f(a), to: f(b + 0.15), text}));
export const TRANSLATION_SUBS: Sub[] = TRANSLATION.map(([a, b, text, hi]) => ({from: f(a + NARR_B_OFF), to: f(b + NARR_B_OFF + 0.15), text, hi}));

// ---------------------------------------------------------------------------
// The recitation: words (vocalised Uthmani-style text) with their times in the recording
// ---------------------------------------------------------------------------
const AR1 = 'يَا أَيُّهَا الَّذِينَ آمَنُوا إِذَا قِيلَ لَكُمْ تَفَسَّحُوا فِي الْمَجَالِسِ فَافْسَحُوا يَفْسَحِ اللَّهُ لَكُمْ ۖ';
const AR2 = 'وَإِذَا قِيلَ انشُزُوا فَانشُزُوا يَرْفَعِ اللَّهُ الَّذِينَ آمَنُوا مِنكُمْ وَالَّذِينَ أُوتُوا الْعِلْمَ دَرَجَاتٍ ۚ وَاللَّهُ بِمَا تَعْمَلُونَ خَبِيرٌ';
const T1: [number, number][] = [[0.2, 0.9], [0.9, 3.46], [3.46, 4.36], [4.36, 6.12], [6.12, 6.84], [6.84, 7.46], [7.46, 8.04], [8.04, 9.5], [9.5, 9.78], [9.78, 11.02], [11.02, 12.22], [12.22, 13.12], [13.12, 13.72], [13.72, 14.48]];
const T2: [number, number][] = [[15.18, 15.88], [15.88, 16.5], [16.5, 18.16], [18.16, 19.84], [19.84, 20.58], [20.58, 21.18], [21.18, 22.36], [22.36, 23.34], [23.34, 24.68], [24.68, 26.04], [26.04, 26.74], [26.74, 27.36], [27.36, 29.34], [29.34, 30.48], [30.48, 31.28], [31.28, 32.48], [32.48, 34.4]];
const words = (text: string) => {
  // keep the waqf marks attached to the word before them
  const out: string[] = [];
  for (const w of text.split(' ')) {
    if (w === 'ۖ' || w === 'ۚ') out[out.length - 1] += ' ' + w;
    else out.push(w);
  }
  return out;
};
export type ArWord = {w: string; a: number; b: number};
const mk = (text: string, times: [number, number][]): ArWord[] => {
  const ws = words(text);
  if (ws.length !== times.length) throw new Error(`ayat words ${ws.length} != times ${times.length}`);
  return ws.map((w, i) => ({w, a: QARI_AT + times[i][0], b: QARI_AT + times[i][1]}));
};
export const AYAT_LINES: {from: number; to: number; words: ArWord[]}[] = [
  {from: QARI_AT - 0.3, to: QARI_AT + 14.85, words: mk(AR1, T1)},
  {from: QARI_AT + 14.85, to: QARI_AT + QARI_LEN + 0.8, words: mk(AR2, T2)},
];
export const AYAT_REF = 'QS. Al-Mujādilah [58]: 11';

/** set an x belongs to */
const SETS = Object.keys(SET_X) as SetName[];
export const setOfX = (x: number): SetName | null => {
  let best: SetName | null = null;
  let bd = 60;
  for (const k of SETS) {
    const d = Math.abs(x - SET_X[k]);
    if (d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
};
