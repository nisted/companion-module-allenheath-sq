import type { CompanionActionDefinitions, JsonValue, SomeCompanionActionInputField } from '@companion-module/base'
import { MenuItemIds, MenuItemLabels, type MenuItemId, type MenuSettings } from '../grid-menu.js'
import { indentOptions, readIndents } from '../indents.js'
import type { sqInstance } from '../instance.js'
import { parseNumber } from '../led-look.js'
import type { Mixer } from '../mixer/mixer.js'
import { AssignNRPNCalculator } from '../mixer/nrpn/source-to-sink.js'
import { dbLevel, levelKey, pickupFor } from '../pickup.js'
import { type ChannelRef, type MixRef, parseChannelRef, parseMixRef } from '../targets.js'
import { LRStrip, MuteOperation } from '../types.js'
import { zeroIndexedNumber } from '../utils/indexed.js'
import {
	gridInputChannelOption,
	gridLevelNRPN,
	gridMixOption,
	gridSlotChoiceOption,
	onlyWithoutSlot,
	optionText,
	slotOrFields,
} from './grid-level.js'
import { Grid4ActionId, type Grid4Actions, type PressFunction, PressFunctions } from './schemas/grid4.js'

const reported = new Set<string>()
function warnOnce(instance: sqInstance, message: string): void {
	if (reported.has(message)) return
	reported.add(message)
	instance.log('warn', message)
}

const z = (n: number) => zeroIndexedNumber(n - 1)

/** The channel and mix a rotary uses: its Grid slot's, or its fields' */
function target(
	instance: sqInstance,
	options: Record<string, JsonValue | undefined>,
): { channel: ChannelRef; mix: MixRef; slot: number | null } | null {
	const model = instance.mixer?.model
	if (model === undefined) return null
	const picked = slotOrFields(instance, options.gridSlot, options.source, options.sink)
	if (picked.channel === null || picked.mix === null) return null
	const channel = parseChannelRef(picked.channel, model)
	const mix = parseMixRef(picked.mix, model)
	if (channel === null || mix === null) {
		warnOnce(
			instance,
			`Channel "${optionText(picked.channel)}" / mix "${optionText(picked.mix)}" isn't valid, so it was left alone`,
		)
		return null
	}
	const slotText = optionText(options.gridSlot)
	const slot = slotText === '' || slotText === 'none' ? null : Number(slotText)
	return { channel, mix, slot }
}

/** Mute the channel (or, for a master, the mix itself) */
function toggleMute(mixer: Mixer, channel: ChannelRef, mix: MixRef): void {
	const op = MuteOperation.Toggle
	const strip = channel.kind === 'master' ? mix : channel
	switch (strip.kind) {
		case 'input':
			mixer.muteInputChannel(z(strip.n), op)
			return
		case 'lr':
			mixer.muteLR(op)
			return
		case 'mix':
			mixer.muteMix(z(strip.n), op)
			return
		case 'group':
			mixer.muteGroup(z(strip.n), op)
			return
		case 'fxSend':
			mixer.muteFXSend(z(strip.n), op)
			return
		case 'matrix':
			mixer.muteMatrix(z(strip.n), op)
			return
	}
}

/** Toggle the channel's assign to the mix */
function toggleAssign(instance: sqInstance, mixer: Mixer, channel: ChannelRef, mix: MixRef): void {
	const model = mixer.model
	if (channel.kind === 'input') {
		switch (mix.kind) {
			case 'lr':
				mixer.toggleAssign(AssignNRPNCalculator.get(model, ['inputChannel', 'lr']).calculate(z(channel.n), LRStrip))
				return
			case 'mix':
				mixer.toggleAssign(AssignNRPNCalculator.get(model, ['inputChannel', 'mix']).calculate(z(channel.n), z(mix.n)))
				return
			case 'fxSend':
				mixer.toggleAssign(
					AssignNRPNCalculator.get(model, ['inputChannel', 'fxSend']).calculate(z(channel.n), z(mix.n)),
				)
				return
			default:
				break
		}
	}
	if (mix.kind === 'matrix') {
		switch (channel.kind) {
			case 'lr':
				mixer.toggleAssign(AssignNRPNCalculator.get(model, ['lr', 'matrix']).calculate(LRStrip, z(mix.n)))
				return
			case 'mix':
				mixer.toggleAssign(AssignNRPNCalculator.get(model, ['mix', 'matrix']).calculate(z(channel.n), z(mix.n)))
				return
			case 'group':
				mixer.toggleAssign(AssignNRPNCalculator.get(model, ['group', 'matrix']).calculate(z(channel.n), z(mix.n)))
				return
			default:
				break
		}
	}
	warnOnce(instance, "Assign to mix: a mix's master isn't assigned to anything, so there's nothing to toggle")
}

/**
 * Do what a rotary's press (or long press) is set to.  Shared by the rotary
 * level and the pick rotaries (their long press).
 */
function runPressFunction(
	instance: sqInstance,
	mixer: Mixer,
	fn: PressFunction,
	t: { channel: ChannelRef; mix: MixRef; slot: number | null },
): void {
	const model = mixer.model
	const nrpn = gridLevelNRPN(instance, model, channelText(t.channel), mixText(t.mix))
	const input = t.channel.kind === 'input' ? t.channel.n : null
	switch (fn) {
		case 'return': {
			if (nrpn === null) return
			const key = levelKey(nrpn)
			const indent = pickupFor(instance)
				.indents(key)
				?.indents.find((i) => i.returnTo)
			if (indent === undefined) {
				warnOnce(
					instance,
					'Return to indent: no indent is ticked "return to this one" on the fader or rotary for this channel and mix (it is set by that button\'s level action), so nothing happened',
				)
				return
			}
			mixer.absoluteFade(nrpn, 0, dbLevel(indent.db))
			// A Grid fader latched here lets go: it has to catch the new level
			pickupFor(instance).forget(key)
			return
		}
		case 'minusInf':
			if (nrpn !== null) mixer.absoluteFade(nrpn, 0, '-inf')
			return
		case 'mute':
			try {
				toggleMute(mixer, t.channel, t.mix)
			} catch (_e) {
				warnOnce(instance, "Channel mute toggle: the desk hasn't reported that mute yet, so it can't be toggled")
			}
			return
		case 'assign':
			toggleAssign(instance, mixer, t.channel, t.mix)
			return
		case 'select':
			if (input === null) {
				warnOnce(instance, 'Select: only input channels can be selected from here')
				return
			}
			instance.rebel?.select(input)
			return
		case 'pfl': {
			if (input === null || instance.rebel === null) {
				warnOnce(instance, 'PFL toggle: only input channels, over the A&H remote link')
				return
			}
			const now = instance.rebel.value('pafl', input)
			instance.rebel.setValue('pafl', input, now !== undefined && now !== 0 ? 0 : 1)
			return
		}
		case 'follow':
			if (t.slot === null || instance.rebel === null) {
				warnOnce(instance, 'Follow the selected channel: only works with a Grid slot picked')
				return
			}
			instance.rebel.followSlot(t.slot, 'toggle')
			return
	}
}

function channelText(ch: ChannelRef): string | number {
	switch (ch.kind) {
		case 'input':
			return ch.n
		case 'master':
			return 'MASTER'
		case 'lr':
			return 'LR'
		case 'mix':
			return `MIX ${ch.n}`
		case 'group':
			return `GRP ${ch.n}`
	}
}

function mixText(mix: MixRef): string | number {
	switch (mix.kind) {
		case 'lr':
			return 'LR'
		case 'mix':
			return mix.n
		case 'group':
			return `GRP ${mix.n}`
		case 'fxSend':
			return `FX ${mix.n}`
		case 'matrix':
			return `MTX ${mix.n}`
	}
}

function isPressFunction(value: string): value is PressFunction {
	return PressFunctions.some((f) => f.id === value)
}

/** The press function option (a dropdown, used on the rotary press and long presses) */
function pressFunctionOption(id: string, label: string): SomeCompanionActionInputField {
	return {
		type: 'dropdown',
		id,
		label,
		default: 'return',
		choices: PressFunctions.map((f) => ({ id: f.id, label: f.label })),
		tooltip:
			"Return to indent: the level goes to the indent ticked 'return to this one' (a Grid fader latched there lets go and has to catch it again). Channel mute toggle: the input's own mute, so it mutes it in every mix (a master mutes its mix). Assign to mix toggle: the channel's send to just this mix on and off. Go to -inf: the level all the way down. Select: selects the channel on the desk, like its SEL key (over the A&H remote link). PFL toggle: the channel's PFL (over the A&H remote link). Follow the selected channel: turns the Grid slot's follow on and off.",
	}
}

const MenuOptionId = (item: MenuItemId) => `menu_${item}`

/** The grid.4 actions: rotary level, rotary press, pick menu, capture mark */
export function grid4Actions(instance: sqInstance, mixer: Mixer): CompanionActionDefinitions<Grid4Actions> {
	const model = mixer.model
	const channelMixOptions = (): SomeCompanionActionInputField[] => [
		gridSlotChoiceOption('gridSlot', instance),
		{ ...gridInputChannelOption('source', instance, model), isVisibleExpression: onlyWithoutSlot('gridSlot') },
		{ ...gridMixOption('sink', instance, model), isVisibleExpression: onlyWithoutSlot('gridSlot') },
	]
	const slots = instance.rebel?.slotCount() ?? 8

	return {
		[Grid4ActionId.RotaryLevel]: {
			name: 'Rotary level: turn',
			description:
				"For a normal (endless) rotary: each turn step moves the level up or down from wherever the desk is now, so it never jumps and there's nothing to catch. Put 'down' on rotate left and 'up' on rotate right.",
			options: [
				...channelMixOptions(),
				{
					type: 'dropdown',
					id: 'direction',
					label: 'Direction',
					default: 'up',
					choices: [
						{ id: 'up', label: 'Up (rotate right)' },
						{ id: 'down', label: 'Down (rotate left)' },
					],
					tooltip: 'Up for rotate right, down for rotate left.',
				},
				{
					type: 'number',
					id: 'steps',
					label: 'Step (fader steps, of 127)',
					default: 1,
					min: 0.1,
					max: 32,
					step: 0.5,
					allowInvalidValues: true,
					tooltip:
						"How far one turn step moves the level, along the SQ's own fader (its audio taper): fine near 0 dB, coarser lower down, like a real fader. 1 = one step of 127. Default 1.",
					expressionDescription: 'A number from 0.1 to 32. Anything else uses 1.',
				},
				...indentOptions('rotary'),
			],
			callback: ({ options }) => {
				const t = target(instance, options)
				if (t === null) return
				const nrpn = gridLevelNRPN(instance, model, channelText(t.channel), mixText(t.mix))
				if (nrpn === null) return
				const key = levelKey(nrpn)
				const pickup = pickupFor(instance)
				pickup.setIndents(key, readIndents(options, instance.config))
				const steps = parseNumber(options.steps, 1, 0.1, 32) * (optionText(options.direction) === 'down' ? -1 : 1)
				const level = pickup.turn(key, steps)
				if (level === null) {
					warnOnce(instance, "Rotary level: the desk hasn't reported this level yet, so it can't be stepped")
					return
				}
				mixer.absoluteFade(nrpn, 0, level)
			},
		},
		[Grid4ActionId.RotaryPress]: {
			name: 'Rotary press',
			description:
				"What a rotary's press or long press does to its channel and mix: return to indent, mute, assign, -inf, select, PFL or follow. The Grid presets use it.",
			options: [...channelMixOptions(), pressFunctionOption('function', 'Does')],
			callback: ({ options }) => {
				const t = target(instance, options)
				if (t === null) return
				const fn = optionText(options.function)
				if (!isPressFunction(fn)) {
					warnOnce(instance, `Rotary press: "${fn}" isn't one of the choices`)
					return
				}
				runPressFunction(instance, mixer, fn, t)
			},
		},
		[Grid4ActionId.PickMenu]: {
			name: 'Grid slot: pick menu',
			description:
				"One rotary that rolls round the items switched on below (channel, mix, and input processing over the A&H remote link), pressing into one to change it. Put 'Turn left' on rotate left, 'Turn right' on rotate right and 'Press' on press. The button shows the slot's menu variables.",
			options: [
				{
					type: 'dropdown',
					id: 'slot',
					label: 'Grid slot',
					default: 1,
					choices: Array.from({ length: slots }, (_, i) => ({ id: i + 1, label: `Grid slot ${i + 1}` })),
					allowCustom: true,
					allowInvalidValues: true,
					tooltip: 'Which Grid slot the menu changes (and remembers its place for).',
					expressionDescription: `A Grid slot number, 1 to ${slots}.`,
				},
				{
					type: 'dropdown',
					id: 'event',
					label: 'Event',
					default: 'press',
					choices: [
						{ id: 'left', label: 'Turn left' },
						{ id: 'right', label: 'Turn right' },
						{ id: 'press', label: 'Press' },
					],
					tooltip: 'Turn left on rotate left, turn right on rotate right, press on the button press.',
				},
				...MenuItemIds.map((item): SomeCompanionActionInputField => ({
					type: 'checkbox',
					id: MenuOptionId(item),
					label: `Menu: ${MenuItemLabels[item]}`,
					default: item === 'channel' || item === 'mix',
					tooltip:
						item === 'channel' || item === 'mix'
							? `On: ${item} is in the menu. Press into it, turn to the ${item} you want, press to make it the slot's ${item}.`
							: `On: ${MenuItemLabels[item]} is in the menu. Press into it, turn through its title and settings, press an on/off to switch it or a value to change it with the rotary (press again to stop), press the title to come back out. Needs the slot on an input channel and the A&H remote link.`,
				})),
				{
					type: 'checkbox',
					id: 'alsoShowMix',
					label: 'Channel: also show the mix',
					default: true,
					isVisibleExpression: `$(options:${MenuOptionId('channel')}) && $(options:${MenuOptionId('mix')})`,
					tooltip: 'While picking a channel, the mix shows underneath it.',
				},
				{
					type: 'checkbox',
					id: 'alsoShowChannel',
					label: 'Mix: also show the channel',
					default: true,
					isVisibleExpression: `$(options:${MenuOptionId('channel')}) && $(options:${MenuOptionId('mix')})`,
					tooltip: 'While picking a mix, the channel shows underneath it.',
				},
				{
					type: 'checkbox',
					id: 'alsoShowOther',
					label: 'Processing: also show the other setting',
					default: true,
					tooltip:
						"Inside an item with two settings (HPF, delay), the other one shows underneath (e.g. the frequency while you're on on/off).",
				},
			],
			callback: ({ options }) => {
				const rebel = instance.rebel
				if (rebel === null) return
				const n = Number(optionText(options.slot))
				if (!Number.isInteger(n) || rebel.slot(n) === undefined) {
					warnOnce(instance, `Pick menu: Grid slot "${optionText(options.slot)}" doesn't exist`)
					return
				}
				const settings: MenuSettings = {
					items: MenuItemIds.filter((item) => options[MenuOptionId(item)] === true),
					alsoShowMix: options.alsoShowMix !== false,
					alsoShowChannel: options.alsoShowChannel !== false,
					alsoShowOther: options.alsoShowOther !== false,
				}
				const event = optionText(options.event)
				rebel.menuEvent(n, event === 'left' || event === 'right' ? event : 'press', settings)
			},
		},
		[Grid4ActionId.CaptureMark]: {
			name: 'A&H link: capture mark',
			description:
				"Writes a label into the A&H link capture file (turn capture on on the connection page first), so what you did can be matched to the bytes, e.g. 'AMM 1 assign CH 3 on'.",
			options: [
				{
					type: 'textinput',
					id: 'label',
					label: 'Label',
					default: '',
					useVariables: true,
					tooltip: 'What you are about to do or have just done, in a few words.',
				},
			],
			callback: ({ options }) => {
				instance.rebel?.captureMark(optionText(options.label))
			},
		},
	}
}
