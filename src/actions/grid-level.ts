import type {
	CompanionActionDefinitions,
	CompanionInputFieldDropdown,
	CompanionInputFieldNumber,
	DropdownChoice,
	JsonValue,
} from '@companion-module/base'
import type { sqInstance } from '../instance.js'
import { indentOptions, readIndents } from '../indents.js'
import { parseNumber } from '../led-look.js'
import type { Level } from '../mixer/level.js'
import type { Mixer } from '../mixer/mixer.js'
import type { Model } from '../mixer/model.js'
import type { NRPN } from '../mixer/nrpn/nrpn.js'
import {
	DEFAULT_BAND,
	DEFAULT_DWELL_MS,
	DEFAULT_RELEASE_BAND,
	DEFAULT_RELEASE_MS,
	levelKey,
	NEVER_RELEASE_BAND,
	pickupFor,
	positionToLevel,
} from '../pickup.js'
import {
	GridLevelActionId,
	type GridLevelActions,
	GridPickupBandOptionId,
	GridPickupDwellOptionId,
	GridPickupOptionId,
	GridPickupReleaseBandOptionId,
	GridPickupReleaseTimeOptionId,
	GridSlotChoiceOptionId,
	GridSlotNone,
	GridValueOptionId,
	GridValueTypeOptionId,
} from './schemas/grid-level.js'
import { LevelSetSinkOptionId, LevelSetSourceOptionId } from './schemas/level.js'
import { extraChannelChoices, levelNRPNFor, mixChoices, parseChannelRef, parseMixRef } from '../targets.js'
import { LR } from '../types.js'

/** A channel's label for lists: `CH 16`, or `CH 16 - Kick` when the desk has given it a name */
export function channelChoiceLabel(instance: sqInstance, channel: number): string {
	const name = instance.inputChannelName(channel)
	return name === undefined ? `CH ${channel}` : `CH ${channel} - ${name}`
}

/**
 * The input channel option for the Grid action and feedbacks: a list (with
 * the desk's names when the A&H remote link has them) that also takes a typed
 * channel number or an expression (a variable, say).
 */
export function gridInputChannelOption<Id extends string>(
	id: Id,
	instance: sqInstance,
	model: Model,
): CompanionInputFieldDropdown<Id> {
	const choices: DropdownChoice[] = []
	for (let channel = 1; channel <= model.inputOutputCounts.inputChannel; channel++) {
		choices.push({ id: channel, label: channelChoiceLabel(instance, channel) })
	}
	choices.push(...extraChannelChoices(model))
	return {
		type: 'dropdown',
		label: 'Input channel',
		id,
		default: 1,
		choices,
		minChoicesForSearch: 0,
		allowCustom: true,
		// A bad channel does nothing and says so in the log (once), rather than
		// Companion skipping it quietly.  "CH 16" typed or from a variable works too.
		allowInvalidValues: true,
		tooltip:
			"Whose level: an input channel (in LR, a mix or an FX send), MASTER for the mix's own fader (a group's is its fader into LR), or for a matrix one of its sources (LR, a mix or a group). Pick from the list, type it (16, CH 16, MASTER, MIX 3), or flip the field to an expression, e.g. getVariable('custom', 'grid_fader_1_midi_channel').",
		expressionDescription: `An input channel number 1 to ${model.inputOutputCounts.inputChannel} (CH 16 works too), MASTER, or for a matrix LR, MIX n or GRP n.`,
	}
}

/**
 * The mix option for the Grid action and feedbacks: LR or a mix, from the
 * list, typed, or from an expression.  Defaults to LR, as the Grid additions
 * always have.
 */
export function gridMixOption<Id extends string>(
	id: Id,
	instance: sqInstance,
	model: Model,
): CompanionInputFieldDropdown<Id> {
	const choices = mixChoices(model).map((choice): DropdownChoice => {
		const name =
			choice.id === LR ? instance.lrName() : typeof choice.id === 'number' ? instance.mixName(choice.id) : undefined
		return name === undefined ? choice : { id: choice.id, label: `${choice.label} - ${name}` }
	})
	return {
		type: 'dropdown',
		label: 'Mix',
		id,
		default: LR,
		choices,
		minChoicesForSearch: 0,
		allowCustom: true,
		// As for the channel: "lr", "Mix 3" and "Aux 3" typed or from a variable work too.
		allowInvalidValues: true,
		tooltip:
			"Where the level goes: LR, a mix, a group, an FX send or a matrix. Pick from the list, type it (LR, 3, Mix 3, GRP 2, FX 1, MTX 1), or flip the field to an expression, e.g. getVariable('custom', 'grid_fader_1_midi_mix').",
		expressionDescription: `LR, a mix number 1 to ${model.inputOutputCounts.mix} (Mix 3 and Aux 3 work too), GRP n, FX n or MTX n.`,
	}
}

/**
 * The Grid slot option for the Grid action and the pickup LED: "None" (use
 * the Input channel and Mix fields) or one of the module's slots, which then
 * gives the channel and mix.  It shows and hides those fields, so it can't
 * take an expression (Companion's rule for show/hide fields).
 */
export function gridSlotChoiceOption<Id extends string>(id: Id, instance: sqInstance): CompanionInputFieldDropdown<Id> {
	const slots = instance.rebel?.slotCount() ?? 0
	const choices: DropdownChoice[] = [{ id: GridSlotNone, label: 'None: use the channel and mix fields' }]
	for (let n = 1; n <= slots; n++) choices.push({ id: n, label: `Grid slot ${n}` })
	return {
		type: 'dropdown',
		label: 'Grid slot',
		id,
		default: GridSlotNone,
		choices,
		disableAutoExpression: true,
		tooltip:
			"A Grid slot sets the channel and mix (change the slot with the Grid slot actions or the slot rotary preset). None: use the Input channel and Mix fields below. The fader value isn't part of the slot.",
	}
}

/** Show a channel or mix field only while the Grid slot is "None" */
export function onlyWithoutSlot(slotOptionId: string): string {
	return `$(options:${slotOptionId}) == '${GridSlotNone}'`
}

/**
 * The channel and mix to use: from the Grid slot if one is picked, otherwise
 * the fields.  A slot that no longer exists (the number of slots was lowered)
 * is logged once and gives nulls.
 */
export function slotOrFields(
	instance: sqInstance,
	slotOption: JsonValue | undefined,
	channelOption: JsonValue | undefined,
	mixOption: JsonValue | undefined,
): { channel: JsonValue | undefined; mix: JsonValue | undefined } {
	const slotText = optionText(slotOption)
	if (slotText === '' || slotText === GridSlotNone) return { channel: channelOption, mix: mixOption }
	const slot = instance.rebel?.slot(Number(slotText))
	if (slot === undefined) {
		const msg = `Grid slot "${slotText}" doesn't exist (there are ${instance.rebel?.slotCount() ?? 0}), so it was left alone`
		if (!reportedBad.has(msg)) {
			reportedBad.add(msg)
			instance.log('warn', msg)
		}
		return { channel: null, mix: null }
	}
	return { channel: slot.channel, mix: slot.mix }
}

const reportedBad = new Set<string>()

/**
 * The level NRPN of a channel in a mix: an input channel in LR, a mix or an FX
 * send; a mix's master (the mix's own fader; a group's is its fader into LR);
 * or a matrix source (LR, a mix or a group) in a matrix.  See targets.ts.  A
 * bad channel or mix logs a warning once per bad combination (the feedbacks
 * run this many times a second) and gives null.
 */
export function gridLevelNRPN(
	instance: sqInstance,
	model: Model,
	channelOption: JsonValue | undefined,
	mixOption: JsonValue | undefined,
): NRPN<'level'> | null {
	const mix = parseMixRef(mixOption, model)
	const channel = parseChannelRef(channelOption, model)
	const counts = model.inputOutputCounts
	const result =
		mix === null || channel === null
			? `Channel "${optionText(channelOption)}" / mix "${optionText(mixOption)}" isn't valid (channel: 1 to ${counts.inputChannel}, MASTER, or a matrix source; mix: LR, 1 to ${counts.mix}, GRP n, FX n or MTX n)`
			: levelNRPNFor(model, channel, mix)
	if (typeof result === 'string') {
		const msg = `${result}, so it was left alone`
		if (!reportedBad.has(msg)) {
			reportedBad.add(msg)
			instance.log('warn', msg)
		}
		return null
	}
	return result
}

/**
 * Turn a value typed in (or produced by a variable) into a level.
 *
 * 'position' takes a fader position 0-127 (such as an Intech Grid fader value)
 * and gives the level at that position on the SQ's own fader, using the SQ's
 * audio taper, so a hardware fader and the SQ fader line up.
 */
function valueToLevel(raw: string, valueType: unknown): Level | null {
	const text = raw.trim().toLowerCase()
	if (valueType === 'db') {
		if (text === '-inf') return '-inf'
		const db = Number(text)
		if (text === '' || Number.isNaN(db)) return null
		return db <= -90 ? '-inf' : db > 10 ? 10 : db
	}

	const n = Number(text)
	if (text === '' || Number.isNaN(n)) return null
	return positionToLevel(n)
}

/** A text option's value as trimmed text, whatever came in */
export function optionText(value: JsonValue | undefined): string {
	if (value === undefined || value === null) return ''
	return (typeof value === 'object' ? JSON.stringify(value) : String(value)).trim()
}

const PickupVisible = `$(options:${GridValueTypeOptionId}) != 'db' && $(options:${GridPickupOptionId})`

/**
 * A pickup setting: a number, or an expression (a variable, say).  Anything
 * that isn't a number falls back to the default rather than stopping the
 * action, so the fader keeps working.
 */
function pickupNumber<Id extends string>(
	id: Id,
	label: string,
	defaultValue: number,
	min: number,
	max: number,
	tooltip: string,
): CompanionInputFieldNumber<Id> {
	return {
		type: 'number',
		label,
		id,
		default: defaultValue,
		min,
		max,
		tooltip,
		expressionDescription: `A number from ${min} to ${max}. Anything else uses the default (${defaultValue}).`,
		allowInvalidValues: true,
		isVisibleExpression: PickupVisible,
	}
}

/**
 * The Grid additions' level action: set an input channel's level in a mix (or
 * LR) from a number or variable, e.g. an Intech Grid fader value, with optional
 * pickup.
 */
export function gridLevelActions(
	instance: sqInstance,
	mixer: Mixer,
	_mixesAndLR: DropdownChoice[],
): CompanionActionDefinitions<GridLevelActions> {
	const model = mixer.model

	return {
		[GridLevelActionId.InputChannelLevelInMixOrLRFromValue]: {
			name: 'Fader channel level to mix (from value/variable)',
			description: 'Sets the level from a number or a variable, e.g. an Intech Grid fader value',
			options: [
				gridSlotChoiceOption(GridSlotChoiceOptionId, instance),
				{
					...gridInputChannelOption(LevelSetSourceOptionId, instance, model),
					isVisibleExpression: onlyWithoutSlot(GridSlotChoiceOptionId),
				},
				{
					...gridMixOption(LevelSetSinkOptionId, instance, model),
					isVisibleExpression: onlyWithoutSlot(GridSlotChoiceOptionId),
				},
				{
					type: 'textinput',
					label: 'Value',
					id: GridValueOptionId,
					default: '',
					useVariables: true,
					tooltip:
						"The number to set: a fader position 0-127, or a level in dB (see Value is). Usually the Grid fader's custom variable, read with an expression, e.g. getVariable('custom', 'grid_fader_1_midi_value'). If it isn't a number, it's ignored and logged. The Grid slot doesn't set this.",
				},
				{
					type: 'dropdown',
					label: 'Value is',
					id: GridValueTypeOptionId,
					default: 'position',
					choices: [
						{ id: 'position', label: 'Fader position 0-127 (e.g. Grid fader)' },
						{ id: 'db', label: 'Level in dB (-inf, or -90 to +10)' },
					],
					disableAutoExpression: true,
					tooltip:
						"Fader position: 0-127 along the SQ's own fader (its audio taper), so a Grid fader and the desk fader line up. Level in dB: -inf, or -90 to +10.",
				},
				{
					type: 'checkbox',
					label: 'Pickup mode',
					id: GridPickupOptionId,
					default: false,
					tooltip:
						"Leaves the level alone until the fader sits within the catch band of the desk's level for the dwell time, then stays latched until the desk is moved from somewhere else. A quick sweep through doesn't latch. The 'Grid fader pickup LED' feedback shows where it's up to. Fader positions only.",
					disableAutoExpression: true,
					isVisibleExpression: `$(options:${GridValueTypeOptionId}) != 'db'`,
				},
				pickupNumber(
					GridPickupBandOptionId,
					'Catch band (± fader steps, of 127)',
					DEFAULT_BAND,
					0,
					64,
					'How close to the desk level counts as caught.',
				),
				pickupNumber(
					GridPickupDwellOptionId,
					'Dwell time (ms)',
					DEFAULT_DWELL_MS,
					0,
					10000,
					'How long the fader has to stay in the catch band before it takes over.',
				),
				pickupNumber(
					GridPickupReleaseBandOptionId,
					'Release band (± fader steps, of 127)',
					DEFAULT_RELEASE_BAND,
					0,
					NEVER_RELEASE_BAND,
					`Once latched, only a desk-side move bigger than this lets go (the fader itself never does). ${NEVER_RELEASE_BAND} = never let go.`,
				),
				pickupNumber(
					GridPickupReleaseTimeOptionId,
					'Release time (ms)',
					DEFAULT_RELEASE_MS,
					0,
					60000,
					`How long the desk has to stay outside the release band before it lets go (so a quick nudge on the desk doesn't). 0 = straight away. Default ${DEFAULT_RELEASE_MS}.`,
				),
				...indentOptions('fader'),
			],
			callback: async ({ options, controlId }) => {
				const { channel, mix } = slotOrFields(
					instance,
					options[GridSlotChoiceOptionId],
					options[LevelSetSourceOptionId],
					options[LevelSetSinkOptionId],
				)
				if (channel === null || mix === null) {
					return
				}
				const nrpn = gridLevelNRPN(instance, model, channel, mix)
				if (nrpn === null) {
					return
				}

				const raw = optionText(options[GridValueOptionId])
				const valueType = options[GridValueTypeOptionId]
				const level = valueToLevel(raw, valueType)
				if (level === null) {
					instance.log('warn', `Fader value "${raw}" isn't a number, so it was ignored`)
					return
				}

				const key = levelKey(nrpn)
				const pickup = pickupFor(instance)
				pickup.setIndents(key, readIndents(options, instance.config))
				const send = (to: Level) => {
					mixer.absoluteFade(nrpn, 0, to)
				}
				const sendPosition = (position: number) => {
					send(pickup.snap(key, position) ?? positionToLevel(position))
				}

				if (options[GridPickupOptionId] && valueType !== 'db') {
					const incoming = Math.max(0, Math.min(127, Number(raw)))
					const settings = {
						band: parseNumber(options[GridPickupBandOptionId], DEFAULT_BAND, 0, 64),
						dwellMs: parseNumber(options[GridPickupDwellOptionId], DEFAULT_DWELL_MS, 0, 10000),
						releaseBand: parseNumber(
							options[GridPickupReleaseBandOptionId],
							DEFAULT_RELEASE_BAND,
							0,
							NEVER_RELEASE_BAND,
						),
						releaseMs: parseNumber(options[GridPickupReleaseTimeOptionId], DEFAULT_RELEASE_MS, 0, 60000),
					}
					if (pickup.handle(key, incoming, settings, sendPosition, controlId)) {
						sendPosition(incoming)
					}
					return
				}

				if (valueType !== 'db') {
					sendPosition(Math.max(0, Math.min(127, Number(raw))))
					return
				}
				send(level)
			},
		},
	}
}
