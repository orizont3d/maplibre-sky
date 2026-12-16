// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { applySky, skyAt } from '../src/index.js';

const fakeMap = () => {
  const calls: unknown[] = [];
  return { calls, setSky: (s: unknown) => { calls.push(s); }, getCenter: () => ({ lng: 23.6, lat: 46.77 }) };
};

describe('applySky', () => {
  it('sets the sky for the moment over the given place and returns it', () => {
    const m = fakeMap(), d = new Date('2026-06-21T18:45:00Z');
    const s = applySky(m as never, d, [2.35, 48.85]);
    expect(m.calls).toEqual([s]);
    expect(s).toEqual(skyAt(d, [2.35, 48.85]));
  });
  it('uses the map center without a place', () => {
    const m = fakeMap(), d = new Date('2026-06-21T18:45:00Z');
    expect(applySky(m as never, d)).toEqual(skyAt(d, [23.6, 46.77]));
  });
});
