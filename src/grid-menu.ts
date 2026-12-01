import { type AHParamId, AHParams } from './ahlink/params.js'
import { type GridSlot, slotRefs } from './grid-slots.js'
import type { Model } from './mixer/model.js'
import {
	type ChannelRef,
	channelLabel,
	channelValue,
	channelsOf,
	type MixRef,
	mixHasChannel,
	mixLabel,
	mixValue,
	stepChannelRef,
	stepMixRef,
} from './targets.js'

/**
 * The pick menu (Nige, 30 Nov): one rotary that rolls round whichever items
 * its button switches on (channel, mix, and the A&H link's input processing),
 * pressing into one to change it.  One button step: the module keeps where
 * each Grid slot's menu is, and publishes what to show as variables.
 *
 *   top level   rotate: next/previous item; press: go into it
 *   channel/mix rotate: next/previous candidate; press: make it the slot's
 *               channel or mix and go back to the top level
 *   processing  rotate: through the item's title and options (e.g. HPF:
 *               title, on/off, frequency); press on/off toggles it; press a
 *               value and the rotary changes it (press again to stop);
 *               press the title to go back to the top level
 */

export type MenuItemId =
	| 'channel'
	| 'mix'
	| 'gain'
	| 'phantom'
	| 'pad'
	| 'trim'
	| 'polarity'
	| 'hpf'
	| 'gate'
	| 'comp'
	| 'peq'
	| 'delay'
	| 'insert'
	| 'pafl'

export const MenuItemIds: MenuItemId[] = [
	'channel',
	'mix',
	'gain',
	'phantom',
	'pad',
	'trim',
	'polarity',
	'hpf',
	'gate',
	'comp',
	'peq',
	'delay',
	'insert',
	'pafl',
]

/** Each processing item's title and options (an on/off switch and/or a value) */
const ProcessingItems: Record<Exclude<MenuItemId, 'channel' | 'mix'>, { title: string; params: AHParamId[] }> = {
	gain: { title: 'GAIN', params: ['gain'] },
	phantom: { title: '48V', params: ['phantom'] },
	pad: { title: 'PAD', params: ['pad'] },
	trim: { title: 'TRIM', params: ['trim'] },
	polarity: { title: 'POLARITY', params: ['polarity'] },
	hpf: { title: 'HPF', params: ['hpf', 'hpfFreq'] },
	gate: { title: 'GATE', params: ['gate'] },
	comp: { title: 'COMP', params: ['comp'] },
	peq: { title: 'PEQ', params: ['peq'] },
	delay: { title: 'DELAY', params: ['delay', 'delayTime'] },
	insert: { title: 'INSERT', params: ['insert'] },
	pafl: { title: 'PAFL', params: ['pafl'] },
}

export const MenuItemLabels: Record<MenuItemId, string> = {
	channel: 'Channel',
	mix: 'Mix',
	gain: 'Preamp gain',
	phantom: '48V phantom power',
	pad: 'Pad',
	trim: 'Trim',
	polarity: 'Polarity',
	hpf: 'HPF (on/off and frequency)',
	gate: 'Gate (on/off)',
	comp: 'Compressor (on/off)',
	peq: 'PEQ (on/off)',
	delay: 'Delay (on/off and time)',
	insert: 'Insert (on/off)',
	pafl: 'PAFL',
}

/** Where a slot's menu is */
export interface MenuState {
	/** The top-level item focused */
	item: number
	/** Inside the item */
	inside: boolean
	/** Inside a processing item: 0 = title, 1.. = its options */
	option: number
	/** Turning changes a value */
	adjusting: boolean
	/** Channel/mix: the candidate being rolled to */
	candidateMix: MixRef | null
	candidateChannel: ChannelRef | null
}

export function newMenu(): MenuState {
	return { item: 0, inside: false, option: 0, adjusting: false, candidateMix: null, candidateChannel: null }
}

/** What the menu's button shows: two lines, and which one is highlighted (0 none, 1 or 2) */
interface MenuView {
	line1: string
	line2: string
	highlight: 0 | 1 | 2
	/** Highlighted line is being adjusted (shown in a different colour) */
	adjusting: boolean
}

export interface MenuSettings {
	items: MenuItemId[]
	alsoShowMix: boolean
	alsoShowChannel: boolean
	alsoShowOther: boolean
}

/** What the menu needs from the rest of the module */
export interface MenuHost {
	model: Model
	slot: GridSlot
	labels: (slot: GridSlot) => { channel: string; mix: string }
	channelName: (n: number) => string | undefined
	value: (id: AHParamId, channel: number) => number | undefined
	setValue: (id: AHParamId, channel: number, value: number) => void
	setSlot: (channel: number | string, mix: number | string) => void
	warn: (message: string) => void
}

function paramText(id: AHParamId, value: number | undefined): string {
	const p = AHParams[id]
	if (value === undefined) return '?'
	if (p.kind === 'switch') return value ? 'ON' : 'OFF'
	return `${value}${p.unit === '' ? '' : ` ${p.unit}`}`
}

function shortParam(id: AHParamId): string {
	const p = AHParams[id]
	if (p.kind === 'switch') return 'ON/OFF'
	if (p.unit === 'Hz') return 'FREQ'
	if (p.unit === 'ms') return 'TIME'
	return 'LEVEL'
}

/** The slot's input channel, if it is one (processing needs one) */
function inputOf(host: MenuHost): number | null {
	const { channel } = slotRefs(host.slot, host.model)
	return channel.kind === 'input' ? channel.n : null
}

function itemOf(menu: MenuState, settings: MenuSettings): MenuItemId {
	const items = settings.items.length > 0 ? settings.items : (['channel', 'mix'] as MenuItemId[])
	return items[Math.min(menu.item, items.length - 1)]
}

/** Turn the rotary: by +1 (right) or -1 (left) */
export function menuTurn(menu: MenuState, settings: MenuSettings, host: MenuHost, by: number): void {
	const items = settings.items.length > 0 ? settings.items : (['channel', 'mix'] as MenuItemId[])
	if (!menu.inside) {
		menu.item = (((menu.item + by) % items.length) + items.length) % items.length
		return
	}
	const item = itemOf(menu, settings)
	const { mix, channel } = slotRefs(host.slot, host.model)
	if (item === 'mix') {
		menu.candidateMix = stepMixRef(menu.candidateMix ?? mix, by, host.model)
		return
	}
	if (item === 'channel') {
		menu.candidateChannel = stepChannelRef(mix, menu.candidateChannel ?? channel, by, host.model)
		return
	}
	const { params } = ProcessingItems[item]
	if (menu.adjusting) {
		const id = params[menu.option - 1]
		const ch = inputOf(host)
		if (ch === null) return
		const now = host.value(id, ch)
		if (now === undefined) {
			host.warn(`${AHParams[id].label} on CH ${ch} isn't known yet, so it can't be changed`)
			return
		}
		host.setValue(id, ch, now + by * AHParams[id].step)
		return
	}
	const count = params.length + 1
	menu.option = (((menu.option + by) % count) + count) % count
}

/** Press the rotary */
export function menuPress(menu: MenuState, settings: MenuSettings, host: MenuHost): void {
	if (!menu.inside) {
		menu.inside = true
		menu.option = 0
		menu.adjusting = false
		menu.candidateMix = null
		menu.candidateChannel = null
		return
	}
	const item = itemOf(menu, settings)
	if (item === 'mix' || item === 'channel') {
		const { mix, channel } = slotRefs(host.slot, host.model)
		if (item === 'mix' && menu.candidateMix !== null) {
			const next = menu.candidateMix
			const ch = mixHasChannel(next, channel, host.model) ? channel : channelsOf(next, host.model)[0]
			host.setSlot(channelValue(ch), mixValue(next))
		}
		if (item === 'channel' && menu.candidateChannel !== null) {
			host.setSlot(channelValue(menu.candidateChannel), mixValue(mix))
		}
		menu.inside = false
		menu.candidateMix = null
		menu.candidateChannel = null
		return
	}
	const { params } = ProcessingItems[item]
	if (menu.option === 0) {
		menu.inside = false
		menu.adjusting = false
		return
	}
	const id = params[menu.option - 1]
	if (AHParams[id].kind === 'number') {
		menu.adjusting = !menu.adjusting
		return
	}
	const ch = inputOf(host)
	if (ch === null) {
		host.warn(`${AHParams[id].label}: the slot isn't on an input channel, so there's nothing to switch`)
		return
	}
	const now = host.value(id, ch)
	host.setValue(id, ch, now !== undefined && now !== 0 ? 0 : 1)
}

/** What the button shows */
export function menuView(menu: MenuState, settings: MenuSettings, host: MenuHost): MenuView {
	const { channel: channelText, mix: mixText } = host.labels(host.slot)
	const item = itemOf(menu, settings)
	const both = settings.items.includes('channel') && settings.items.includes('mix')

	if (item === 'channel' || item === 'mix') {
		const candidate =
			item === 'mix'
				? menu.inside && menu.candidateMix !== null
					? mixLabel(menu.candidateMix)
					: mixText
				: menu.inside && menu.candidateChannel !== null
					? candidateChannelText(menu.candidateChannel, host)
					: channelText
		const other = item === 'mix' ? channelText : mixText
		const showOther = both && (item === 'mix' ? settings.alsoShowChannel : settings.alsoShowMix)
		if (menu.inside) {
			return { line1: candidate, line2: showOther ? other : '', highlight: 1, adjusting: true }
		}
		if (both) {
			// Out of the selection: where it is (channel over mix), the focused one highlighted
			return { line1: channelText, line2: mixText, highlight: item === 'channel' ? 1 : 2, adjusting: false }
		}
		return { line1: candidate, line2: '', highlight: 1, adjusting: false }
	}

	const { title, params } = ProcessingItems[item]
	const ch = inputOf(host)
	const values = params.map((id) => (ch === null ? 'n/a' : paramText(id, host.value(id, ch))))
	if (!menu.inside) {
		return { line1: title, line2: values.join(' '), highlight: 1, adjusting: false }
	}
	if (menu.option === 0) {
		return { line1: title, line2: settings.alsoShowOther ? values.join(' ') : '', highlight: 1, adjusting: false }
	}
	const i = menu.option - 1
	const line1 = `${shortParam(params[i])} ${values[i]}`
	const others = values.filter((_, j) => j !== i).join(' ')
	return {
		line1,
		line2: settings.alsoShowOther && others !== '' ? others : title,
		highlight: 1,
		adjusting: menu.adjusting,
	}
}

function candidateChannelText(ch: ChannelRef, host: MenuHost): string {
	if (ch.kind !== 'input') return channelLabel(ch)
	const name = host.channelName(ch.n)
	return name === undefined ? channelLabel(ch) : `${channelLabel(ch)} ${name}`
}
