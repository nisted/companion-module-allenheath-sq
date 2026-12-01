import type { DropdownChoice, JsonValue } from '@companion-module/base'
import type { Model } from './mixer/model.js'
import type { NRPN } from './mixer/nrpn/nrpn.js'
import { OutputLevelNRPNCalculator } from './mixer/nrpn/output.js'
import { LevelNRPNCalculator } from './mixer/nrpn/source-to-sink.js'
import { LR, LRStrip } from './types.js'
import { zeroIndexedNumber } from './utils/indexed.js'

/**
 * What a Grid fader, rotary or slot can control: a "mix" (where the level
 * goes) and a "channel" (whose level in it).
 *
 * Mixes:    LR, a mix (a plain number, as before grid.4), a group ('GRP 3'),
 *           an FX send ('FX 2') or a matrix ('MTX 1').
 * Channels: an input channel (a plain number), 'MASTER' (the mix's own
 *           master), or for a matrix its sources: 'LR', 'MIX 3', 'GRP 2'.
 *
 * Input channels have no level in a group (only an assign), so a group's only
 * channel is its master, the group fader (its level into LR).
 */

type MixKind = 'lr' | 'mix' | 'group' | 'fxSend' | 'matrix'
export interface MixRef {
	kind: MixKind
	/** 1-based; 1 for LR */
	n: number
}

export type ChannelRef =
	| { kind: 'input'; n: number }
	| { kind: 'master' }
	| { kind: 'lr' }
	| { kind: 'mix'; n: number }
	| { kind: 'group'; n: number }

export const Master = 'MASTER'

const MixPrefix: Record<Exclude<MixKind, 'lr' | 'mix'>, string> = { group: 'GRP', fxSend: 'FX', matrix: 'MTX' }
const MixLongName: Record<MixKind, string> = {
	lr: 'LR',
	mix: 'Mix',
	group: 'Group',
	fxSend: 'FX Send',
	matrix: 'Matrix',
}

function text(value: JsonValue | undefined): string {
	if (value === undefined || value === null) return ''
	return (typeof value === 'object' ? JSON.stringify(value) : String(value)).trim()
}

function counts(model: Model): Record<MixKind, number> {
	const c = model.inputOutputCounts
	return { lr: 1, mix: c.mix, group: c.group, fxSend: c.fxSend, matrix: c.matrix }
}

/** A mix as stored, shown in variables and lists: 'LR', 3, 'GRP 2', 'FX 1', 'MTX 3' */
export function mixValue(mix: MixRef): number | string {
	if (mix.kind === 'lr') return LR
	if (mix.kind === 'mix') return mix.n
	return `${MixPrefix[mix.kind]} ${mix.n}`
}

/** A mix's label: 'LR', 'Mix 3', 'Group 2' ... */
export function mixLabel(mix: MixRef): string {
	return mix.kind === 'lr' ? 'LR' : `${MixLongName[mix.kind]} ${mix.n}`
}

/** A mix from a list value, typed text or a variable, or null */
export function parseMixRef(value: JsonValue | undefined, model: Model): MixRef | null {
	const t = text(value)
	if (t === '') return null
	if (t.toUpperCase() === LR) return { kind: 'lr', n: 1 }
	const m = /^(mix|aux|grp|group|fx|fx\s*send|fxsend|mtx|matrix)?\s*(\d+)$/i.exec(t)
	if (m === null) return null
	const n = Number(m[2])
	const word = (m[1] ?? 'mix').toLowerCase().replace(/\s+/g, '')
	const kind: MixKind =
		word === 'grp' || word === 'group'
			? 'group'
			: word.startsWith('fx')
				? 'fxSend'
				: word === 'mtx' || word === 'matrix'
					? 'matrix'
					: 'mix'
	return n >= 1 && n <= counts(model)[kind] ? { kind, n } : null
}

/** Every mix, in stepping order: LR, mixes, groups, FX sends, matrices */
export function allMixes(model: Model): MixRef[] {
	const c = counts(model)
	const list: MixRef[] = [{ kind: 'lr', n: 1 }]
	for (const kind of ['mix', 'group', 'fxSend', 'matrix'] as const) {
		for (let n = 1; n <= c[kind]; n++) list.push({ kind, n })
	}
	return list
}

/** A channel as stored: an input number, 'MASTER', 'LR', 'MIX 3', 'GRP 2' */
export function channelValue(ch: ChannelRef): number | string {
	switch (ch.kind) {
		case 'input':
			return ch.n
		case 'master':
			return Master
		case 'lr':
			return LR
		case 'mix':
			return `MIX ${ch.n}`
		case 'group':
			return `GRP ${ch.n}`
	}
}

/** A channel's label: 'CH 3', 'Master', 'LR', 'Mix 3', 'Group 2' */
export function channelLabel(ch: ChannelRef): string {
	switch (ch.kind) {
		case 'input':
			return `CH ${ch.n}`
		case 'master':
			return 'Master'
		case 'lr':
			return 'LR'
		case 'mix':
			return `Mix ${ch.n}`
		case 'group':
			return `Group ${ch.n}`
	}
}

/** A channel from a list value, typed text or a variable, or null (not checked against a mix) */
export function parseChannelRef(value: JsonValue | undefined, model: Model): ChannelRef | null {
	const t = text(value)
	if (t === '') return null
	const c = model.inputOutputCounts
	if (/^master$/i.test(t)) return { kind: 'master' }
	if (t.toUpperCase() === LR) return { kind: 'lr' }
	const src = /^(mix|aux|grp|group)\s*(\d+)$/i.exec(t)
	if (src !== null) {
		const n = Number(src[2])
		const isGroup = /^g/i.test(src[1])
		if (n < 1 || n > (isGroup ? c.group : c.mix)) return null
		return isGroup ? { kind: 'group', n } : { kind: 'mix', n }
	}
	const n = Number(t.replace(/^ch\s*/i, ''))
	return Number.isInteger(n) && n >= 1 && n <= c.inputChannel ? { kind: 'input', n } : null
}

/** The channels a mix has, in stepping order (the master between the last and the first) */
export function channelsOf(mix: MixRef, model: Model): ChannelRef[] {
	const c = model.inputOutputCounts
	if (mix.kind === 'group') return [{ kind: 'master' }]
	if (mix.kind === 'matrix') {
		const list: ChannelRef[] = [{ kind: 'lr' }]
		for (let n = 1; n <= c.mix; n++) list.push({ kind: 'mix', n })
		for (let n = 1; n <= c.group; n++) list.push({ kind: 'group', n })
		list.push({ kind: 'master' })
		return list
	}
	const list: ChannelRef[] = []
	for (let n = 1; n <= c.inputChannel; n++) list.push({ kind: 'input', n })
	list.push({ kind: 'master' })
	return list
}

function sameChannel(a: ChannelRef, b: ChannelRef): boolean {
	return channelValue(a) === channelValue(b)
}

/** Whether a mix has a channel */
export function mixHasChannel(mix: MixRef, ch: ChannelRef, model: Model): boolean {
	return channelsOf(mix, model).some((c) => sameChannel(c, ch))
}

/** Step through a list, wrapping round */
function stepIn<T>(list: T[], index: number, by: number): T {
	const len = list.length
	return list[(((index + by) % len) + len) % len]
}

/** Step a mix by `by` through LR, mixes, groups, FX sends, matrices */
export function stepMixRef(mix: MixRef, by: number, model: Model): MixRef {
	const list = allMixes(model)
	const i = list.findIndex((m) => m.kind === mix.kind && m.n === mix.n)
	return stepIn(list, Math.max(0, i), by)
}

/** Step a channel by `by` through a mix's channels */
export function stepChannelRef(mix: MixRef, ch: ChannelRef, by: number, model: Model): ChannelRef {
	const list = channelsOf(mix, model)
	const i = list.findIndex((c) => sameChannel(c, ch))
	return i < 0 ? list[0] : stepIn(list, i, by)
}

/**
 * The level NRPN of a channel in a mix, or a reason it has none.
 */
export function levelNRPNFor(model: Model, ch: ChannelRef, mix: MixRef): NRPN<'level'> | string {
	const z = (n: number) => zeroIndexedNumber(n - 1)
	if (!mixHasChannel(mix, ch, model)) return `${channelLabel(ch)} has no level in ${mixLabel(mix)}`
	if (ch.kind === 'master') {
		switch (mix.kind) {
			case 'lr':
				return OutputLevelNRPNCalculator.get(model, 'lr').calculate(z(1))
			case 'mix':
				return OutputLevelNRPNCalculator.get(model, 'mix').calculate(z(mix.n))
			case 'fxSend':
				return OutputLevelNRPNCalculator.get(model, 'fxSend').calculate(z(mix.n))
			case 'matrix':
				return OutputLevelNRPNCalculator.get(model, 'matrix').calculate(z(mix.n))
			case 'group':
				// The group fader: the group's level into LR
				return LevelNRPNCalculator.get(model, ['group', 'lr']).calculate(z(mix.n), LRStrip)
		}
	}
	if (mix.kind === 'matrix') {
		switch (ch.kind) {
			case 'lr':
				return LevelNRPNCalculator.get(model, ['lr', 'matrix']).calculate(LRStrip, z(mix.n))
			case 'mix':
				return LevelNRPNCalculator.get(model, ['mix', 'matrix']).calculate(z(ch.n), z(mix.n))
			case 'group':
				return LevelNRPNCalculator.get(model, ['group', 'matrix']).calculate(z(ch.n), z(mix.n))
			default:
				return `${channelLabel(ch)} has no level in ${mixLabel(mix)}`
		}
	}
	if (ch.kind !== 'input') return `${channelLabel(ch)} has no level in ${mixLabel(mix)}`
	switch (mix.kind) {
		case 'lr':
			return LevelNRPNCalculator.get(model, ['inputChannel', 'lr']).calculate(z(ch.n), LRStrip)
		case 'mix':
			return LevelNRPNCalculator.get(model, ['inputChannel', 'mix']).calculate(z(ch.n), z(mix.n))
		case 'fxSend':
			return LevelNRPNCalculator.get(model, ['inputChannel', 'fxSend']).calculate(z(ch.n), z(mix.n))
		default:
			return `${channelLabel(ch)} has no level in ${mixLabel(mix)}`
	}
}

/** The mix list for dropdowns (names added by the caller) */
export function mixChoices(model: Model): DropdownChoice[] {
	return allMixes(model).map((m) => ({ id: mixValue(m), label: mixLabel(m) }))
}

/** The extra channel choices after the input channels: masters and matrix sources */
export function extraChannelChoices(model: Model): DropdownChoice[] {
	const c = model.inputOutputCounts
	const list: DropdownChoice[] = [{ id: Master, label: "Master (the mix's own fader)" }]
	list.push({ id: LR, label: 'LR (matrix source)' })
	for (let n = 1; n <= c.mix; n++) list.push({ id: `MIX ${n}`, label: `Mix ${n} (matrix source)` })
	for (let n = 1; n <= c.group; n++) list.push({ id: `GRP ${n}`, label: `Group ${n} (matrix source)` })
	return list
}
