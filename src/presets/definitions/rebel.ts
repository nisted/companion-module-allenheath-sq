import type {
	CompanionLayeredButtonPresetDefinition,
	CompanionPresetDefinitions,
	CompanionSimplePresetDefinition,
	ExpressionOrValue,
	JsonValue,
} from '@companion-module/base'
import { type AHParamId, AHParamIds, AHParams } from '../../ahlink/params.js'
import { pickupLookDefaultValues } from '../../feedbacks/grid-looks.js'
import { MenuItemIds } from '../../grid-menu.js'
import { indentDefaultValues } from '../../indents.js'
import type { SQManifest } from '../../manifest.js'
import { DEFAULT_BAND, DEFAULT_DWELL_MS, DEFAULT_RELEASE_BAND, DEFAULT_RELEASE_MS } from '../../pickup.js'
import { Black, White } from '../../utils/colors.js'

/** The local variable the channel processing templates fill: 'sel' or a channel number */
export const ProcessingChannelLocalVariableId = 'ch'

const v = (value: JsonValue): ExpressionOrValue<JsonValue> => ({ isExpression: false, value })
const expr = (value: string): ExpressionOrValue<JsonValue> => ({ isExpression: true, value })

const DarkRed = 0x600000
const DarkBlue = 0x000060
const Green = 0x00cc00
const Yellow = 0xffcc00

/** Preset ids */
export const GridSlotSelectPresetId = (slot: number): string => `grid-slot-${slot}-select`
export const GridSlotFaderPresetId = (slot: number): string => `grid-slot-${slot}-fader`
export const GridSlotFollowPresetId = (slot: number): string => `grid-slot-${slot}-follow`
export const GridSlotMenuPresetId = (slot: number): string => `grid-slot-${slot}-menu`
export const GridSlotRotaryLevelPresetId = (slot: number): string => `grid-slot-${slot}-rotary-level`
export const ProcessingSwitchPresetId = (id: AHParamId): string => `processing-switch-${id}`
export const ProcessingRotaryPresetId = (id: AHParamId): string => `processing-rotary-${id}`
export const SelectedChannelPresetId = 'processing-selected'

/**
 * An expression reading one of the custom variables a Grid fader's slot is
 * linked to (`custom:grid_fader_N_midi_value` and so on).  Companion turns
 * every `$(name:...)` in a module's preset into `$(<connection>:...)` when the
 * preset is dropped (its preset import rewrites them; grid.2 and grid.3 hit
 * this), so the variable is read with `getVariable()`, which has no `$(` to
 * rewrite (tested on Nige's Companion 5.1.3, 30 Nov).
 */
function customVariableExpression(name: string): string {
	return `getVariable('custom', '${name}')`
}

const HoldMs = 1000

/** Short names for button text */
const ShortName: Record<AHParamId, string> = {
	gain: 'GAIN',
	phantom: '48V',
	pad: 'PAD',
	trim: 'TRIM',
	polarity: 'Ø',
	hpf: 'HPF',
	hpfFreq: 'HPF',
	gate: 'GATE',
	comp: 'COMP',
	peq: 'PEQ',
	delay: 'DELAY',
	delayTime: 'DELAY',
	insert: 'INS',
	pafl: 'PAFL',
}

type Simple = CompanionSimplePresetDefinition<SQManifest>
type Layered = CompanionLayeredButtonPresetDefinition<SQManifest>

/** A rotary press (or long press) for a Grid slot */
function pressAction(slot: number, fn: string) {
	return {
		actionId: 'rotary_press' as const,
		options: { gridSlot: v(slot), source: v(1), sink: v('LR'), function: v(fn) },
	}
}

/** A rotary that picks a Grid slot's channel (step 1) and mix (step 2): press to switch */
function slotSelectPreset(label: string, slot: number): Simple {
	const step = (what: 'channel' | 'mix', by: number) => ({
		actionId: 'grid_slot_step' as const,
		options: { slot: v(slot), what: v(what), by: v(by) },
	})
	const text = `$(${label}:grid${slot}_channel_label)\\n> $(${label}:grid${slot}_mix_label)`
	return {
		type: 'simple',
		name: `Grid slot ${slot}: pick channel and mix`,
		style: { text, size: 'auto', color: White, bgcolor: Black },
		options: { stepAutoProgress: true },
		steps: [
			{
				name: 'Channel',
				down: [],
				up: [],
				rotate_left: [step('channel', -1)],
				rotate_right: [step('channel', 1)],
				[HoldMs]: { options: { runWhileHeld: true }, actions: [pressAction(slot, 'return')] },
			},
			{
				name: 'Mix',
				down: [],
				up: [],
				rotate_left: [step('mix', -1)],
				rotate_right: [step('mix', 1)],
				[HoldMs]: { options: { runWhileHeld: true }, actions: [pressAction(slot, 'return')] },
			},
		],
		feedbacks: [
			{ feedbackId: 'internal:buttonCurrentStep', options: { step: v(1) }, style: { bgcolor: DarkRed } },
			{ feedbackId: 'internal:buttonCurrentStep', options: { step: v(2) }, style: { bgcolor: DarkBlue } },
			{ feedbackId: 'grid_slot_following', options: { slot: v(slot) }, style: { color: Yellow } },
		],
	} as Simple
}

/**
 * A Grid fader driving a slot's channel in its mix, with pickup and the pickup
 * LED.  The Grid slot dropdown gives the channel and mix; the fader value is
 * read from the slot's custom variable on each rotate.  The LED's fader value
 * is left blank, so it uses the value the action last had.
 */
function slotFaderPreset(label: string, slot: number): Simple {
	const level = (headline?: string) => ({
		actionId: 'chlev_to_mix_value' as const,
		...(headline === undefined ? {} : { headline }),
		options: {
			gridSlot: v(slot),
			source: expr(customVariableExpression(`grid_fader_${slot}_midi_channel`)),
			sink: expr(customVariableExpression(`grid_fader_${slot}_midi_mix`)),
			value: expr(customVariableExpression(`grid_fader_${slot}_midi_value`)),
			valueType: v('position'),
			pickup: v(true),
			pickupBand: v(DEFAULT_BAND),
			pickupDwell: v(DEFAULT_DWELL_MS),
			pickupReleaseBand: v(DEFAULT_RELEASE_BAND),
			pickupReleaseTime: v(DEFAULT_RELEASE_MS),
			...Object.fromEntries(Object.entries(indentDefaultValues('fader')).map(([id, value]) => [id, v(value)])),
		},
	})
	const looks = Object.fromEntries(Object.entries(pickupLookDefaultValues()).map(([id, value]) => [id, v(value)]))
	const text = `$(${label}:grid${slot}_channel_label)\\n$(${label}:grid${slot}_mix_label)\\n$(${label}:grid${slot}_level) dB`
	return {
		type: 'simple',
		name: `Grid slot ${slot}: fader`,
		style: { text, size: 'auto', color: White, bgcolor: Black },
		steps: [
			{
				down: [],
				up: [],
				rotate_left: [level()],
				// Presets can't hold Companion's "Button: Trigger rotate", so the same action sits on both sides
				rotate_right: [level(RotateRightHeadline)],
			},
		],
		feedbacks: [
			{
				feedbackId: 'fader_pickup_led',
				options: {
					gridSlot: v(slot),
					inputChannel: expr(customVariableExpression(`grid_fader_${slot}_midi_channel`)),
					mix: expr(customVariableExpression(`grid_fader_${slot}_midi_mix`)),
					value: v(''),
					trackingBrightness: v(true),
					...looks,
				},
			},
		],
	} as Simple
}

/** The rotate right level action's headline: replace it by hand with Trigger rotate */
const RotateRightHeadline =
	'****** Delete this action and replace with Button: Trigger rotate (this button, amount -1) ******'

/** A normal rotary changing a Grid slot's level step by step, with indents */
function slotRotaryLevelPreset(label: string, slot: number): Simple {
	const turn = (direction: 'up' | 'down') => ({
		actionId: 'rotary_level' as const,
		options: {
			gridSlot: v(slot),
			source: v(1),
			sink: v('LR'),
			direction: v(direction),
			steps: v(1),
			...Object.fromEntries(Object.entries(indentDefaultValues('rotary')).map(([id, value]) => [id, v(value)])),
		},
	})
	const text = `$(${label}:grid${slot}_channel_label)\\n$(${label}:grid${slot}_mix_label)\\n$(${label}:grid${slot}_level) dB`
	return {
		type: 'simple',
		name: `Grid slot ${slot}: rotary level`,
		style: { text, size: 'auto', color: White, bgcolor: Black },
		steps: [
			{
				down: [],
				up: [pressAction(slot, 'return')],
				rotate_left: [turn('down')],
				rotate_right: [turn('up')],
				[HoldMs]: { options: { runWhileHeld: true }, actions: [pressAction(slot, 'return')] },
			},
		],
		feedbacks: [
			{
				feedbackId: 'indent_led',
				options: { gridSlot: v(slot), inputChannel: v(1), mix: v('LR') },
			},
		],
	} as Simple
}

/** A rotary running a Grid slot's pick menu, the line being used highlighted */
function slotMenuPreset(label: string, slot: number): Layered {
	const menu = (event: 'left' | 'right' | 'press') => ({
		actionId: 'grid_menu' as const,
		options: {
			slot: v(slot),
			event: v(event),
			...Object.fromEntries(MenuItemIds.map((item) => [`menu_${item}`, v(item === 'channel' || item === 'mix')])),
			alsoShowMix: v(true),
			alsoShowChannel: v(true),
			alsoShowOther: v(true),
		},
	})
	const variable = (name: string) => `$(${label}:grid${slot}_${name})`
	const lit = (line: 1 | 2, adjusting: boolean) =>
		expr(`${variable('menu_highlight')} == ${line} && ${adjusting ? '' : '!'}${variable('menu_adjusting')}`)
	const highlight = (line: 1 | 2, adjusting: boolean) => ({
		type: 'box' as const,
		name: `Line ${line} ${adjusting ? 'changing' : 'highlight'}`,
		x: 0,
		y: line === 1 ? 0 : 50,
		width: 100,
		height: 50,
		color: adjusting ? DarkRed : DarkBlue,
		enabled: lit(line, adjusting),
	})
	const line = (n: 1 | 2) => ({
		type: 'text' as const,
		name: `Line ${n}`,
		x: 0,
		y: n === 1 ? 0 : 50,
		width: 100,
		height: 50,
		text: variable(`menu_line${n}`),
		color: White,
		halign: 'center' as const,
		valign: 'center' as const,
	})
	return {
		type: 'layered',
		name: `Grid slot ${slot}: pick menu`,
		elements: [
			{ type: 'box', name: 'Background', x: 0, y: 0, width: 100, height: 100, color: Black },
			highlight(1, false),
			highlight(1, true),
			highlight(2, false),
			highlight(2, true),
			line(1),
			line(2),
		],
		steps: [
			{
				down: [],
				up: [menu('press')],
				rotate_left: [menu('left')],
				rotate_right: [menu('right')],
				[HoldMs]: { options: { runWhileHeld: true }, actions: [pressAction(slot, 'return')] },
			},
		],
		feedbacks: [],
	} as unknown as Layered
}

/** Toggles whether a Grid slot follows the channel selected on the desk */
function slotFollowPreset(label: string, slot: number): Simple {
	return {
		type: 'simple',
		name: `Grid slot ${slot}: follow the selected channel`,
		style: {
			text: `SLOT ${slot}\\nFOLLOW SEL\\n$(${label}:grid${slot}_channel_label)`,
			size: 'auto',
			color: White,
			bgcolor: Black,
		},
		steps: [{ down: [{ actionId: 'grid_slot_follow', options: { slot: v(slot), follow: v('toggle') } }], up: [] }],
		feedbacks: [
			{ feedbackId: 'grid_slot_following', options: { slot: v(slot) }, style: { bgcolor: Yellow, color: Black } },
		],
	} as Simple
}

const channelExpr = expr(`$(local:${ProcessingChannelLocalVariableId})`)

const nameVariable = {
	variableName: 'name',
	variableType: 'feedback',
	feedbackId: 'ah_name',
	options: { channel: channelExpr },
} as const

const channelVariable = {
	variableName: ProcessingChannelLocalVariableId,
	variableType: 'simple',
	startupValue: 'sel',
} as const

/** A button that turns a channel setting on and off, lit while it's on */
function processingSwitchPreset(id: AHParamId): Simple {
	return {
		type: 'simple',
		name: AHParams[id].label,
		style: { text: `$(local:name)\\n${ShortName[id]}`, size: 'auto', color: White, bgcolor: Black },
		steps: [
			{
				down: [{ actionId: 'ah_switch', options: { channel: channelExpr, what: v(id), set: v('toggle') } }],
				up: [],
			},
		],
		feedbacks: [
			{
				feedbackId: 'ah_switch_on',
				options: { channel: channelExpr, what: v(id) },
				style: { bgcolor: Green, color: Black },
			},
		],
		localVariables: [channelVariable, nameVariable],
	} as Simple
}

/** A rotary (Grid pot or encoder, Stream Deck dial) that steps a channel value */
function processingRotaryPreset(id: AHParamId): Simple {
	const param = AHParams[id]
	const step = (operation: 'up' | 'down') => ({
		actionId: 'ah_value' as const,
		options: { channel: channelExpr, what: v(id), operation: v(operation), amount: v(param.step) },
	})
	return {
		type: 'simple',
		name: `${param.label} (rotary)`,
		style: {
			text: `$(local:name)\\n${ShortName[id]}\\n$(local:value) ${param.unit}`,
			size: 'auto',
			color: White,
			bgcolor: Black,
		},
		steps: [{ down: [], up: [], rotate_left: [step('down')], rotate_right: [step('up')] }],
		feedbacks: [],
		localVariables: [
			channelVariable,
			nameVariable,
			{
				variableName: 'value',
				variableType: 'feedback',
				feedbackId: 'ah_value',
				options: { channel: channelExpr, what: v(id) },
			},
		],
	} as Simple
}

/** Shows a channel's name, lit while it's selected on the desk */
function selectedChannelPreset(): Simple {
	return {
		type: 'simple',
		name: 'Channel name, lit while selected',
		style: { text: '$(local:name)', size: 'auto', color: White, bgcolor: Black },
		steps: [{ down: [], up: [] }],
		feedbacks: [
			{ feedbackId: 'ah_selected', options: { channel: channelExpr }, style: { bgcolor: Yellow, color: Black } },
		],
		localVariables: [channelVariable, nameVariable],
	} as Simple
}

/** SQ Rebel's presets: the Grid slots and channel processing */
export function rebelPresets(label: string, slots: number): CompanionPresetDefinitions<SQManifest> {
	const presets: CompanionPresetDefinitions<SQManifest> = {}
	for (let slot = 1; slot <= slots; slot++) {
		presets[GridSlotSelectPresetId(slot)] = slotSelectPreset(label, slot)
		presets[GridSlotMenuPresetId(slot)] = slotMenuPreset(label, slot)
		presets[GridSlotFaderPresetId(slot)] = slotFaderPreset(label, slot)
		presets[GridSlotRotaryLevelPresetId(slot)] = slotRotaryLevelPreset(label, slot)
		presets[GridSlotFollowPresetId(slot)] = slotFollowPreset(label, slot)
	}
	for (const id of AHParamIds) {
		presets[AHParams[id].kind === 'switch' ? ProcessingSwitchPresetId(id) : ProcessingRotaryPresetId(id)] =
			AHParams[id].kind === 'switch' ? processingSwitchPreset(id) : processingRotaryPreset(id)
	}
	presets[SelectedChannelPresetId] = selectedChannelPreset()
	return presets
}
