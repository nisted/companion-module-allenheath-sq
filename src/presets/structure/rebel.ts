import type { CompanionPresetSection } from '@companion-module/base'
import { AHParamIds, AHParams } from '../../ahlink/params.js'
import type { SQManifest } from '../../manifest.js'
import type { Model } from '../../mixer/model.js'
import {
	GridSlotFaderPresetId,
	GridSlotFollowPresetId,
	GridSlotMenuPresetId,
	GridSlotRotaryLevelPresetId,
	GridSlotSelectPresetId,
	ProcessingChannelLocalVariableId,
	ProcessingRotaryPresetId,
	ProcessingSwitchPresetId,
	SelectedChannelPresetId,
} from '../definitions/rebel.js'
import type { TemplateValue } from './types.js'

/** SQ Rebel's preset sections: the Grid slots and channel processing */
export function rebelPresetSections(model: Model, slots: number): CompanionPresetSection<SQManifest>[] {
	const numbers = Array.from({ length: slots }, (_, i) => i + 1)

	const channels: TemplateValue[] = [{ name: 'Selected on the desk', value: 'sel' }]
	for (let ch = 1; ch <= model.inputOutputCounts.inputChannel; ch++) channels.push({ name: `CH ${ch}`, value: ch })

	const template = (id: string, name: string, presetId: string) => ({
		id,
		name,
		presetId,
		type: 'template' as const,
		templateVariableName: ProcessingChannelLocalVariableId,
		templateValues: channels,
	})

	const across = `Left to right: Grid slot 1, Grid slot 2 and so on (${slots} slots; change the number on the connection page).`
	const gridSection = (
		id: string,
		name: string,
		description: string,
		presetId: (slot: number) => string,
		keywords: string[],
	): CompanionPresetSection<SQManifest> => ({
		id,
		name,
		description: `${description} ${across}`,
		definitions: [{ id: `${id}-presets`, name, type: 'simple', presets: numbers.map(presetId) }],
		keywords: ['grid', 'intech', 'slot', ...keywords],
	})

	return [
		gridSection(
			'grid-slot-select',
			'Intech Grid: pick channel and mix (rotary)',
			"Turn to pick the channel, press, turn to pick the mix (LR, mixes, groups, FX sends, matrices). Each mix's master sits between its last channel and its first. Hold for a second: return to indent.",
			GridSlotSelectPresetId,
			['rotary', 'channel', 'mix', 'master'],
		),
		gridSection(
			'grid-slot-menu',
			'Intech Grid: pick menu (rotary)',
			"Turn through the items switched on in the button's action (channel and mix to start; processing too if you switch it on), press to go into one, turn to change it, press to set it. The line being used is highlighted (red while the rotary changes a value). Hold for a second: return to indent.",
			GridSlotMenuPresetId,
			['rotary', 'menu', 'channel', 'mix', 'hpf', 'gain'],
		),
		gridSection(
			'grid-slot-fader',
			'Intech Grid: fader with pickup',
			"Link the Grid fader's value to custom:grid_fader_N_midi_value on the Grid surface settings, with its value update interval at 0 and movement per rotate step at 1 (see the help). Rotate right holds a copy of the action: swap it for Button: Trigger rotate (this button, -1) by hand.",
			GridSlotFaderPresetId,
			['fader', 'pickup', 'level', 'indent'],
		),
		gridSection(
			'grid-slot-rotary-level',
			'Intech Grid: rotary level',
			'For a normal (endless) rotary: each turn step moves the level from wherever the desk is now, so nothing jumps. Indents stop it; press (or hold) to return to the indent.',
			GridSlotRotaryLevelPresetId,
			['rotary', 'level', 'encoder', 'indent'],
		),
		gridSection(
			'grid-slot-follow',
			'Intech Grid: follow the selected channel',
			'Press to make the slot follow the channel selected on the desk (over the A&H remote link), press again to stop.',
			GridSlotFollowPresetId,
			['follow', 'selected', 'sel'],
		),
		{
			id: 'channel-processing',
			name: 'Channel processing (A&H remote link)',
			description:
				'Over TCP 51326. Each preset comes for the channel selected on the desk and for every input channel.',
			definitions: [
				template('processing-selected-group', 'Channel name, lit while selected', SelectedChannelPresetId),
				...AHParamIds.map((id) =>
					AHParams[id].kind === 'switch'
						? template(`processing-switch-${id}-group`, AHParams[id].label, ProcessingSwitchPresetId(id))
						: template(`processing-rotary-${id}-group`, `${AHParams[id].label} (rotary)`, ProcessingRotaryPresetId(id)),
				),
			],
			keywords: [
				'gain',
				'preamp',
				'48v',
				'phantom',
				'hpf',
				'gate',
				'compressor',
				'eq',
				'delay',
				'insert',
				'pafl',
				'selected',
			],
		},
	]
}
