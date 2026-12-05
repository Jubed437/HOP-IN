import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { swapRoute } from './routeSwap.ts';

describe('swapRoute', () => {
  it('reverses city ride locations without losing coordinates or metadata', () => {
    const pickup = {
      address: 'Marathahalli, Bengaluru',
      city: 'Bengaluru',
      postal_code: '560037',
      lat: 12.956,
      lng: 77.701,
    };
    const dropoff = {
      address: 'Bus Stand, Kadapa',
      city: 'Kadapa',
      postal_code: '516001',
      lat: 14.467,
      lng: 78.824,
    };

    const [nextPickup, nextDropoff] = swapRoute(pickup, dropoff);

    assert.strictEqual(nextPickup, dropoff);
    assert.strictEqual(nextDropoff, pickup);
    assert.deepEqual(nextPickup, dropoff);
    assert.deepEqual(nextDropoff, pickup);
  });

  it('reverses intercity search and publish route values', () => {
    const [fromCity, toCity] = swapRoute('Bengaluru', 'Kadapa');
    const [originAddress, destinationAddress] = swapRoute('Tin Factory', 'Bus Stand');

    assert.equal(fromCity, 'Kadapa');
    assert.equal(toCity, 'Bengaluru');
    assert.equal(originAddress, 'Bus Stand');
    assert.equal(destinationAddress, 'Tin Factory');
  });

  it('restores the original direction when swapped twice', () => {
    const route = ['Bengaluru', 'Kadapa'];
    const [reverseFrom, reverseTo] = swapRoute(route[0], route[1]);
    const [restoredFrom, restoredTo] = swapRoute(reverseFrom, reverseTo);

    assert.deepEqual([restoredFrom, restoredTo], route);
  });
});
