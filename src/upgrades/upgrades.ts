import { EmptyUpgradeScript } from '@companion-module/base'
import { tryFixFXRLevelInFXSIdTypo } from '../actions/level.js'
import { tryMakeMuteItemOneIndexed, tryTrimMuteLROptions } from '../actions/mute.js'
import {
	tryConvertOldLevelToOutputActionToSinkSpecific,
	tryMakeOutputLevelItemOneIndexed,
} from '../actions/output/level.js'
import {
	tryConvertOldPanToOutputActionToSinkSpecific,
	tryMakeOutputPanBalanceItemOneIndexed,
} from '../actions/output/pan-balance.js'
import { tryCoalesceSceneRecallActions } from '../actions/scene.js'
import { tryMakeSoftKeyOneIndexed } from '../actions/softkey.js'
import { tryMakeSourceSinkOptionsUserFriendly } from '../actions/user-friendly-sources-sinks.js'
import {
	tryEnsureLabelInConfig,
	tryEnsureModelOptionInConfig,
	tryMoveByActionTicksToSetFlags,
	tryRemoveUnnecessaryLabelInConfig,
	tryRenameVariousConfigIds,
} from '../config.js'
import {
	ExpressionlessActionAndFeedbackUpdater,
	ExpressionlessActionUpdater,
	ExpressionlessFeedbackUpdater,
} from './expressionless-updaters.js'
import { tryFillLedDefaultsInConfig } from '../feedbacks/grid-looks.js'
import { tryMakeMuteFeedbackItemOneIndexed, tryRemoveChannelFromMuteLRFeedback } from '../feedbacks/mute.js'
import {
	tryMoveGridActionChannelMixToText,
	tryMoveGridFeedbackChannelMixToText,
	tryUpgradeGridActionTo4,
	tryUpgradeGridFeedbackTo4,
} from './grid.js'
import { tryUpdateAllLRMixEncodings } from '../mixer/lr.js'
import {
	tryAddGridSlotToLevelAction,
	tryAddGridSlotToPickupLed,
	tryAddIndentsToLevelAction,
	tryFixGrid3FaderValue,
	tryFillConnectionSetOptions,
	tryUpgradeGridLedLooks,
} from './rebel.js'
import type { UpgradeScript } from './types.js'
import { ActionUpdater, ConfigUpdater, FeedbackUpdater } from './updaters.js'

export const UpgradeScripts = [
	EmptyUpgradeScript,
	ExpressionlessActionUpdater(tryCoalesceSceneRecallActions),
	ConfigUpdater(tryEnsureModelOptionInConfig),
	ConfigUpdater(tryEnsureLabelInConfig),
	ExpressionlessActionUpdater(tryConvertOldLevelToOutputActionToSinkSpecific),
	ExpressionlessActionUpdater(tryConvertOldPanToOutputActionToSinkSpecific),
	// ...yes, we added the `'label'` config option above because we thought it
	// was the only way to get the instance label, and now we're removing it
	// because there in fact *is* a way to get that label without requiring that
	// users redundantly specify it.  So it goes.
	ConfigUpdater(tryRemoveUnnecessaryLabelInConfig),
	ExpressionlessActionUpdater(tryUpdateAllLRMixEncodings),
	ExpressionlessActionUpdater(tryFixFXRLevelInFXSIdTypo),
	ConfigUpdater(tryRenameVariousConfigIds),
	// Grid additions (Nige's fork): this slot is 3.1.1-grid.7's own upgrade
	// script, which came straight after v3.1.0's ten.  Keeping it here, as a
	// single script, means connections coming from grid.7 (already at this
	// index) still run every one of 4.0's scripts below.  Connections coming
	// from the official v3.1.0 run it too, and it does nothing for them.
	ExpressionlessActionAndFeedbackUpdater(tryMoveGridActionChannelMixToText, tryMoveGridFeedbackChannelMixToText),
	// Meticulously update every formerly zero-based option value to one-based,
	// because a great many options, in order to be selectable by expression, need
	// to be user-understandable.  Boo-urns!
	ExpressionlessActionUpdater(tryMakeSoftKeyOneIndexed),
	ExpressionlessActionUpdater(tryMakeMuteItemOneIndexed),
	ExpressionlessActionUpdater(tryTrimMuteLROptions),
	ExpressionlessActionUpdater(tryMakeOutputLevelItemOneIndexed),
	ExpressionlessActionUpdater(tryMakeOutputPanBalanceItemOneIndexed),
	ExpressionlessFeedbackUpdater(tryRemoveChannelFromMuteLRFeedback),
	ExpressionlessFeedbackUpdater(tryMakeMuteFeedbackItemOneIndexed),
	ExpressionlessActionUpdater(tryMakeSourceSinkOptionsUserFriendly),
	// Here endeth meticulous, exhaustive updating of all zero-indexed option
	// values to one-indexed.

	// EXPRESSIONLESS UPDATERS ARE FORBIDDEN AFTER THIS POINT

	// Grid additions: grid.7's channel/mix text boxes become 4.0's channel
	// number and mix dropdown (expressions where there were variables), and
	// its number text boxes become number fields.
	ActionUpdater(tryUpgradeGridActionTo4),
	FeedbackUpdater(tryUpgradeGridFeedbackTo4),

	// SQ Rebel 4.0.0-rc1-grid.2: the new 'Set connection settings' pattern
	// (ticks become "set by an action" flags; the action offers every field),
	// and the Grid LED feedbacks' new look options.
	ConfigUpdater(tryMoveByActionTicksToSetFlags),
	ActionUpdater(tryFillConnectionSetOptions),
	FeedbackUpdater(tryUpgradeGridLedLooks),

	// SQ Rebel 4.0.0-rc1-grid.3: the Grid slot dropdown ("None" for existing
	// level actions and pickup LEDs, so they keep using their fields).
	ActionUpdater(tryAddGridSlotToLevelAction),
	FeedbackUpdater(tryAddGridSlotToPickupLed),

	// SQ Rebel 4.0.0-rc1-grid.4: indent options on level actions (all off),
	// and grid.3 fader buttons' broken parseVariables() value fixed.
	ActionUpdater(tryAddIndentsToLevelAction),
	ActionUpdater(tryFixGrid3FaderValue),

	// SQ Rebel 4.0.0-rc1-grid.5: connections made before grid.4 get the
	// default LED looks filled in on the connection page (they showed blank).
	ConfigUpdater((config) => tryFillLedDefaultsInConfig(config)),
] satisfies UpgradeScript[]
