SQ Rebel: the official Allen & Heath SQ module 4.0.0-rc1, plus the Rebel additions. Pre-release.

**Don't switch a connection on the official 4.0 module over to this one** (upgrade script order). Connections on 3.1.0, 3.1.1-grid.7, 4.0.0-rc1-grid.1, grid.2, grid.3 or grid.4 are fine.

New in 4.0.0-rc1-grid.5

- **Fixed: blank default LED looks on the connection page.** A connection made before grid.4 had never saved them, so Companion showed every colour as black (the LEDs themselves used the built-in defaults). Upgrading now fills in each blank one with its default; anything already set is kept.

New in 4.0.0-rc1-grid.4

- **A latch belongs to its button**: move a fader button to another channel or mix and its old latch lets go, so coming back can't jump the desk.
- **Indents**: up to four per fader or rotary, each with a level, its own LED look and a "return to" tick. A Grid fader snaps to them (±2 steps), a rotary stops on them (3 extra steps to push past), and a press or long press returns to one.
- **Rotary level** action and presets for endless rotaries: steps from the desk's level, never jumps. Press and long press dropdown: return to indent, channel mute, assign to mix, -inf, select, PFL, follow.
- **Pick menu** preset: one rotary for channel, mix and input processing, the line in use highlighted (layered button).
- **Groups, FX sends and matrices** in the mix lists, and every mix's **master** in the channel lists.
- **Default LED looks on the connection page**, with new white and purple defaults (red, orange, yellow and green kept for the indents); speed-up starts within 60 steps.
- **Fader presets** read the fader with `getVariable('custom', ...)` (Companion leaves it alone on drop), and prefill the hidden channel and mix fields with your `grid_fader_N_midi_channel` / `_mix` variables. Rotate right carries a headline asking you to swap it for Button: Trigger rotate (presets can't carry that).
- **Upgrade**: grid.3 fader buttons whose value was rewritten to `parseVariables("$(SQ:...)")` are fixed.
- **Presets**: SQ Rebel's sections first, one per preset type, left to right by Grid slot.
- **A&H link capture** to a file, with a mark action, for mapping AMM and anything else not yet known.
- **Level at target LED removed** (indents do its job).
- Fuller tooltips, and a step-by-step Intech Grid set-up in the help.

Not tried on a desk yet: Select (built from the desk's own selection message) and assign toggling (sent the way the SQ toggles mutes).

New in 4.0.0-rc1-grid.3

- **Grid slot** on the Grid fader action and the pickup LED: one setting re-points the button to a slot's channel and mix (the channel and mix fields hide). "None" uses the fields, as before, and existing buttons are set to None.
- **`$(SQ:gridN_level)`**: each Grid slot's desk level in dB. The fader presets show it.
- **Fader presets** use the Grid slot setting, and read `custom:grid_fader_N_midi_value` with an expression Companion doesn't rewrite to `SQ:` when the preset's dropped.
- **Release time** defaults to 1000 ms. Existing buttons keep theirs.
- **Fixed: Audio Taper levels between -5 and 0 dB** were sent to the desk wrong (a bug in the official module too), which made a pickup fader let go at about -3 dB.

Already-placed grid.2 fader presets aren't changed: drop them again to get the new version.

New in 4.0.0-rc1-grid.2

- **Intech Grid presets**, per Grid slot: a rotary that picks a channel (turn) and a mix (press, then turn), a fader with pickup and its LED, and a follow-the-selected-channel button. Grid slots are channel + mix pairs kept by the module, with variables and actions of their own.
- **Channel and mix lists** on the Grid action and LED feedbacks, with the desk's channel names. Typed values and expressions still work.
- **LED looks**: every LED state has the same options (effect: solid, flash, alternate, pulse or fade; colour pickers; rate), a switch that shows them, speed-up as the Grid fader gets close to the desk fader, and an own look for "released" (the desk moved the fader away), above and below.
- **A&H remote link** (TCP 51326, the port SQ MixPad uses) alongside MIDI: channel names, the selected channel, and preamp gain, 48V, pad, trim, polarity, HPF, gate, compressor, PEQ, delay, insert and PAFL on every input channel, as actions, feedbacks, variables and presets. Can be set to read only, or off.
- **Action recorder**: mutes and channel levels changed on the desk, and processing changes over the A&H remote link.
- **Set connection settings**: the new pattern. No ticks; anything the action sets shows on the connection page with a Change back tick.
- Connection field labels back to the official module's, plain tooltips, ports shown on the connection page.
- Upgrade scripts carry over old LED colours and flashes, ticked settings, and Set connection settings buttons.

The A&H remote port is undocumented. Its details come from Remora (Stoatworks Labs) and allen-heath-sq-tools (Hannes Rüger), both MIT licensed.
