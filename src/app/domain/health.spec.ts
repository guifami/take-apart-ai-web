import { Fittings, HEALTHY, Health, ROOM, STOPS_AT, fever, live } from './health';

const ALL: Fittings = {
  cable: true,
  chip: true,
  power: true,
  heatsink: true,
  fans: true,
  shroud: true,
};

/** Lives many small moments in a row. */
function after(seconds: number, fittings: Partial<Fittings>, from: Health = HEALTHY, busy = true) {
  let health = from;
  for (let i = 0; i < seconds * 10; i++) {
    health = live(health, { ...ALL, ...fittings }, busy, 0.1);
  }
  return health;
}

describe('health of the card', () => {
  it('stays below the limit with every part in place', () => {
    const health = after(60, {});

    expect(health.temperature).toBeGreaterThan(65);
    expect(health.temperature).toBeLessThan(75);
    expect(health.clock).toBe(1);
    expect(health.watts).toBe(320);
  });

  it('does not care about the shroud', () => {
    const difference = after(60, { shroud: false }).temperature - after(60, {}).temperature;

    expect(difference).toBeLessThan(2);
  });

  it('slows down without the fans, but goes on', () => {
    const health = after(60, { fans: false });

    expect(health.temperature).toBeGreaterThan(90);
    expect(health.clock).toBeGreaterThan(0.2);
    expect(health.clock).toBeLessThan(0.6);
    expect(health.tripped).toBe(false);
  });

  it('turns itself off in seconds without the heatsink, and only comes back with it', () => {
    const off = after(8, { heatsink: false });
    const stillOff = after(60, { heatsink: false }, off);

    expect(off).toMatchObject({ tripped: true, clock: 0, watts: 0 });
    expect(stillOff.tripped).toBe(true);
    expect(stillOff.temperature).toBeLessThan(ROOM + 1);
    expect(after(60, {}, stillOff)).toMatchObject({ tripped: false, clock: 1 });
  });

  it('waits for the metal to cool before turning on again', () => {
    const hot: Health = { temperature: STOPS_AT, clock: 0, watts: 0, tripped: true };

    expect(live(hot, ALL, true, 0.1).tripped).toBe(true);
  });

  it('gets half of the speed with half of the regulators', () => {
    expect(after(30, { power: false }).clock).toBe(0.5);
  });

  it('does nothing without the cable or without the chip', () => {
    expect(after(5, { cable: false })).toMatchObject({ clock: 0, watts: 0, tripped: false });
    expect(after(5, { chip: false })).toMatchObject({ clock: 0, watts: 0, tripped: false });
  });

  it('spends little when it is waiting', () => {
    expect(after(60, {}, HEALTHY, false)).toMatchObject({ watts: 40, clock: 1 });
  });

  it('measures the fever from the temperature of the room to the limit', () => {
    expect(fever({ ...HEALTHY, temperature: ROOM - 5 })).toBe(0);
    expect(fever({ ...HEALTHY, temperature: 65 })).toBe(0.5);
    expect(fever({ ...HEALTHY, temperature: 140 })).toBe(1);
  });
});
