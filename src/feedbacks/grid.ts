import type {
	CompanionAdvancedFeedbackResult,
	CompanionFeedbackDefinitions,
	DropdownChoice,
	JsonValue,
} from '@companion-module/base'
import {
	gridInputChannelOption,
	gridLevelNRPN,
	gridMixOption,
	gridSlotChoiceOption,
	onlyWithoutSlot,
	optionText,
	slotOrFields,
} from '../actions/grid-level.js'
import type { sqInstance } from '../instance.js'
import { drawLook, forgetLook, isMoving, type Look, lookOptions, readLook, scaleColour } from '../led-look.js'
import type { Mixer } from '../mixer/mixer.js'
import { levelKey, type PickupLed, pickupFor } from '../pickup.js'
import { connectionLook, PickupLooks } from './grid-looks.js'
import {
	GridFeedbackId,
	GridFeedbackInputChannelOptionId,
	GridFeedbackMixOptionId,
	type GridFeedbacks,
	GridFeedbackTrackingBrightnessOptionId,
	GridFeedbackValueOptionId,
	PickupLookPrefixes,
} from './schemas/grid.js'

type Options = Record<string, JsonValue | undefined>

/** What each pickup state means, for the tooltips */
const StateMeaning: Record<Exclude<PickupLed, 'indent'>, string> = {
	below: "Below: the Grid fader is under the desk level and hasn't caught it.",
	above: "Above: the Grid fader is over the desk level and hasn't caught it.",
	releasedBelow:
		'Released, below: the desk was moved away while latched, so the Grid fader let go; it is now under the desk level.',
	releasedAbove:
		'Released, above: the desk was moved away while latched, so the Grid fader let go; it is now over the desk level.',
	catch: 'Catching: the Grid fader is inside the catch band and waiting out the dwell time before it takes over.',
	tracking:
		"Tracking: latched, the desk level follows the Grid fader. (While the desk sits on one of the indents, the indent's look shows instead.)",
}

/**
 * The pickup LED's look for a state: the button's own if Customise is on,
 * otherwise the connection page's default for it.
 */
function pickupLook(instance: sqInstance, options: Options, led: Exclude<PickupLed, 'indent'>): Look {
	const own = PickupLooks[led]
	return readLook(options, led, own.defaults, own.extras, connectionLook(instance.config, led))
}

/**
 * The Grid additions' LED feedbacks: where a pickup fader is up to, and
 * whether a level is at its mark.
 */
export function gridFeedbacks(
	instance: sqInstance,
	mixer: Mixer,
	_mixesAndLR: DropdownChoice[],
): CompanionFeedbackDefinitions<GridFeedbacks> {
	const model = mixer.model

	const channelOption = gridInputChannelOption(GridFeedbackInputChannelOptionId, instance, model)
	const mixOption = gridMixOption(GridFeedbackMixOptionId, instance, model)

	return {
		[GridFeedbackId.PickupLed]: {
			type: 'advanced',
			name: 'Grid fader pickup LED',
			description:
				"Background colour for a fader using pickup mode, showing where it's up to. Each state has a default look; turn on Customise to choose its effect, colours and rate.",
			affectedProperties: ['bgcolor'],
			options: [
				gridSlotChoiceOption('gridSlot', instance),
				{ ...channelOption, isVisibleExpression: onlyWithoutSlot('gridSlot') },
				{ ...mixOption, isVisibleExpression: onlyWithoutSlot('gridSlot') },
				{
					type: 'textinput',
					label: 'Fader value',
					id: GridFeedbackValueOptionId,
					default: '',
					useVariables: true,
					tooltip:
						"The fader's value (0-127), the same as the action's Value. Blank = the value the level action for this channel and mix last had (the Grid presets leave it blank, so it can't get out of step).",
				},
				...PickupLookPrefixes.flatMap((prefix) => {
					const { label, defaults, extras } = PickupLooks[prefix]
					const options = lookOptions(prefix, label, defaults, extras)
					if (prefix === 'releasedBelow' || prefix === 'releasedAbove') {
						// Off = the below/above look, not a default of its own
						options[0] = {
							...options[0],
							label: `${label}: own look`,
							tooltip: `Off: shown with the ${prefix === 'releasedBelow' ? 'below' : 'above'} desk level look. On: a look of its own, for when the desk fader has been moved away and the Grid fader is no longer latched.`,
						}
					}
					return options
				}),
				{
					type: 'checkbox',
					label: 'Tracking: brightness follows the fader',
					id: GridFeedbackTrackingBrightnessOptionId,
					default: true,
					tooltip:
						"While tracking (and not on an indent), the LED's brightness follows the Grid fader: off at 0, full at 127. Off: always full brightness.",
				},
			],
			callback: (feedback): CompanionAdvancedFeedbackResult => {
				const { options } = feedback
				const { channel, mix } = slotOrFields(
					instance,
					options.gridSlot,
					options[GridFeedbackInputChannelOptionId],
					options[GridFeedbackMixOptionId],
				)
				if (channel === null || mix === null) {
					return {}
				}
				const nrpn = gridLevelNRPN(instance, model, channel, mix)
				if (nrpn === null) {
					return {}
				}

				const raw = optionText(options[GridFeedbackValueOptionId])
				const n = Number(raw)
				const incoming = raw === '' || Number.isNaN(n) ? undefined : n
				const pickup = pickupFor(instance)
				const { led, position, distance, indent } = pickup.ledState(levelKey(nrpn), incoming)
				const look =
					led === 'indent' && indent !== undefined
						? indent.look
						: pickupLook(instance, options, led === 'indent' ? 'tracking' : led)
				if (isMoving(look)) pickup.noteAnimating()

				const colour = drawLook(look, feedback.id, distance)
				if (colour === undefined) return {}
				if (led === 'tracking' && options[GridFeedbackTrackingBrightnessOptionId] !== false) {
					return { bgcolor: scaleColour(colour, position / 127) }
				}
				return { bgcolor: colour }
			},
			unsubscribe: (feedback) => {
				forgetLook(feedback.id)
			},
		},
		[GridFeedbackId.IndentLed]: {
			type: 'advanced',
			name: 'Indent LED',
			description:
				"Background colour while the desk level sits on one of the indents a fader or rotary level button set for this channel and mix: that indent's look. Nothing otherwise. The rotary level presets use it.",
			affectedProperties: ['bgcolor'],
			options: [
				gridSlotChoiceOption('gridSlot', instance),
				{ ...channelOption, isVisibleExpression: onlyWithoutSlot('gridSlot') },
				{ ...mixOption, isVisibleExpression: onlyWithoutSlot('gridSlot') },
			],
			callback: (feedback): CompanionAdvancedFeedbackResult => {
				const { options } = feedback
				const { channel, mix } = slotOrFields(
					instance,
					options.gridSlot,
					options[GridFeedbackInputChannelOptionId],
					options[GridFeedbackMixOptionId],
				)
				if (channel === null || mix === null) return {}
				const nrpn = gridLevelNRPN(instance, model, channel, mix)
				if (nrpn === null) return {}
				const pickup = pickupFor(instance)
				const on = pickup.onIndent(levelKey(nrpn))
				if (on === null) return {}
				if (isMoving(on.indent.look)) pickup.noteAnimating()
				const colour = drawLook(on.indent.look, feedback.id)
				return colour === undefined ? {} : { bgcolor: colour }
			},
			unsubscribe: (feedback) => {
				forgetLook(feedback.id)
			},
		},
	}
}
