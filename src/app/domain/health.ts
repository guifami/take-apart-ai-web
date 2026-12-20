/** The temperature, in degrees, at which the chip slows down to protect itself. */
export const SLOWS_AT = 83;
/** The one at which the card turns itself off. */
export const STOPS_AT = 105;
export const ROOM = 25;
const COOL_ENOUGH = 60;
const IDLE_WATTS = 40;
const BUSY_WATTS = 280;
const SLOWEST = 0.2;

/** The parts that matter for the heat and the electricity. True means that the part is in place. */
export interface Fittings {
  cable: boolean;
  chip: boolean;
  power: boolean;
  heatsink: boolean;
  fans: boolean;
  shroud: boolean;
}

export interface Health {
  temperature: number;
  /** From 0, stopped, to 1. */
  clock: number;
  watts: number;
  /** It got too hot and turned itself off. */
  tripped: boolean;
}

export const HEALTHY: Health = { temperature: 46, clock: 1, watts: 320, tripped: false };

/** How many degrees each watt adds, after enough time. */
function resistance({ heatsink, fans, shroud }: Fittings): number {
  if (!heatsink) {
    return 2.4;
  }
  return fans ? (shroud ? 0.145 : 0.149) : 0.45;
}

/** The simulated half of the project: what happens to the card after some seconds. Time is sped up. */
export function live(before: Health, fittings: Fittings, busy: boolean, seconds: number): Health {
  const recovered = fittings.heatsink && before.temperature < COOL_ENOUGH;
  const tripped = before.tripped ? !recovered : before.temperature >= STOPS_AT;
  const on = fittings.cable && fittings.chip && !tripped;

  const tooHot = Math.max(0, before.temperature - SLOWS_AT) / (STOPS_AT - SLOWS_AT - 4);
  const limit = fittings.power ? 1 : 0.5;
  const clock = on ? Math.min(limit, Math.max(SLOWEST, 1 - tooHot * (1 - SLOWEST))) : 0;
  const watts = on ? IDLE_WATTS + (busy ? BUSY_WATTS * clock : 0) : 0;

  const goal = ROOM + watts * resistance(fittings);
  const inertia = fittings.heatsink ? 4 : on ? 3 : 7;
  const temperature = goal + (before.temperature - goal) * Math.exp(-seconds / inertia);
  return { temperature, clock, watts, tripped };
}

/** From 0, cold, to 1, about to turn itself off. */
export const fever = ({ temperature }: Health): number =>
  Math.min(1, Math.max(0, (temperature - ROOM) / (STOPS_AT - ROOM)));
