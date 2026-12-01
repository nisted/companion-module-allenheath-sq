import type { CompanionPresetSection } from '@companion-module/base'
import type { SQManifest } from '../manifest.js'
import type { Model } from '../mixer/model.js'
import { mutePresetsSection } from './structure/mutes.js'
import { muteWithLevelSections } from './structure/mute-with-level.js'
import { rebelPresetSections } from './structure/rebel.js'
import { talkbackPresetsSection } from './structure/talkback.js'

export function getPresetsStructure(model: Model, gridSlots: number): CompanionPresetSection<SQManifest>[] {
	return [
		// SQ Rebel's own first (Nige, 30 Nov), then the official module's
		...rebelPresetSections(model, gridSlots),
		mutePresetsSection(model),
		...muteWithLevelSections(model),
		talkbackPresetsSection(model),
	]
}
