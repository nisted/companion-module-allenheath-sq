import type { JsonValue } from '@companion-module/base'
import type { Equal, Expect } from 'type-testing'

/**
 * SQ Rebel grid.4 actions: the rotary level (turn and press), the pick menu,
 * and the A&H link capture mark.
 */
export const Grid4ActionId = {
	RotaryLevel: 'rotary_level',
	RotaryPress: 'rotary_press',
	PickMenu: 'grid_menu',
	CaptureMark: 'ah_capture_mark',
} as const

export type Grid4ActionId = (typeof Grid4ActionId)[keyof typeof Grid4ActionId]

/** What a rotary's press (or long press) does */
export const PressFunctions = [
	{ id: 'return', label: 'Return to indent' },
	{ id: 'mute', label: 'Channel mute toggle' },
	{ id: 'assign', label: 'Assign to mix toggle' },
	{ id: 'minusInf', label: 'Go to -inf' },
	{ id: 'select', label: 'Select (on the desk)' },
	{ id: 'pfl', label: 'PFL toggle' },
	{ id: 'follow', label: 'Follow the selected channel (on/off)' },
] as const

export type PressFunction = (typeof PressFunctions)[number]['id']

/** Options with dynamic ids (indents and their looks, menu switches) */
type Loose = { [key: string]: JsonValue | undefined }

type ChannelMix = {
	gridSlot: number | string
	source: number | string
	sink: number | string
}

export type Grid4Actions = {
	[Grid4ActionId.RotaryLevel]: {
		options: ChannelMix & { direction: 'up' | 'down'; steps: number | string } & Loose
	}
	[Grid4ActionId.RotaryPress]: {
		options: ChannelMix & { function: PressFunction } & Loose
	}
	[Grid4ActionId.PickMenu]: {
		options: { slot: number | string; event: 'left' | 'right' | 'press' } & Loose
	}
	[Grid4ActionId.CaptureMark]: {
		options: { label: string }
	}
}

type assert_AllGrid4ActionsAccountedFor = Expect<Equal<keyof Grid4Actions, Grid4ActionId>>
