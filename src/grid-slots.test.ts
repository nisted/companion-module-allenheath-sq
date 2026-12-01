import { describe, expect, test } from 'vitest'
import { parseChannel, parseMix, readSlots, stepSlotChannel, stepSlotMix } from './grid-slots.js'
import { Model } from './mixer/model.js'
import { allMixes, channelsOf, levelNRPNFor, parseChannelRef, parseMixRef } from './targets.js'

const model = new Model('SQ5')

describe('Grid slots', () => {
	test('channels step through the inputs and the master, wrapping round', () => {
		const slot = { channel: 48, mix: 'LR', follow: false }
		stepSlotChannel(slot, 1, model)
		expect(slot.channel).toBe('MASTER')
		stepSlotChannel(slot, 1, model)
		expect(slot.channel).toBe(1)
		stepSlotChannel(slot, -1, model)
		expect(slot.channel).toBe('MASTER')
	})

	test('mixes step through LR, mixes, groups, FX sends and matrices', () => {
		const slot = { channel: 5, mix: 12 as number | string, follow: false }
		stepSlotMix(slot, 1, model)
		// An input channel has no level in a group: the slot moves to the group's master
		expect(slot).toEqual({ channel: 'MASTER', mix: 'GRP 1', follow: false })
		const lastMatrix = { channel: 'LR' as number | string, mix: 'MTX 3', follow: false }
		stepSlotMix(lastMatrix, 1, model)
		expect(lastMatrix.mix).toBe('LR')
		expect(lastMatrix.channel).toBe(1)
	})

	test('typed values', () => {
		expect(parseChannel('CH 16', model)).toBe(16)
		expect(parseChannel('49', model)).toBeNull()
		expect(parseChannel('master', model)).toBe('MASTER')
		expect(parseChannel('Mix 3', model)).toBe('MIX 3')
		expect(parseMix('lr', model)).toBe('LR')
		expect(parseMix('Aux 3', model)).toBe(3)
		expect(parseMix('13', model)).toBeNull()
		expect(parseMix('grp 2', model)).toBe('GRP 2')
		expect(parseMix('FX 4', model)).toBe('FX 4')
		expect(parseMix('Matrix 3', model)).toBe('MTX 3')
	})

	test('stored slots, with defaults for anything missing or broken', () => {
		expect(readSlots('[{"channel":5,"mix":2,"follow":true},{"channel":99}]', 3, model)).toEqual([
			{ channel: 5, mix: 2, follow: true },
			{ channel: 2, mix: 'LR', follow: false },
			{ channel: 3, mix: 'LR', follow: false },
		])
		expect(readSlots('not json', 1, model)).toEqual([{ channel: 1, mix: 'LR', follow: false }])
		expect(readSlots('[{"channel":"MASTER","mix":"GRP 4"}]', 1, model)).toEqual([
			{ channel: 'MASTER', mix: 'GRP 4', follow: false },
		])
	})
})

describe('Targets', () => {
	test('every mix and every channel in it has a level NRPN', () => {
		for (const mix of allMixes(model)) {
			for (const channel of channelsOf(mix, model)) {
				expect(typeof levelNRPNFor(model, channel, mix)).toBe('number')
			}
		}
	})

	test('an input channel has no level in a group or a matrix', () => {
		const input = parseChannelRef(1, model)!
		expect(typeof levelNRPNFor(model, input, parseMixRef('GRP 1', model)!)).toBe('string')
		expect(typeof levelNRPNFor(model, input, parseMixRef('MTX 1', model)!)).toBe('string')
	})

	test('masters use the output levels', () => {
		const master = parseChannelRef('MASTER', model)!
		// LR master: 0x4F 0x00 in the SQ MIDI protocol
		expect(levelNRPNFor(model, master, parseMixRef('LR', model)!)).toBe((0x4f << 7) | 0x00)
	})
})
