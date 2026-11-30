import { describe, expect, test } from 'vitest'
import { levelFromNRPNData, nrpnDataFromLevel } from './level.js'

describe('Audio Taper: level and fader position agree both ways', () => {
	test.for([
		[-5, 79],
		[-3.8, 80],
		[-3, 84],
		[-1, 94],
		[-0.2, 98],
		[0, 99],
	] satisfies [number, number][])('$0 dB is position $1', ([db, position]) => {
		const [vc, vf] = nrpnDataFromLevel(db, 'AudioTaper')
		expect(vc + vf / 100).toBeCloseTo(position, 5)
	})

	test('every position 1-127 converts to dB and back to within one step', () => {
		for (let position = 1; position <= 127; position++) {
			const level = levelFromNRPNData(position, 0, 'AudioTaper')
			if (level === '-inf') continue
			const [vc, vf] = nrpnDataFromLevel(level, 'AudioTaper')
			expect(Math.abs(vc + vf / 100 - position), `position ${position} (${level} dB)`).toBeLessThan(1)
		}
	})
})
