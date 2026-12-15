import type { JsonValue, SomeCompanionConfigField } from '@companion-module/base'
import {
	defaultLook,
	type Look,
	type LookDefaults,
	type LookExtras,
	lookDefaultValues,
	lookIds,
	lookOptions,
	readLook,
} from '../led-look.js'
import { DEFAULT_FLASH_MS } from '../pickup.js'
import { PickupLookPrefixes, TargetLookPrefix } from './schemas/grid.js'

const Red = 0xff0000
const Green = 0x00ff00
const Blue = 0x0000ff
const White = 0xffffff
const Black = 0x000000
const Orange = 0xff8000
const Yellow = 0xffff00
const Purple = 0x9900ff

type PickupLookPrefix = (typeof PickupLookPrefixes)[number]

/** The indent looks: indent1 to indent4 */
export const IndentLookPrefixes = ['indent1', 'indent2', 'indent3', 'indent4'] as const
type IndentLookPrefix = (typeof IndentLookPrefixes)[number]

/** Every LED state with a default on the connection page */
type DefaultLookId = PickupLookPrefix | IndentLookPrefix

interface LookSpec {
	label: string
	defaults: LookDefaults
	extras: LookExtras
}

/**
 * Each pickup LED state: how it's shown, and its built-in default (the
 * starting value of its default on the connection page).  grid.4 defaults
 * (Nige, 30 Nov): white and purple for the pickup states, so red, orange,
 * yellow and green are free for the indents.
 */
export const PickupLooks: Record<PickupLookPrefix, LookSpec> = {
	below: {
		label: 'Below desk level',
		defaults: {
			effect: 'flash',
			colours: [White, Black, Purple, Blue],
			rateMs: DEFAULT_FLASH_MS,
			underneath: false,
			approach: { fastestMs: 40, fromSteps: 60 },
		},
		extras: { approach: true },
	},
	above: {
		label: 'Above desk level',
		defaults: {
			effect: 'pulse',
			colours: [White, Black, Purple, Blue],
			rateMs: DEFAULT_FLASH_MS,
			underneath: false,
			approach: { fastestMs: 80, fromSteps: 60 },
		},
		extras: { approach: true },
	},
	releasedBelow: {
		label: 'Released, below desk level',
		defaults: {
			effect: 'alternate',
			colours: [White, Purple, Blue, Black],
			rateMs: DEFAULT_FLASH_MS,
			underneath: false,
			approach: { fastestMs: 40, fromSteps: 60 },
		},
		extras: { approach: true },
	},
	releasedAbove: {
		label: 'Released, above desk level',
		defaults: {
			effect: 'fade',
			colours: [White, Purple, Blue, Black],
			rateMs: DEFAULT_FLASH_MS,
			underneath: false,
			approach: { fastestMs: 80, fromSteps: 60 },
		},
		extras: { approach: true },
	},
	catch: {
		label: 'Catching',
		defaults: { effect: 'flash', colours: [Purple, Black, White, Blue], rateMs: 40, underneath: false },
		extras: {},
	},
	tracking: {
		label: 'Tracking',
		defaults: { effect: 'solid', colours: [Purple, Black, White, Blue], rateMs: DEFAULT_FLASH_MS, underneath: false },
		extras: {},
	},
}

/** Each indent's built-in default look: fading between purple and its own colour */
export const IndentLooks: Record<IndentLookPrefix, LookSpec> = {
	indent1: {
		label: 'Indent 1',
		defaults: { effect: 'fade', colours: [Purple, Red, White, Black], rateMs: 150, underneath: false },
		extras: {},
	},
	indent2: {
		label: 'Indent 2',
		defaults: { effect: 'fade', colours: [Purple, Orange, White, Black], rateMs: 150, underneath: false },
		extras: {},
	},
	indent3: {
		label: 'Indent 3',
		defaults: { effect: 'fade', colours: [Purple, Yellow, White, Black], rateMs: 150, underneath: false },
		extras: {},
	},
	indent4: {
		label: 'Indent 4',
		defaults: { effect: 'fade', colours: [Purple, Green, White, Black], rateMs: 150, underneath: false },
		extras: {},
	},
}

const AllLooks: Record<DefaultLookId, LookSpec> = { ...PickupLooks, ...IndentLooks }

/** A default look's config field id prefix: `led_below` */
function configPrefix(id: DefaultLookId): string {
	return `led_${id}`
}

/**
 * The connection page fields for the default LED looks: every pickup state and
 * indent, each with its effect, colours and rate (no Customise switch: these
 * are the defaults).  A button's state shows its default here until its own
 * Customise switch is turned on.
 */
export function ledDefaultConfigFields(): SomeCompanionConfigField[] {
	const fields: SomeCompanionConfigField[] = [
		{
			type: 'static-text',
			id: 'led_defaults_info',
			width: 12,
			label: 'Default LED looks',
			value:
				"How the Grid fader pickup LED and the indent LEDs look unless a button's own <b>customise</b> switch is on. Change one here and every button using the default follows.",
		},
	]
	for (const id of Object.keys(AllLooks) as DefaultLookId[]) {
		const { label, defaults, extras } = AllLooks[id]
		const prefix = configPrefix(id)
		const custom = `$(options:${lookIds(prefix).custom})`
		for (const option of lookOptions(prefix, label, defaults, extras).slice(1)) {
			const field: Record<string, unknown> = { ...option, width: 4 }
			delete field.allowInvalidValues
			delete field.expressionDescription
			delete field.disableAutoExpression
			if (typeof field.isVisibleExpression === 'string') {
				field.isVisibleExpression = field.isVisibleExpression.split(custom).join('true')
			}
			fields.push(field as unknown as SomeCompanionConfigField)
		}
	}
	return fields
}

/**
 * Upgrade: a connection made before grid.4 has never saved the default LED
 * looks, so the connection page shows them blank (Companion shows a blank
 * colour as black).  Fill every missing one with its built-in default; values
 * already set are left alone.
 */
export function tryFillLedDefaultsInConfig(config: Record<string, unknown>): boolean {
	let changed = false
	for (const id of Object.keys(AllLooks) as DefaultLookId[]) {
		const { defaults, extras } = AllLooks[id]
		const prefix = configPrefix(id)
		const custom = lookIds(prefix).custom
		for (const [key, value] of Object.entries(lookDefaultValues(prefix, defaults, extras))) {
			if (key === custom) continue
			if (config[key] === undefined || config[key] === null || config[key] === '') {
				config[key] = value
				changed = true
			}
		}
	}
	return changed
}

/** The connection page's default look for a state */
export function connectionLook(config: unknown, id: DefaultLookId): Look {
	const { defaults, extras } = AllLooks[id]
	const prefix = configPrefix(id)
	const raw = (config ?? {}) as Record<string, JsonValue | undefined>
	const values: Record<string, JsonValue | undefined> = { ...lookDefaultValues(prefix, defaults, extras) }
	for (const key of Object.keys(values)) if (raw[key] !== undefined) values[key] = raw[key]
	values[lookIds(prefix).custom] = true
	try {
		return readLook(values, prefix, defaults, extras)
	} catch (_e) {
		return defaultLook(defaults)
	}
}

/** The removed level-at-target LED's old default look (for the grid.2 upgrade only) */
export const TargetLook: LookSpec = {
	label: 'At target',
	defaults: { effect: 'solid', colours: [Blue, Black, Green, White], rateMs: DEFAULT_FLASH_MS, underneath: true },
	extras: {},
}

/** Every look option of the old level-at-target LED, at its defaults (for the grid.2 upgrade only) */
export function targetLookDefaultValues(): Record<string, JsonValue> {
	return lookDefaultValues(TargetLookPrefix, TargetLook.defaults, TargetLook.extras)
}

/** Every look option of the pickup LED, at its defaults (Customise off) */
export function pickupLookDefaultValues(): Record<string, JsonValue> {
	let values: Record<string, JsonValue> = {}
	for (const prefix of PickupLookPrefixes) {
		const { defaults, extras } = PickupLooks[prefix]
		values = { ...values, ...lookDefaultValues(prefix, defaults, extras) }
	}
	return values
}
