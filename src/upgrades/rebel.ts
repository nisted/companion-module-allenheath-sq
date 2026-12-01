import type {
	CompanionMigrationAction,
	CompanionMigrationFeedback,
	CompanionMigrationOptionValues,
	ExpressionOrValue,
	JsonValue,
} from '@companion-module/base'
import { optionText } from '../actions/grid-level.js'
import { connectionFieldIds } from '../config.js'
import { pickupLookDefaultValues, targetLookDefaultValues, TargetLook } from '../feedbacks/grid-looks.js'
import {
	GridFeedbackId,
	GridFeedbackTrackingBrightnessOptionId,
	TargetLookPrefix,
	LevelAtTargetLedId,
} from '../feedbacks/schemas/grid.js'
import { type LookDefaults, lookIds, parseColour } from '../led-look.js'
import { indentDefaultValues } from '../indents.js'
import { DEFAULT_FLASH_MS } from '../pickup.js'

/*
 * Upgrades for SQ Rebel 4.0.0-rc1-grid.2: the new 'Set connection settings'
 * action options, and the Grid LED feedbacks' new look options.
 */

const value = (v: JsonValue): ExpressionOrValue<JsonValue | undefined> => ({ isExpression: false, value: v })

/** 'Set connection settings' now offers every field: fill the ones a button doesn't have, and drop the old note */
export function tryFillConnectionSetOptions(action: CompanionMigrationAction): boolean {
	if (action.actionId !== 'connection_set') return false
	let changed = false
	if (action.options.none !== undefined) {
		delete action.options.none
		changed = true
	}
	for (const field of connectionFieldIds()) {
		if (action.options[field] === undefined) {
			action.options[field] = value('')
			changed = true
		}
	}
	return changed
}

/** An old text colour option as a colour picker value: a literal colour, or an expression giving the same text */
function colourFrom(
	option: ExpressionOrValue<JsonValue | undefined> | undefined,
	fallback: number,
): ExpressionOrValue<JsonValue | undefined> {
	if (option === undefined) return value(fallback)
	if (option.isExpression) return option
	const text = optionText(option.value)
	if (text.includes('$(')) return { isExpression: true, value: `parseVariables(${JSON.stringify(text)})` }
	return value(parseColour(text, fallback))
}

function plain(option: ExpressionOrValue<JsonValue | undefined> | undefined): JsonValue | undefined {
	return option === undefined || option.isExpression ? undefined : option.value
}

/** Whether an old option still holds its default (an expression never counts as the default) */
function isDefaultColour(option: ExpressionOrValue<JsonValue | undefined> | undefined, colour: number): boolean {
	if (option === undefined) return true
	if (option.isExpression) return false
	const text = optionText(option.value)
	return !text.includes('$(') && parseColour(text, colour) === colour
}

/** Fill a look's options that a feedback doesn't have yet */
function fillDefaults(options: CompanionMigrationOptionValues, defaults: Record<string, JsonValue>): void {
	for (const [id, v] of Object.entries(defaults)) {
		if (options[id] === undefined) options[id] = value(v)
	}
}

/**
 * Move an old state's colour (and flash) into the new look: if it differs
 * from the state's old default, the look is customised to match it.
 */
function moveState(
	options: CompanionMigrationOptionValues,
	prefix: string,
	oldColourId: string,
	oldFlashId: string | null,
	defaults: LookDefaults,
	oldDefaultFlash: boolean,
): void {
	const id = lookIds(prefix)
	const colour = options[oldColourId]
	const flash = oldFlashId === null ? undefined : options[oldFlashId]
	const flashing = flash === undefined ? oldDefaultFlash : plain(flash) === true
	const flashMs = options.flashMs
	const rateIsDefault = flashMs === undefined || (!flashMs.isExpression && Number(flashMs.value) === DEFAULT_FLASH_MS)

	const same =
		isDefaultColour(colour, defaults.colours[0]) && flashing === oldDefaultFlash && (!flashing || rateIsDefault)
	if (!same) {
		options[id.custom] = value(true)
		options[id.effect] = value(flashing ? 'flash' : 'solid')
		options[id.colour1] = colourFrom(colour, defaults.colours[0])
		options[id.colour2] = value(0x000000)
		if (flashMs !== undefined) options[id.rate] = flashMs
	}
	delete options[oldColourId]
	if (oldFlashId !== null) delete options[oldFlashId]
}

/**
 * The pickup LED's defaults when grid.2 came out (red below and above, green
 * catching, white tracking), which the old colour options are compared with.
 * Fixed here, so later changes to the defaults don't change this upgrade.
 */
const Grid2Defaults: Record<'below' | 'above' | 'catch' | 'tracking', LookDefaults> = {
	below: { effect: 'flash', colours: [0xff0000, 0, 0, 0], rateMs: DEFAULT_FLASH_MS, underneath: false },
	above: { effect: 'solid', colours: [0xff0000, 0, 0, 0], rateMs: DEFAULT_FLASH_MS, underneath: false },
	catch: { effect: 'solid', colours: [0x00ff00, 0, 0, 0], rateMs: DEFAULT_FLASH_MS, underneath: false },
	tracking: { effect: 'solid', colours: [0xffffff, 0, 0, 0], rateMs: DEFAULT_FLASH_MS, underneath: false },
}

/** The Grid LED feedbacks: old colour/flash options become the new looks */
export function tryUpgradeGridLedLooks(feedback: CompanionMigrationFeedback): boolean {
	const options = feedback.options
	if (feedback.feedbackId === GridFeedbackId.PickupLed) {
		if (options.belowCustom !== undefined) return false
		moveState(options, 'below', 'belowColour', 'belowFlash', Grid2Defaults.below, true)
		moveState(options, 'above', 'aboveColour', 'aboveFlash', Grid2Defaults.above, false)
		moveState(options, 'catch', 'catchColour', null, Grid2Defaults.catch, false)
		moveState(options, 'tracking', 'trackingColour', null, Grid2Defaults.tracking, false)
		delete options.flashMs
		if (options[GridFeedbackTrackingBrightnessOptionId] === undefined) {
			options[GridFeedbackTrackingBrightnessOptionId] = value(true)
		}
		fillDefaults(options, pickupLookDefaultValues())
		return true
	}

	if (feedback.feedbackId === LevelAtTargetLedId) {
		if (options[`${TargetLookPrefix}Custom`] !== undefined) return false
		const id = lookIds(TargetLookPrefix)
		const colour = options.colour
		const flashing = plain(options.flash) === true
		const offText = optionText(plain(options.offColour))
		const offIsExpression = options.offColour?.isExpression === true || offText.includes('$(')
		if (!isDefaultColour(colour, TargetLook.defaults.colours[0]) || flashing) {
			options[id.custom] = value(true)
			options[id.effect] = value(flashing ? 'flash' : 'solid')
			options[id.colour1] = colourFrom(colour, TargetLook.defaults.colours[0])
			if (offText === '' && !offIsExpression) {
				options[id.underneath] = value(true)
			} else {
				options[id.underneath] = value(false)
				options[id.colour2] = colourFrom(options.offColour, 0x000000)
			}
			if (options.flashMs !== undefined) options[id.rate] = options.flashMs
		}
		for (const old of ['colour', 'flash', 'offColour', 'flashMs']) delete options[old]
		fillDefaults(options, targetLookDefaultValues())
		return true
	}

	return false
}

/*
 * Upgrades for SQ Rebel 4.0.0-rc1-grid.3: the Grid slot dropdown on the level
 * action and the pickup LED.  Existing ones get "None", so they keep using
 * their channel and mix fields exactly as before.
 */

/** The level action gets a Grid slot of "None" */
export function tryAddGridSlotToLevelAction(action: CompanionMigrationAction): boolean {
	if (action.actionId !== 'chlev_to_mix_value' || action.options.gridSlot !== undefined) return false
	action.options.gridSlot = value('none')
	return true
}

/** The pickup LED gets a Grid slot of "None" */
export function tryAddGridSlotToPickupLed(feedback: CompanionMigrationFeedback): boolean {
	if (feedback.feedbackId !== GridFeedbackId.PickupLed || feedback.options.gridSlot !== undefined) return false
	feedback.options.gridSlot = value('none')
	return true
}

/*
 * Upgrades for SQ Rebel 4.0.0-rc1-grid.4.
 */

/** Level actions get the indent options (all off), so Companion 5 runs them (it skips any blank option) */
export function tryAddIndentsToLevelAction(action: CompanionMigrationAction): boolean {
	if (action.actionId !== 'chlev_to_mix_value' || action.options.indent1On !== undefined) return false
	fillDefaults(action.options, indentDefaultValues('fader'))
	return true
}

/**
 * grid.3 fader presets read the fader with `parseVariables("$(cus" + "tom:grid_fader_N_midi_value)")`,
 * which Companion rewrote to `parseVariables("$(<connection>:grid_fader_N_midi_value)")` when the
 * preset was dropped (so it read nothing).  Exactly that, and nothing hand-edited, becomes
 * `getVariable('custom', 'grid_fader_N_midi_value')`.
 */
export function tryFixGrid3FaderValue(action: CompanionMigrationAction): boolean {
	if (action.actionId !== 'chlev_to_mix_value') return false
	const value = action.options.value
	if (value === undefined || !value.isExpression || typeof value.value !== 'string') return false
	const match =
		/^parseVariables\("\$\((?:[^:"()]+|cus" \+ "tom|[^:"()]+" \+ "tom):(grid_fader_\d+_midi_value)\)"\)$/.exec(
			value.value.trim(),
		)
	if (match === null) return false
	action.options.value = { isExpression: true, value: `getVariable('custom', '${match[1]}')` }
	return true
}
