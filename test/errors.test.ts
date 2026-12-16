// SPDX-FileCopyrightText: 2026 Alexa Cristina (MapTheClouds)
// SPDX-License-Identifier: MIT
// Errors look the same in every tool: a TypeError for the wrong kind, a RangeError for a value not allowed, the package first.
import { describe, expect, it } from 'vitest';
import { lngLatOf, mixHex, skyForAltitude } from '../src/index.js';

describe('errors', () => {
  it('the wrong kind is a TypeError, a value not allowed a RangeError; both name the package', () => {
    expect(() => lngLatOf({} as never)).toThrow(TypeError);
    expect(() => skyForAltitude('high' as never)).toThrow(TypeError);
    expect(() => mixHex('#000000', 'red', 0.5)).toThrow(RangeError);
    for (const f of [() => lngLatOf({} as never), () => mixHex('#000000', 'red', 0.5)]) expect(f).toThrow(/^maplibre-sky: /);
  });
});
