import type { CompanionVariableDefinitions, CompanionVariableValue } from '@companion-module/base'
import { gridLevelNRPN } from './actions/grid-level.js'
import { AHLink, type AHLinkStatus } from './ahlink/link.js'
import { type AHParamId, AHParamIds, AHParams } from './ahlink/params.js'
import { appendFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { getAHCapture, getAHControl, getAHLink, getGridSlots, type Host } from './config.js'
import { type GridSlot, readSlots, slotRefs, stepSlotChannel, stepSlotMix } from './grid-slots.js'
import {
	type MenuHost,
	type MenuSettings,
	type MenuState,
	menuPress,
	menuTurn,
	menuView,
	newMenu,
} from './grid-menu.js'
import type { sqInstance } from './instance.js'
import type { Model } from './mixer/model.js'
import { levelKey, pickupFor } from './pickup.js'
import { channelLabel, channelValue, mixLabel } from './targets.js'
import type { SQVariables } from './variables/manifest.js'

/** How long after the last Grid slot change the slots are saved */
const SaveSlotsMs = 2000
/** How long after names change the action and feedback lists are rebuilt */
const RedefineMs = 1000

/** A processing variable id: `ch16_gain` */
function paramVariableId(channel: number, id: AHParamId): `ch${number}_${string}` {
	return `ch${channel}_${id}`
}

/** A processing value as a variable: switches as on/off */
function paramVariableValue(id: AHParamId, value: number | undefined): CompanionVariableValue {
	if (value === undefined) return ''
	return AHParams[id].kind === 'switch' ? (value ? 'on' : 'off') : value
}

/**
 * SQ Rebel's additions alongside the MIDI connection: the A&H remote link
 * (names, selection, channel processing) and the Grid slots.
 */
export class Rebel {
	readonly #instance: sqInstance
	readonly #model: Model
	#link: AHLink | null = null
	#slots: GridSlot[]
	#published = new Map<string, CompanionVariableValue>()
	#saveTimer: NodeJS.Timeout | undefined
	#redefineTimer: NodeJS.Timeout | undefined
	#recording = false
	/** Each slot's pick menu: where it is, and the items its button last switched on */
	readonly #menus = new Map<number, { state: MenuState; settings: MenuSettings }>()

	/** Called when names change, to rebuild the action and feedback lists */
	onNamesChanged: () => void = () => {
		// set by the instance
	}

	constructor(instance: sqInstance, model: Model) {
		this.#instance = instance
		this.#model = model
		this.#slots = readSlots(instance.config.gridSlotState, getGridSlots(instance.config), model)
	}

	get channels(): number {
		return this.#model.inputOutputCounts.inputChannel
	}

	get mixes(): number {
		return this.#model.inputOutputCounts.mix
	}

	start(host: Host | ''): void {
		if (host === '' || !getAHLink(this.#instance.config)) {
			this.#publish()
			return
		}
		const link = new AHLink(host, (level, message) => {
			this.#instance.log(level, message)
		})
		this.#link = link
		link.capture = (direction, bytes) => {
			if (getAHCapture(this.#instance.config))
				this.#captureLine(
					`${direction === 'out' ? '>>' : '<<'} ${bytes.toString('hex').replace(/(..)/g, '$1 ').trim()}`,
				)
		}
		link.on('status', (status: AHLinkStatus, why: string) => {
			if (status === 'live') this.#instance.log('info', `A&H remote link connected to ${host}:51326`)
			else if (status === 'down') this.#instance.log('info', `A&H remote link down (${why}); retrying`)
			this.#publish()
			this.#instance.checkFeedbacks('ah_switch_on', 'ah_value', 'ah_name', 'ah_selected')
		})
		link.on('changed', (what) => {
			if (what.selection) this.#followSelection()
			if (what.names) this.#redefineSoon()
			if (this.#recording) {
				for (const id of what.params) this.#recordParam(id)
			}
			this.#publish()
			this.#instance.checkFeedbacks('ah_switch_on', 'ah_value', 'ah_name', 'ah_selected')
		})
		link.start()
		this.#publish()
	}

	stop(): void {
		this.#link?.stop()
		this.#link = null
		clearTimeout(this.#redefineTimer)
		if (this.#saveTimer !== undefined) {
			clearTimeout(this.#saveTimer)
			this.#saveSlots()
		}
	}

	// ---- pick menu ----

	#menu(n: number): { state: MenuState; settings: MenuSettings } {
		let menu = this.#menus.get(n)
		if (menu === undefined) {
			menu = {
				state: newMenu(),
				settings: { items: ['channel', 'mix'], alsoShowMix: true, alsoShowChannel: true, alsoShowOther: true },
			}
			this.#menus.set(n, menu)
		}
		return menu
	}

	#menuHost(n: number, slot: GridSlot): MenuHost {
		return {
			model: this.#model,
			slot,
			labels: (s) => this.slotLabels(s),
			channelName: (ch) => this.inputChannelName(ch),
			value: (id, ch) => this.value(id, ch),
			setValue: (id, ch, value) => {
				this.setValue(id, ch, value)
			},
			setSlot: (channel, mix) => {
				this.setSlot(n, channel, mix)
			},
			warn: (message) => {
				this.#instance.log('warn', message)
			},
		}
	}

	/** A pick menu event from a Grid slot's rotary */
	menuEvent(n: number, event: 'left' | 'right' | 'press', settings: MenuSettings): void {
		const slot = this.slot(n)
		if (slot === undefined) return
		const menu = this.#menu(n)
		menu.settings = settings
		if (menu.state.item >= Math.max(1, settings.items.length)) menu.state = newMenu()
		const host = this.#menuHost(n, slot)
		if (event === 'press') menuPress(menu.state, settings, host)
		else menuTurn(menu.state, settings, host, event === 'right' ? 1 : -1)
		this.#publish()
	}

	// ---- capture file ----

	#captureNoted = ''

	/** Where the capture file goes: Companion's config folder if it says, otherwise the home folder */
	capturePath(): string {
		const base = process.env.COMPANION_CONFIG_BASEDIR ?? homedir()
		const name = this.#instance.label.replace(/[^\w.-]+/g, '_')
		return join(base, `ahlink-capture-${name}.txt`)
	}

	#captureLine(line: string): void {
		const path = this.capturePath()
		try {
			appendFileSync(path, `${new Date().toISOString()} ${line}\n`)
			if (this.#captureNoted !== path) {
				this.#captureNoted = path
				this.#instance.log('info', `A&H link capture: writing to ${path}`)
			}
		} catch (e) {
			if (this.#captureNoted !== `failed ${path}`) {
				this.#captureNoted = `failed ${path}`
				this.#instance.log('warn', `A&H link capture: can't write ${path} (${String(e)})`)
			}
		}
	}

	/** A label in the capture file, to match the bytes to what was done */
	captureMark(label: string): void {
		if (!getAHCapture(this.#instance.config)) {
			this.#instance.log(
				'warn',
				"A&H link capture is off, so the mark wasn't written (turn it on on the connection page)",
			)
			return
		}
		this.#captureLine(`---- MARK: ${label}`)
	}

	/** Select an input channel on the desk (over the A&H remote link) */
	select(channel: number): void {
		if (this.#link === null) {
			this.#instance.log('warn', `The A&H remote link is off, so CH ${channel} wasn't selected`)
			return
		}
		this.#link.select(channel)
	}

	setRecording(recording: boolean): void {
		this.#recording = recording
		this.#lastRecorded.clear()
	}

	// ---- names and selection ----

	inputChannelName(channel: number): string | undefined {
		return this.#link?.inputName(channel)
	}

	lrName(): string | undefined {
		return this.#link?.lrName()
	}

	/**
	 * A mix's name.  Not read yet: the desk numbers mix strips by type (aux or
	 * group) and how its mixes are set up isn't known, so which record is
	 * which mix isn't settled.
	 */
	mixName(_mix: number): string | undefined {
		return undefined
	}

	/** The desk's selected input channel, if a channel is selected */
	selectedChannel(): number | null {
		return this.#link?.selectedInput() ?? null
	}

	/** A channel option's value: a number, 'CH 16', or 'sel' for the selected channel */
	resolveChannel(text: string): number | null {
		const t = text.trim()
		if (t.toLowerCase() === 'sel') return this.selectedChannel()
		const n = Number(t.replace(/^ch\s*/i, ''))
		return Number.isInteger(n) && n >= 1 && n <= this.channels ? n : null
	}

	// ---- processing ----

	value(id: AHParamId, channel: number): number | undefined {
		return this.#link?.value(id, channel)
	}

	/** Set a processing value, if changes over the link are allowed */
	setValue(id: AHParamId, channel: number, value: number): void {
		const param = AHParams[id]
		if (!getAHControl(this.#instance.config)) {
			this.#instance.log(
				'warn',
				`${param.label} on CH ${channel} wasn't changed: "Allow changes over the A&H remote link" is off`,
			)
			return
		}
		if (this.#link === null) {
			this.#instance.log('warn', `${param.label} on CH ${channel} wasn't changed: the A&H remote link is off`)
			return
		}
		if (this.#link.set(id, channel, value)) {
			this.#publish()
			this.#instance.checkFeedbacks('ah_switch_on', 'ah_value')
		}
	}

	// ---- Grid slots ----

	slotCount(): number {
		return this.#slots.length
	}

	slot(n: number): GridSlot | undefined {
		return this.#slots[n - 1]
	}

	/** A slot number as typed or from a variable, or null */
	resolveSlot(text: string): number | null {
		const n = Number(text.trim())
		return Number.isInteger(n) && n >= 1 && n <= this.#slots.length ? n : null
	}

	setSlot(n: number, channel: number | string | null, mix: number | string | null): void {
		const slot = this.slot(n)
		if (slot === undefined) return
		const before = this.#slotKey(slot)
		if (mix !== null) slot.mix = mix
		if (channel !== null) slot.channel = channel
		// Keep the channel valid for the mix (an input channel can't be in a group, say)
		slot.channel = channelValue(slotRefs(slot, this.#model).channel)
		this.#slotChanged(before, slot)
	}

	stepSlot(n: number, what: 'channel' | 'mix', by: number): void {
		const slot = this.slot(n)
		if (slot === undefined) return
		const before = this.#slotKey(slot)
		if (what === 'channel') stepSlotChannel(slot, by, this.#model)
		else stepSlotMix(slot, by, this.#model)
		this.#slotChanged(before, slot)
	}

	/** A slot's channel and mix as labels: 'CH 3' / 'Mix 2', 'Master' / 'Group 1' ... */
	slotLabels(slot: GridSlot): { channel: string; mix: string } {
		const { channel, mix } = slotRefs(slot, this.#model)
		const name = channel.kind === 'input' ? this.inputChannelName(channel.n) : undefined
		return {
			channel: name === undefined ? channelLabel(channel) : `${channelLabel(channel)} ${name}`,
			mix: mix.kind === 'lr' ? (this.lrName() ?? 'LR') : mixLabel(mix),
		}
	}

	/** The pickup key of a slot's level, if it has one */
	#slotKey(slot: GridSlot): string | null {
		const nrpn = gridLevelNRPN(this.#instance, this.#model, slot.channel, slot.mix)
		return nrpn === null ? null : levelKey(nrpn)
	}

	followSlot(n: number, follow: 'on' | 'off' | 'toggle'): void {
		const slot = this.slot(n)
		if (slot === undefined) return
		const before = this.#slotKey(slot)
		slot.follow = follow === 'toggle' ? !slot.follow : follow === 'on'
		if (slot.follow) {
			const selected = this.selectedChannel()
			if (selected !== null && this.#takesInputs(slot)) slot.channel = selected
		}
		this.#slotChanged(before, slot)
		this.#instance.checkFeedbacks('grid_slot_following')
	}

	#followSelection(): void {
		const selected = this.selectedChannel()
		if (selected === null) return
		for (const slot of this.#slots) {
			if (slot.follow && slot.channel !== selected && this.#takesInputs(slot)) {
				const before = this.#slotKey(slot)
				slot.channel = selected
				this.#slotChanged(before, slot)
			}
		}
	}

	/** Whether a slot's mix has input channels (not a group or a matrix) */
	#takesInputs(slot: GridSlot): boolean {
		const { mix } = slotRefs(slot, this.#model)
		return mix.kind === 'lr' || mix.kind === 'mix' || mix.kind === 'fxSend'
	}

	/**
	 * A slot moved: a Grid fader latched on what it had is let go (it would
	 * otherwise jump the desk when the slot comes back to it).
	 */
	#slotChanged(before?: string | null, slot?: GridSlot): void {
		if (before !== undefined && before !== null && slot !== undefined && before !== this.#slotKey(slot)) {
			pickupFor(this.#instance).forget(before)
		}
		this.#publish()
		this.#instance.checkFeedbacks('fader_pickup_led')
		clearTimeout(this.#saveTimer)
		this.#saveTimer = setTimeout(() => {
			this.#saveTimer = undefined
			this.#saveSlots()
		}, SaveSlotsMs)
	}

	#saveSlots(): void {
		const state = JSON.stringify(this.#slots)
		if (state === this.#instance.config.gridSlotState) return
		this.#instance.config.gridSlotState = state
		this.#instance.saveConfig(this.#instance.config)
	}

	#redefineSoon(): void {
		clearTimeout(this.#redefineTimer)
		this.#redefineTimer = setTimeout(() => {
			this.onNamesChanged()
		}, RedefineMs)
	}

	// ---- action recorder ----

	readonly #lastRecorded = new Map<string, string>()

	/** Record desk-side processing changes as actions (only while recording) */
	#recordParam(id: AHParamId): void {
		if (this.#link === null) return
		const param = AHParams[id]
		for (let channel = 1; channel <= this.channels; channel++) {
			const value = this.#link.value(id, channel)
			if (value === undefined) continue
			const key = `${id}.${channel}`
			const seen = this.#lastRecorded.get(key)
			const text = String(value)
			this.#lastRecorded.set(key, text)
			if (seen === undefined || seen === text) continue
			this.#instance.recordAction(
				param.kind === 'switch'
					? { actionId: 'ah_switch', options: { channel, what: id, set: value ? 'on' : 'off' } }
					: { actionId: 'ah_value', options: { channel, what: id, operation: 'set', amount: value } },
				`ah:${key}`,
			)
		}
	}

	/** Note every processing value as it is now, so recording only picks up changes from here */
	primeRecorder(): void {
		this.#lastRecorded.clear()
		if (this.#link === null) return
		for (const id of AHParamIds) {
			for (let channel = 1; channel <= this.channels; channel++) {
				const value = this.#link.value(id, channel)
				if (value !== undefined) this.#lastRecorded.set(`${id}.${channel}`, String(value))
			}
		}
	}

	// ---- variables ----

	variableDefinitions(): CompanionVariableDefinitions<SQVariables> {
		const defs: Record<string, { name: string }> = {
			ah_link: { name: 'A&H remote link: status' },
			selected_channel: { name: 'Selected channel on the desk (number)' },
			selected_name: { name: 'Selected channel on the desk: name' },
			lr_name: { name: 'LR: name' },
		}
		for (let channel = 1; channel <= this.channels; channel++) {
			defs[`ch_name_${channel}`] = { name: `CH ${channel}: name` }
			for (const id of AHParamIds) {
				const param = AHParams[id]
				defs[paramVariableId(channel, id)] = {
					name: `CH ${channel}: ${param.label}${param.unit === '' ? '' : ` (${param.unit})`}`,
				}
			}
		}
		for (const id of AHParamIds) {
			const param = AHParams[id]
			defs[`sel_${id}`] = { name: `Selected channel: ${param.label}${param.unit === '' ? '' : ` (${param.unit})`}` }
		}
		for (let n = 1; n <= this.#slots.length; n++) {
			defs[`grid${n}_channel`] = { name: `Grid slot ${n}: channel (a number, MASTER, or a matrix source)` }
			defs[`grid${n}_channel_name`] = { name: `Grid slot ${n}: channel name` }
			defs[`grid${n}_channel_label`] = { name: `Grid slot ${n}: channel, e.g. CH 3 Kick` }
			defs[`grid${n}_mix`] = { name: `Grid slot ${n}: mix (LR, a mix number, GRP n, FX n or MTX n)` }
			defs[`grid${n}_mix_label`] = { name: `Grid slot ${n}: mix, e.g. Mix 3` }
			defs[`grid${n}_follow`] = { name: `Grid slot ${n}: follows the desk's selected channel` }
			defs[`grid${n}_level`] = { name: `Grid slot ${n}: desk level in dB (-inf when off)` }
			defs[`grid${n}_menu_line1`] = { name: `Grid slot ${n}: pick menu, top line` }
			defs[`grid${n}_menu_line2`] = { name: `Grid slot ${n}: pick menu, bottom line` }
			defs[`grid${n}_menu_highlight`] = { name: `Grid slot ${n}: pick menu, highlighted line (0, 1 or 2)` }
			defs[`grid${n}_menu_adjusting`] = { name: `Grid slot ${n}: pick menu, the rotary is changing a value` }
		}
		return defs as unknown as CompanionVariableDefinitions<SQVariables>
	}

	/** Send the variables that changed since last time */
	#publish(): void {
		const values = new Map<string, CompanionVariableValue>()
		const link = this.#link
		values.set('ah_link', link === null ? 'off' : link.status)
		const selected = this.selectedChannel()
		values.set('selected_channel', selected ?? '')
		values.set('selected_name', selected === null ? '' : (this.inputChannelName(selected) ?? `CH ${selected}`))
		values.set('lr_name', this.lrName() ?? 'LR')
		for (let channel = 1; channel <= this.channels; channel++) {
			values.set(`ch_name_${channel}`, this.inputChannelName(channel) ?? `CH ${channel}`)
			for (const id of AHParamIds) {
				values.set(paramVariableId(channel, id), paramVariableValue(id, link?.value(id, channel)))
			}
		}
		for (const id of AHParamIds) {
			values.set(`sel_${id}`, selected === null ? '' : paramVariableValue(id, link?.value(id, selected)))
		}
		this.#slots.forEach((slot, i) => {
			const n = i + 1
			const { channel } = slotRefs(slot, this.#model)
			const name = channel.kind === 'input' ? this.inputChannelName(channel.n) : undefined
			const labels = this.slotLabels(slot)
			values.set(`grid${n}_channel`, slot.channel)
			values.set(`grid${n}_channel_name`, name ?? '')
			values.set(`grid${n}_channel_label`, labels.channel)
			values.set(`grid${n}_mix`, slot.mix)
			values.set(`grid${n}_mix_label`, labels.mix)
			values.set(`grid${n}_follow`, slot.follow)
			const menu = this.#menu(n)
			const view = menuView(menu.state, menu.settings, this.#menuHost(n, slot))
			values.set(`grid${n}_menu_line1`, view.line1)
			values.set(`grid${n}_menu_line2`, view.line2)
			values.set(`grid${n}_menu_highlight`, view.highlight)
			values.set(`grid${n}_menu_adjusting`, view.adjusting)
		})
		this.#slotLevels(values)

		this.#send(values)
	}

	#send(values: Map<string, CompanionVariableValue>): void {
		const changed: Record<string, CompanionVariableValue> = {}
		let any = false
		for (const [id, value] of values) {
			if (this.#published.get(id) === value) continue
			this.#published.set(id, value)
			changed[id] = value
			any = true
		}
		if (any) this.#instance.setVariableValues(changed as unknown as Partial<SQVariables>)
	}

	/** Each slot's desk level, from the level variable of its channel and mix */
	#slotLevels(values: Map<string, CompanionVariableValue>): void {
		this.#slots.forEach((slot, i) => {
			const nrpn = gridLevelNRPN(this.#instance, this.#model, slot.channel, slot.mix)
			const level = nrpn === null ? undefined : pickupFor(this.#instance).deskLevel(levelKey(nrpn))
			values.set(`grid${i + 1}_level`, level ?? '')
		})
	}

	/** Send the slot levels that changed (called whenever the desk reports a level) */
	publishSlotLevels(): void {
		const values = new Map<string, CompanionVariableValue>()
		this.#slotLevels(values)
		this.#send(values)
	}

	/** Send every variable again (after the definitions are set) */
	publishAll(): void {
		this.#published.clear()
		this.#publish()
	}
}
