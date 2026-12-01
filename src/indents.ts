import type { CompanionInputFieldCheckbox, CompanionInputFieldNumber, JsonValue } from '@companion-module/base'
import { connectionLook, IndentLookPrefixes, IndentLooks } from './feedbacks/grid-looks.js'
import { lookDefaultValues, lookOptions, parseNumber, readLook } from './led-look.js'
import type { Indent, IndentSettings } from './pickup.js'

/**
 * Indents: up to four levels on a fader or rotary that you can "feel", like
 * the 0 dB notch on a real fader (Nige, 30 Nov).  Each has an on switch, a
 * level, an LED look (the connection page's default unless customised) and a
 * "return to" tick.  A Grid fader snaps to an indent inside the snap zone; a
 * rotary stops at one and takes the hold steps to push past.
 */

/** The starting levels of indents 1 to 4 (all off to start) */
const StartingDb = [5, 0, -5, -10]

const IndentSnapOptionId = 'indentSnap'
const IndentHoldOptionId = 'indentHold'
const DEFAULT_SNAP_STEPS = 2
const DEFAULT_HOLD_STEPS = 3

const onId = (n: number) => `indent${n}On`
const dbId = (n: number) => `indent${n}Db`
const returnId = (n: number) => `indent${n}Return`

type IndentOption = CompanionInputFieldCheckbox | CompanionInputFieldNumber | ReturnType<typeof lookOptions>[number]

/** Show an option only while indent n is on (and its own rule allows) */
function whileOn(n: number, option: IndentOption): IndentOption {
	const on = `$(options:${onId(n)})`
	return {
		...option,
		isVisibleExpression: option.isVisibleExpression === undefined ? on : `${on} && (${option.isVisibleExpression})`,
	} as IndentOption
}

/**
 * The indent options for a level action or the rotary level.
 *
 * @param kind 'fader' adds the snap zone; 'rotary' the hold steps
 */
export function indentOptions(kind: 'fader' | 'rotary'): IndentOption[] {
	const options: IndentOption[] = []
	const anyOn = IndentLookPrefixes.map((_, i) => `$(options:${onId(i + 1)})`).join(' || ')
	for (let n = 1; n <= 4; n++) {
		const { label, defaults, extras } = IndentLooks[`indent${n}` as (typeof IndentLookPrefixes)[number]]
		options.push(
			{
				type: 'checkbox',
				id: onId(n),
				label: `Indent ${n}`,
				default: false,
				disableAutoExpression: true,
				tooltip: `An indent: a level you can feel, like the 0 dB notch on a real fader. ${
					kind === 'fader'
						? 'A Grid fader inside the snap zone sets exactly this level.'
						: 'Turning stops here, and takes the hold steps to push past.'
				} While the desk sits on it, the LED shows the indent's look. Off: no indent here.`,
			},
			whileOn(n, {
				type: 'number',
				id: dbId(n),
				label: `Indent ${n}: level (dB)`,
				default: StartingDb[n - 1],
				min: -90,
				max: 10,
				step: 0.5,
				allowInvalidValues: true,
				tooltip: `The indent's level in dB, -90 (-inf) to +10. Starts at ${StartingDb[n - 1] > 0 ? '+' : ''}${StartingDb[n - 1]} dB.`,
				expressionDescription: `A level in dB from -90 to 10. Anything else uses ${StartingDb[n - 1]}.`,
			}),
			whileOn(n, {
				type: 'checkbox',
				id: returnId(n),
				label: `Indent ${n}: return to this one`,
				default: false,
				tooltip:
					'Return to indent (a press or long press set to it) sends the level here. Tick one indent per button; if several are ticked, the lowest numbered wins. On a Grid fader, the desk jumps to it and the fader has to catch it again.',
			}),
			...lookOptions(`indent${n}`, label, defaults, extras).map((option) => whileOn(n, option)),
		)
	}
	if (kind === 'fader') {
		options.push({
			type: 'number',
			id: IndentSnapOptionId,
			label: 'Indent snap zone (± fader steps, of 127)',
			default: DEFAULT_SNAP_STEPS,
			min: 0,
			max: 20,
			allowInvalidValues: true,
			isVisibleExpression: anyOn,
			tooltip: `While latched, a Grid fader anywhere within this many steps either side of an indent sets exactly the indent's level, so it's easy to land on. 0 = no snap. Default ${DEFAULT_SNAP_STEPS}.`,
			expressionDescription: `A number from 0 to 20. Anything else uses ${DEFAULT_SNAP_STEPS}.`,
		})
	} else {
		options.push({
			type: 'number',
			id: IndentHoldOptionId,
			label: 'Indent hold (extra steps to push past)',
			default: DEFAULT_HOLD_STEPS,
			min: 0,
			max: 20,
			allowInvalidValues: true,
			isVisibleExpression: anyOn,
			tooltip: `Turning onto an indent stops there; it takes this many more steps the same way to move off it. 0 = no hold (it still stops on the indent). Default ${DEFAULT_HOLD_STEPS}.`,
			expressionDescription: `A number from 0 to 20. Anything else uses ${DEFAULT_HOLD_STEPS}.`,
		})
	}
	return options
}

/** Every indent option at its default (all off), for presets and upgrades */
export function indentDefaultValues(kind: 'fader' | 'rotary'): Record<string, JsonValue> {
	const values: Record<string, JsonValue> = {}
	for (let n = 1; n <= 4; n++) {
		const { defaults, extras } = IndentLooks[`indent${n}` as (typeof IndentLookPrefixes)[number]]
		values[onId(n)] = false
		values[dbId(n)] = StartingDb[n - 1]
		values[returnId(n)] = false
		Object.assign(values, lookDefaultValues(`indent${n}`, defaults, extras))
	}
	if (kind === 'fader') values[IndentSnapOptionId] = DEFAULT_SNAP_STEPS
	else values[IndentHoldOptionId] = DEFAULT_HOLD_STEPS
	return values
}

/** The indents an action's options set up */
export function readIndents(options: Record<string, JsonValue | undefined>, config: unknown): IndentSettings {
	const indents: Indent[] = []
	let returnTaken = false
	for (let n = 1; n <= 4; n++) {
		if (options[onId(n)] !== true) continue
		const prefix = `indent${n}` as (typeof IndentLookPrefixes)[number]
		const { defaults, extras } = IndentLooks[prefix]
		const returnTo = options[returnId(n)] === true && !returnTaken
		if (returnTo) returnTaken = true
		indents.push({
			db: parseNumber(options[dbId(n)], StartingDb[n - 1], -90, 10),
			look: readLook(options, prefix, defaults, extras, connectionLook(config, prefix)),
			returnTo,
		})
	}
	return {
		indents,
		snapSteps: parseNumber(options[IndentSnapOptionId], DEFAULT_SNAP_STEPS, 0, 20),
		holdSteps: Math.round(parseNumber(options[IndentHoldOptionId], DEFAULT_HOLD_STEPS, 0, 20)),
	}
}
