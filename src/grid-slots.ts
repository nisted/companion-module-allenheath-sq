import type { Model } from './mixer/model.js'
import {
	type ChannelRef,
	channelValue,
	channelsOf,
	type MixRef,
	mixHasChannel,
	mixValue,
	parseChannelRef,
	parseMixRef,
	stepChannelRef,
	stepMixRef,
} from './targets.js'
import { LR } from './types.js'

/**
 * Grid slots: channel + mix pairs owned by the module, so the Grid presets can
 * share them between buttons (a rotary that picks the channel and mix, and the
 * fader that drives that level).  Presets can't set custom variables, so the
 * module keeps these itself and publishes them as variables.
 *
 * Since grid.4 a slot's mix can be LR, a mix, a group, an FX send or a matrix,
 * and its channel an input channel, the mix's master, or (for a matrix) one of
 * its sources.  See targets.ts.
 *
 * A slot can follow the desk's selected channel (SEL) over the A&H remote
 * link.  Slots are kept in the connection's config, so they survive restarts.
 */

export interface GridSlot {
	/** An input channel number, 'MASTER', or a matrix source ('LR', 'MIX 3', 'GRP 2') */
	channel: number | string
	/** 'LR', a mix number, 'GRP n', 'FX n' or 'MTX n' */
	mix: number | string
	follow: boolean
}

function defaultSlot(slot: number): GridSlot {
	return { channel: slot, mix: LR, follow: false }
}

/** A slot's mix and channel, read */
export function slotRefs(slot: GridSlot, model: Model): { mix: MixRef; channel: ChannelRef } {
	const mix = parseMixRef(slot.mix, model) ?? { kind: 'lr', n: 1 }
	const parsed = parseChannelRef(slot.channel, model)
	const channel = parsed !== null && mixHasChannel(mix, parsed, model) ? parsed : channelsOf(mix, model)[0]
	return { mix, channel }
}

/** Read stored slots, falling back to defaults for anything missing or broken */
export function readSlots(stored: string | undefined, count: number, model: Model): GridSlot[] {
	let parsed: unknown
	try {
		parsed = JSON.parse(stored ?? '[]')
	} catch (_e) {
		parsed = []
	}
	const list = Array.isArray(parsed) ? (parsed as unknown[]) : []
	const channels = model.inputOutputCounts.inputChannel
	const slots: GridSlot[] = []
	for (let i = 0; i < count; i++) {
		const fallback = defaultSlot(Math.min(i + 1, channels))
		const raw = list[i]
		if (raw === null || typeof raw !== 'object') {
			slots.push(fallback)
			continue
		}
		const { channel, mix, follow } = raw as Record<string, unknown>
		const mixRef = parseMixRef(typeof mix === 'number' || typeof mix === 'string' ? mix : undefined, model)
		const chRef = parseChannelRef(
			typeof channel === 'number' || typeof channel === 'string' ? channel : undefined,
			model,
		)
		const m = mixRef ?? { kind: 'lr' as const, n: 1 }
		const c = chRef !== null && mixHasChannel(m, chRef, model) ? chRef : parseChannelRef(fallback.channel, model)
		slots.push({
			mix: mixValue(m),
			channel: c === null || !mixHasChannel(m, c, model) ? channelValue(channelsOf(m, model)[0]) : channelValue(c),
			follow: follow === true,
		})
	}
	return slots
}

/** Step a slot's channel through its mix's channels, wrapping round */
export function stepSlotChannel(slot: GridSlot, by: number, model: Model): void {
	const { mix, channel } = slotRefs(slot, model)
	slot.channel = channelValue(stepChannelRef(mix, channel, by, model))
}

/**
 * Step a slot's mix through LR, mixes, groups, FX sends, matrices, wrapping
 * round.  If the channel doesn't exist in the new mix (an input channel in a
 * group, say), it moves to the new mix's first channel.
 */
export function stepSlotMix(slot: GridSlot, by: number, model: Model): void {
	const { mix, channel } = slotRefs(slot, model)
	const next = stepMixRef(mix, by, model)
	slot.mix = mixValue(next)
	slot.channel = channelValue(mixHasChannel(next, channel, model) ? channel : channelsOf(next, model)[0])
}

/** A mix as typed or from a variable ('LR', '3', 'Mix 3', 'Aux 3', 'GRP 2', 'FX 1', 'MTX 3'), or null */
export function parseMix(text: string, model: Model): number | string | null {
	const ref = parseMixRef(text, model)
	return ref === null ? null : mixValue(ref)
}

/** A channel as typed or from a variable ('16', 'CH 16', 'MASTER', 'MIX 3'), or null */
export function parseChannel(text: string, model: Model): number | string | null {
	const ref = parseChannelRef(text, model)
	return ref === null ? null : channelValue(ref)
}
