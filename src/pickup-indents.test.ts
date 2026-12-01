import { describe, expect, test } from 'vitest'
import { defaultLook } from './led-look.js'
import { levelToPosition, pickupFor } from './pickup.js'
import type { sqInstance } from './instance.js'

/** A stand-in connection: just the level variables and the calls the pickup makes */
function fakeInstance(levels: Record<string, number | '-inf'>): sqInstance {
	return {
		getVariableValue: (id: string) => levels[id.replace(/^level_/, '')],
		checkFeedbacks: () => undefined,
	} as unknown as sqInstance
}

const look = defaultLook({ effect: 'solid', colours: [0, 0, 0, 0], rateMs: 250, underneath: false })
const indents = (dbs: number[], hold = 3, snap = 2) => ({
	indents: dbs.map((db, i) => ({ db, look, returnTo: i === 0 })),
	snapSteps: snap,
	holdSteps: hold,
})

describe('Rotary level with indents', () => {
	test('stops on an indent, then needs the hold steps to push past', () => {
		const levels: Record<string, number | '-inf'> = { '64.0': -1 }
		const instance = fakeInstance(levels)
		const pickup = pickupFor(instance)
		pickup.setIndents('64.0', indents([0], 3))

		// From -1 dB, five fader steps up would pass 0 dB: it stops on 0
		expect(pickup.turn('64.0', 5)).toBe(0)
		levels['64.0'] = 0
		// Three steps pushing against it: stays
		expect(pickup.turn('64.0', 1)).toBe(0)
		expect(pickup.turn('64.0', 1)).toBe(0)
		expect(pickup.turn('64.0', 1)).toBe(0)
		// The fourth moves off
		const off = pickup.turn('64.0', 1)
		expect(off).not.toBe(0)
		expect(typeof off === 'number' && off > 0).toBe(true)
		pickup.destroy()
	})

	test('without indents, one step is one fader step', () => {
		const levels: Record<string, number | '-inf'> = { '64.1': -10 }
		const pickup = pickupFor(fakeInstance(levels))
		const next = pickup.turn('64.1', 1)
		expect(next).not.toBeNull()
		expect(levelToPosition(next!) - levelToPosition(-10)).toBeCloseTo(1, 0)
		pickup.destroy()
	})

	test('an unknown desk level gives null', () => {
		const pickup = pickupFor(fakeInstance({}))
		expect(pickup.turn('64.2', 1)).toBeNull()
		pickup.destroy()
	})
})

describe('Grid fader snap', () => {
	test('inside the snap zone sends exactly the indent level', () => {
		const pickup = pickupFor(fakeInstance({ '64.3': 0 }))
		pickup.setIndents('64.3', indents([0], 3, 2))
		const zero = levelToPosition(0)
		expect(pickup.snap('64.3', zero + 1.5)).toBe(0)
		expect(pickup.snap('64.3', zero - 2)).toBe(0)
		expect(pickup.snap('64.3', zero + 3)).toBeNull()
		pickup.destroy()
	})

	test('the LED knows when the desk sits on an indent', () => {
		const levels: Record<string, number | '-inf'> = { '64.4': -5 }
		const pickup = pickupFor(fakeInstance(levels))
		pickup.setIndents('64.4', indents([5, 0, -5]))
		expect(pickup.onIndent('64.4')?.index).toBe(2)
		levels['64.4'] = -4
		expect(pickup.onIndent('64.4')).toBeNull()
		pickup.destroy()
	})
})
