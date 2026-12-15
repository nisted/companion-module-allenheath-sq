# Allen & Heath SQ module

Controls the Allen & Heath SQ.

## Functions:

- Mute Channel, Group, Mix, FX, MuteGroup, DCA, Matrix
- Fader Level
- Panning, Balance Level
- Soft Keys
- Soft Rotary (SQ6/SQ7 - no referring in this version)
- Recall Scene
- Assign channel to Mix, Group, FX send
- Assign group to Mix, FX send, Matrix
- Assign FX return to Mix, Group, FX send
- Assign Mix to Matrix

## Special Functions:

- Current scene display variable
- Scene recall variable (usable in triggers to respond to scene recalls)
- Current dB Fader Level display variables
- Current Pan level display variables
- Talkback macro
- Scene step increment
- Intech Grid fader control with pickup, LED feedbacks and ready-made presets (see "Grid additions" below)
- Channel names, the selected channel and channel processing (preamp, HPF, gate, compressor, PEQ, delay, insert, PAFL) over the A&H remote link (see "A&H remote link" below)
- Action recorder support for changes made on the desk
- Connection settings changed from a button, a trigger or a variable (see "Changing the connection settings from an action" below)

New in v.3.0.0

- Fix scene recalling if the mixer MIDI channel isn't 1
- Add Step +/-0.1dB choices for setting signal levels
- Permit setting signal levels between -85dB and -40dB
- Make setting signal level to +10dB work
- Make assigning the LR mix to matrixes work correctly
- Allow setting the pan/balance of matrix 3 used as an output
- Make setting the pan/balance of LR in a matrix work
- Add an action to make active/inactive an FX return in LR/mixes
- Define pan/balance variables on-demand as pan/balance change messages are sent by the mixer
- Restart module instances in response to configuration changes only if absolutely required
- Add a `sceneRecalledTrigger` variable whose value changes every time a scene is recalled, suitable for use in triggers
- Ensure output pan/balance variables are appropriately changed when an output pan/balance is changed in the mixer

New in v.2.0.0 (not released)

- Convert to Companion v3 format

New in v.1.1.0

- Add listener for MIDI inbound data
- Add function to auto-set button status from status of the mute button on SQ
  (first MIDI data from console send all mute status to Companion)

New in v.1.2.0

- Add feedback for all "mute" actions

New in v.1.2.3

- Add presets for "mute" actions and "talkback"

New in v.1.2.5

- Add scene step and current scene display

New in v.1.2.6

- Improved code
- Add fader step increment
- Add fader level dB get

New in v.1.2.7

- Improved TCP connection
- Fix dB value display

New in v.1.3.0

- Change Mute logics
- Change dB Fader Level logics
- Add Current Scene variable
- Add all dB Fader Level variables
- New presets
- Improved receiving data function
- Cleaning the code

New in v.1.3.1

- Beautify code
- Fix level variables

New in v.1.3.2

- Fix DCA level output

New in v.1.3.3

- Add "Last dB value"
- Add fading option

New in v.1.3.4

- Improve fader level
- Improve pan level
- Improve fading
- Add Pan step increment
- Add Pan level variables

New in v.1.3.5

- Improve dB level
- Add MIDI channel configuration
- Add Retrieve status configuration

New in v.1.3.6

- Converted code to new upgrade script

New in v.1.3.7

- Corrected sqconfig.json
- Corrected status request
- Add missing upgrade script for 1.3.5

New in v.1.3.8

- Fix issue #25

New in v.1.3.9

- Fix issue #28
- Fix issue #31
- Corrected some stuff

Created by referring to all controls in the "SQ Midi Protocol Issue 3 - Firmware v. 1.5.0 or later" manual.

Current version: 4.0.0-rc1-grid.5 (the official 4.0.0-rc1, plus the SQ Rebel additions below)

New in 4.0.0-rc1-grid.5

- **Fixed: blank default LED looks on the connection page**: a connection made before grid.4 showed every colour as black. Upgrading fills in each blank one with its built-in default; anything you'd already set is kept

New in 4.0.0-rc1-grid.4

- **A latch belongs to its button**: move a fader button to another channel or mix and the old latch lets go, so coming back can't jump the desk
- **Indents**: up to four levels you can feel on each fader and rotary, with their own LED looks; a Grid fader snaps to them, a rotary stops on them, and a press can return to one
- **Rotary level**: for endless rotaries, stepping from the desk's level, with a press (and long press) dropdown: return to indent, mute, assign, -inf, select, PFL, follow
- **Pick menu**: one rotary for channel, mix and input processing, with the line in use highlighted
- **More to control**: groups, FX sends and matrices in the mix lists, and every mix's master
- **Default LED looks on the connection page** (new white and purple defaults), with the speed-up starting within 60 steps
- **Fader presets** read the fader (and the hidden channel and mix fields) with `getVariable()`, which Companion leaves alone; grid.3 fader buttons are fixed on update
- **Presets**: the Grid sections first, one per preset type, left to right by Grid slot
- **A&H link capture** to a file, with a mark action, for mapping controls the module doesn't know yet (AMM, say)
- The Level at target LED is gone (indents do its job)
- Fuller tooltips everywhere, and a step-by-step Grid set-up below

New in 4.0.0-rc1-grid.3

- **Grid slot** on the Grid fader action and the pickup LED: pick a slot and it uses that slot's channel and mix (the channel and mix fields hide). "None" uses the fields, as before
- `$(SQ:gridN_level)`: each Grid slot's desk level in dB
- The fader presets use the Grid slot setting and read the fader value with an expression, so dropping one no longer turns `custom:` into `SQ:`
- Release time now defaults to 1000 ms (existing buttons keep what they had)
- Fixed: with the Audio Taper fader law, levels between -5 dB and 0 dB were sent wrong, so a pickup fader let go at about -3 dB. Also wrong in the official module

New in 4.0.0-rc1-grid.2

- Grid presets: a rotary that picks a channel and a mix, a fader with pickup and its LED, and a follow-the-selected-channel button, for each Grid slot
- Channel and mix are lists on the Grid action and LED feedbacks, showing the desk's channel names; you can still type a value or use an expression
- LED looks: every LED state has the same set of options (effect, colours by colour picker, rate), plus speed-up as the fader gets close and a look of its own for "released"
- The A&H remote link (TCP 51326): channel names, the selected channel, and channel processing actions, feedbacks, variables and presets
- Action recorder: mutes and channel levels changed on the desk, and processing changes over the A&H remote link
- The new **Set connection settings** pattern: no ticks on the connection page; anything the action sets shows there with a **Change back** tick
- Connection field labels back to the official module's; the port numbers are shown on the connection page

## Configuring:

### New instance

First step after adding SQ instance is to setting it up:

- Name: the name you want
- Target IP: IP to reach your SQ (needs on the same net)
- Model: your SQ model
- NRPN Fader Law: same as your MIDI configuration on console !! IMPORTANT !!
- Default talkback...: channel number where is connected your talkback microphone
- MIDI channel: MIDI channel used to communicate with SQ !! IMPORTANT !!
- Retrieve console...: Modality to retrieve console status
- A&H remote link (port 51326): channel names, the selected channel and channel processing (see "A&H remote link" below). On by default
- Allow changes over the A&H remote link: lets actions change processing. Off = read only. On by default
- Grid slots: how many Grid slots there are (see "Grid slots" below). Default 8

Ports: TCP 51325 (MIDI over TCP/IP, fixed by the desk), and TCP 51326 when the A&H remote link is on.

### Soft keys 9 - 16 on SQ5

To configure soft keys 9 - 16 on SQ5 you have to use MixPad application. After initially configuration, all settings will be stored in SQ memory until next configuration or console reset. To avoid deleting the soft key configuration when change scene, set "block" in Scenes Global Filter.

## How to:

### Scene step and current scene display

"Scene step" admits a value between -50 and 50 in order to create forward and rewind scene call.
"Current scene" set the current scene of your console to Companion into a variable (from version 1.3.0) then you'll be able to use it on any button text field. The value of the variable will be updating on first scene change performed by SQ or Companion. If your console starts with a scene other than 1, set the number in the option of the button, the press that button to setting up your starts current scene. To recall the variable on a button, type on button text field <b>$(</b> and Companion show you a list of SQ variables, then select "Scene - Current" (or digit <b>$(SQ:currentScene)</b>).

### Fader step increment

There are two specific values on level drop-down menu (at the top) when you configuring fader level.

### Displaying fader level (dB Level)

From version 1.3.0 fader dB level being a variable. Like the current scene variable, you you'll be able to use it on any button text field and the value will be updating on every level change on the console (or via Companion). To use the variable, start typing <b>$(</b> on button text field and Companion show you a list of SQ variables, then select a level dB you want. If you want to use multi-line text, using <b>\n</b> for a new line.

Example: Showing up a dB fader level (-2) from channel 1 (Mic) to LR

Mic\n$(SQ:level_64_0) dB

the button show on display:

     Mic
    -2 dB

On same button, if you want, you can attach a Mute function for channel 1.

### Last dB value

This option set at the release action of a Fader Level allows you to return to the last dB value level of that fader.
Example: If the fader level was +2 dB and you want to momentarily set it to -20 dB, set the Press / On action fader level option to "-20 dB", then the Release / Off action of the fader level option to "Last dB value". When the button is pressed the level drops to -20 dB and when the button is released the level returns to +2 dB.

### Fading

This option available on any fader level allow you to reach set dB fader level using fading in/out mode. The speed of the fader route is selectable between 1 and 3 seconds.

### Pan display level

When configuring a button with one of the Pan functions appear an only read option that shows name of variable to use on button text to show up value of Pan/Balance. After select option for input and destination you need to press configuring button once to refresh variable value before use it.

## Grid additions

This version has extras on top of the official module, so hardware faders and rotaries (an Intech Grid, say) can drive SQ levels without nasty jumps: the Grid fader action with pickup and indents, the rotary level, the Grid slots and their pick rotaries, LED feedbacks, and presets that put it all together.

### Setting up an Intech Grid, step by step

You need two modules: **Intech Studio Grid** (the surface) and **Allen & Heath SQ** (SQ Rebel). Both are in the Rebels bundle (**Modules > Import offline module bundle**).

1. **Get the Grid talking to Companion.** In Grid Editor, put each module on its default configuration, paste the Intech Grid setup script into the **System** element's **Setup** event, and store it (the Intech Grid module's help has the script and the details). Close Grid Editor, then plug the Grid into the Companion computer. It shows up under **Surfaces**.
2. **Set the Grid's surface settings.** In **Surfaces**, open the Grid's settings and set:
   - **Fader/pot movement per rotate step**: `1`, so every fader step runs the fader's actions.
   - **Fader value update interval (ms)**: `0`, so the fader's value is always up to date when its actions run.
3. **Make a custom variable for each fader.** In **Variables > Custom variables**, add one per fader, numbered to match the Grid slot it will drive: `grid_fader_1_midi_value`, `grid_fader_2_midi_value` and so on. (Only want your own channel and mix variables, with the Grid slot set to "None"? Make `grid_fader_N_midi_channel` and `grid_fader_N_midi_mix` too: the fader presets already read them.)
4. **Link each fader to its variable.** Back in the Grid's surface settings, each fader and pot has a value variable: pick `grid_fader_N_midi_value` for fader N. Moving the fader now changes that custom variable (0 to 127).
5. **Drop the presets.** In **Presets**, the **Intech Grid** sections run left to right as Grid slot 1, 2 and so on:
   - **fader with pickup** on each fader's button,
   - **pick channel and mix** (or **pick menu**) on a rotary to choose what that fader drives,
   - **rotary level** on any endless rotary that should change a level,
   - **follow the selected channel** on a key, if you want a slot to follow SEL on the desk.
6. **On the fader button, swap rotate right (optional but tidy).** Companion won't let a preset carry **Button: Trigger rotate**, so the fader preset has the same level action on rotate left and rotate right. Its rotate right copy is headed "Delete this action and replace with Button: Trigger rotate". Do just that: delete it, add **internal: Button: Trigger rotate** with location `$(this:page)/$(this:row)/$(this:column)` and amount `-1`. Then the level action only lives in one place.
7. **Check it.** Move a fader: its button shows the channel, mix and level, and the LED shows where pickup is up to (white flashing below the desk level, white pulsing above, purple flashing when it's catching, solid purple when it's yours).

### The presets

All in **Presets**, at the top of the list. Each section has one preset per Grid slot, running left to right as Grid slot 1, Grid slot 2 and so on (the number of slots is on the connection page).

- **Intech Grid: pick channel and mix (rotary)**: turn to pick the slot's channel. Press, and turning picks the mix: LR, the mixes, the groups, the FX sends and the matrices. Press again to go back to channels. Red background = picking the channel, blue = picking the mix, yellow text = the slot is following the desk's selected channel. Each mix's **master** sits between its last channel and its first, so wrapping round reaches it. **Hold for a second**: return to indent.
- **Intech Grid: pick menu (rotary)**: one rotary that rolls round whichever items are switched on in its action (channel and mix to start with; processing too if you switch it on). Press to go into an item, turn to change it, press to set it. The line in use is highlighted, blue while choosing and red while the rotary is changing a value. **Hold for a second**: return to indent. More below.
- **Intech Grid: fader with pickup**: drives the slot's channel in the slot's mix with pickup, and the LED shows where it's up to. The button shows the channel, the mix and the level. It reads the fader with `getVariable('custom', 'grid_fader_N_midi_value')` (Companion rewrites `$(custom:...)` in presets, but leaves this alone).
- **Intech Grid: rotary level**: for a normal endless rotary. Each step moves the level from wherever the desk is now, so nothing ever jumps and there's nothing to catch. Press, or hold for a second: return to indent. The background shows the indent's look while the level sits on one.
- **Intech Grid: follow the selected channel**: press to make the slot follow whatever's selected (SEL) on the desk, and again to stop. Lit while it's following. Needs the A&H remote link.

### Grid slots

A Grid slot is a channel and a mix, kept by the module so a rotary and a fader can share them (presets can't make custom variables, so the module keeps its own). Slots are remembered through restarts.

- **Mix**: LR, a mix (`3`), a group (`GRP 2`), an FX send (`FX 1`) or a matrix (`MTX 1`).
- **Channel**: an input channel, or `MASTER` (the mix's own fader). For a matrix, its sources: `LR`, `MIX 3` or `GRP 2`, plus its master. Groups only have their master (an input channel has no level in a group, only an assign): a group's master is the group fader, its level into LR.
- Step a slot to a mix its channel isn't in (an input channel into a group, say) and it moves to that mix's first channel.

Variables for each slot, e.g. for slot 1:

- `$(SQ:grid1_channel)`: the channel (a number, `MASTER`, or a matrix source). `$(SQ:grid1_channel_name)`: its name from the desk. `$(SQ:grid1_channel_label)`: e.g. `CH 3 Kick` or `Master`.
- `$(SQ:grid1_mix)`: `LR`, a mix number, `GRP n`, `FX n` or `MTX n`. `$(SQ:grid1_mix_label)`: e.g. `Mix 3`, `Group 2`.
- `$(SQ:grid1_follow)`: true while it follows the selected channel.
- `$(SQ:grid1_level)`: the slot's level on the desk in dB (`-inf` when it's all the way down; blank until the desk has reported it).
- `$(SQ:grid1_menu_line1)`, `$(SQ:grid1_menu_line2)`, `$(SQ:grid1_menu_highlight)` (0, 1 or 2) and `$(SQ:grid1_menu_adjusting)`: what the pick menu shows.

Actions:

- **Grid slot: set channel and mix**: either can be "Leave as is". The channel can be "Selected on the desk".
- **Grid slot: step channel or mix**: `+1` for the next, `-1` for the previous, wrapping round.
- **Grid slot: follow the selected channel**: on, off or toggle.
- **Grid slot: pick menu**: see below.

Feedback: **Grid slot: follows the selected channel**.

### Fader channel level to mix (from value/variable)

Sets a channel's level in a mix from a number or a variable, rather than from a list. Point it at a Grid fader's value and the desk follows the fader.

- **Grid slot**: "None: use the channel and mix fields" (the default), or a Grid slot. With a slot picked, the action uses that slot's channel and mix, follows it when the slot changes, and the two fields below are hidden. It can't take an expression (it shows and hides other fields, and Companion only reads plain values for that).
- **Input channel**: an input channel (with its desk name when the A&H remote link has it), `MASTER`, or a matrix source. Type it (`16`, `CH 16`, `MASTER`, `MIX 3`) or flip the field to an expression, e.g. `getVariable('custom', 'grid_fader_1_midi_channel')`. The fader presets fill this (and Mix) with your `grid_fader_N_midi_channel` and `grid_fader_N_midi_mix` variables, ready for when you switch the Grid slot to None.
- **Mix**: LR, a mix, a group, an FX send or a matrix. Type it (`LR`, `3`, `Mix 3`, `Aux 3`, `GRP 2`, `FX 1`, `MTX 1`) or use an expression.
- **Value**: the number to set, usually the fader's custom variable read with an expression. If it isn't a number, it's ignored and logged.
- **Value is**: _Fader position 0-127_ (the default) follows the SQ's own fader taper, so the hardware fader and the desk fader line up (0 is -inf, 127 the top). _Level in dB_: `-inf`, or -90 to +10.
- **Pickup mode**: with it on, the fader doesn't touch the desk until it has caught up with the desk's level (more below). Fader positions only.
  - **Catch band (± fader steps, of 127)**: how close counts as caught. Default `3`.
  - **Dwell time (ms)**: how long it has to stay caught before it takes over. Default `1000`.
  - **Release band (± fader steps, of 127)**: once latched, only a desk-side move bigger than this lets go. Default `6`; `127` = never let go.
  - **Release time (ms)**: how long the desk has to stay outside the release band before it lets go. Default `1000`; `0` = straight away.
- **Indent 1 to 4**: see Indents below. On a fader they come with an **Indent snap zone**.

Number fields take expressions too; anything that isn't a number uses the default. A bad channel or mix does nothing, with a warning in the log (once).

### How pickup works

1. **Waiting**: the fader isn't near the desk level. Nothing is sent to the desk.
2. **Catching**: the fader is inside the catch band. Stay there for the dwell time and it latches; a quick sweep straight through doesn't.
3. **Tracking**: latched. The level follows the fader, whatever the fader does.

Only the desk being moved from somewhere else lets go (the desk surface, another app, a scene recall): the desk level ends up further than the release band from what the fader sent, and stays there for the release time. Then it's waiting again, but **released**, and the LED shows that differently.

**A latch belongs to the button.** When a fader button moves to another channel or mix (its Grid slot changes, or its fields do), the latch on the old one is let go there and then, and the new one starts out waiting. Come back to the first and you catch it again, rather than the desk jumping to wherever the fader is now.

If the desk hasn't reported a level yet, there's nothing to compare, so the fader just tracks.

### Indents

An indent is a level you can feel, like the 0 dB notch on a real fader. The fader action and the rotary level each have up to four, all off to start (starting levels +5, 0, -5 and -10 dB). Each indent has:

- **Indent N** (switch): turns it on and shows the rest.
- **level (dB)**: -90 (-inf) to +10.
- **return to this one**: the indent a **Return to indent** press goes back to. One per button (if several are ticked, the lowest numbered wins).
- **look**: the LED look while the desk sits on it. Customise off = the connection page's default for that indent.

How they feel:

- **Grid fader**: while latched, anywhere inside the **Indent snap zone** (± fader steps either side, default `2`) sends exactly the indent's level, so it's easy to land on. While the desk sits on an indent, the pickup LED shows that indent's look instead of tracking.
- **Rotary level**: turning onto an indent stops there, even if the step would have gone past. It takes the **Indent hold** (default `3`) extra steps the same way to move off it.
- **Return to indent**: the level goes straight to the return-to indent. On a Grid fader, the fader is no longer latched and has to catch it again (the LED shows which way). On the Grid presets it's a long press on the pick rotaries, and a press or long press on the rotary level.

A press set to Return to indent needs the indents from that channel and mix's fader or rotary level action, so move that fader (or turn that rotary) once first.

### Rotary level

For an endless rotary (a Grid encoder, a Stream Deck dial, a RebelDeck rotary).

- **Rotary level: turn**: the Grid slot (or channel and mix), the **Direction** (up for rotate right, down for rotate left), the **Step** (fader steps, of 127; default `1`, so fine near 0 dB and coarser lower down, like a real fader) and its indents with the **Indent hold**. It steps from the desk's current level, so if the desk hasn't reported the level yet it does nothing (and says so in the log, once).
- **Rotary press**: what a press or long press does to the channel and mix:
  - **Return to indent** (the default).
  - **Channel mute toggle**: the input's own mute, so it mutes it in every mix. On a master it mutes that mix.
  - **Assign to mix toggle**: the channel's send to just that mix on and off. (Sent as the SQ's toggle, the way it toggles mutes; not yet tried on a desk for assigns.)
  - **Go to -inf**.
  - **Select**: selects the channel on the desk, like its SEL key, over the A&H remote link. Built from the selection message the desk sends; not yet tried on a desk.
  - **PFL toggle**: the channel's PAFL, over the A&H remote link.
  - **Follow the selected channel**: turns the Grid slot's follow on and off.

### Pick menu

**Grid slot: pick menu** runs one rotary through a menu. Put **Turn left** on rotate left, **Turn right** on rotate right and **Press** on press (the preset does this).

- Switch on the items it should offer: **Channel**, **Mix** (both on by default), **Preamp gain**, **48V**, **Pad**, **Trim**, **Polarity**, **HPF** (on/off and frequency), **Gate**, **Compressor**, **PEQ** (on/off), **Delay** (on/off and time), **Insert** and **PAFL**. Just Channel = a channel picker; just HPF = an HPF rotary.
- **Top level**: turn to roll round the items; press to go into one.
- **Channel or mix**: turn to roll to the one you want, press to make it the slot's and come back out.
- **Processing**: turn through the item's title and its settings (e.g. HPF: title, on/off, frequency). Press on/off to switch it; press a value and the rotary changes it (press again to stop); press the title to come back out. Processing needs the slot on an input channel and the A&H remote link.
- What the button shows: only what you're on while navigating, highlighted. With channel and mix both on, **Channel: also show the mix** and **Mix: also show the channel** show the other underneath (the one you're changing on top); out of the selection it shows the channel over the mix. **Processing: also show the other setting** shows e.g. the frequency while you're on on/off.
- Each slot's menu remembers where it was.

### LED looks

The LED feedbacks share one set of options for every LED state. Each state has a **customise** switch:

- **Off**: the connection page's default look for that state.
- **On**: **effect** (_Solid_, _Flash_, _Alternate colours_, _Pulse_ or _Fade through colours_), **number of colours** (2 to 4, alternate and fade), **colour 1 to 4** (colour pickers; flip one to an expression for a variable: `#ff0000`, `ff0000`, `255,0,0`, `rgb(255,0,0)` or a Companion colour number), **rate (ms)** (40 to 10000), **off half shows the button underneath** (flash), and for the waiting states **speed up as the Grid fader gets closer**, with its **fastest rate** and **start speeding up within** (fader steps).

**Default LED looks** are on the connection page, for every pickup state and indent. Change one there and every button using the default follows. Out of the box:

| State                | Default look                                               |
| -------------------- | ---------------------------------------------------------- |
| Below desk level     | white flash, 250 ms, speeding up to 40 ms within 60 steps  |
| Above desk level     | white pulse, 250 ms, speeding up to 80 ms within 60 steps  |
| Released, below      | white and purple alternating, 250 ms, speeding up to 40 ms |
| Released, above      | white and purple fading, 250 ms, speeding up to 80 ms      |
| Catching             | purple flash, 40 ms                                        |
| Tracking             | solid purple (brightness follows the fader)                |
| Indent 1 / 2 / 3 / 4 | fading purple and red / orange / yellow / green, 150 ms    |

### Grid fader pickup LED

The background colour showing where a pickup fader is up to. It reads the bands and indents the level action last used for that channel and mix, so the two always agree.

- **Grid slot**, **Input channel**, **Mix**: as the action.
- **Fader value**: blank (the presets' choice) uses the value the action last had; or the fader's value variable.
- The states, each with the look options: **Below desk level**, **Above desk level**, **Released, below desk level**, **Released, above desk level**, **Catching** and **Tracking**. On an indent while tracking, the indent's look shows.
- **Tracking: brightness follows the fader**: on by default; off at 0, full at 127.

### Indent LED

The background colour while the desk level sits on one of the indents a fader or rotary level set for that channel and mix: that indent's look, and nothing otherwise. The rotary level presets use it.

The old **Level at target LED** has gone: indents do its job. Buttons that used it lose that feedback.

### Setting it up with a trigger instead

1. Make a trigger that fires when the Grid fader's custom variable changes (for example `custom:grid_fader_1_midi_value`).
2. Give it **Fader channel level to mix (from value/variable)**, with the Grid slot (or the channel and mix), and the variable in **Value**.
3. Turn on **Pickup mode**, and add the **Grid fader pickup LED** to the fader's button with the same slot (or channel and mix).

### Upgrading from an earlier Grid version

Your buttons and triggers are moved over for you when you update:

- From grid.3: level actions get the indent options (all off). Fader buttons from the grid.3 presets whose Value was rewritten to `parseVariables("$(SQ:grid_fader_N_midi_value)")` (which read nothing) are fixed to `getVariable('custom', 'grid_fader_N_midi_value')`; anything you'd edited by hand is left alone. LED states with customise off now show the connection page's defaults (white and purple).
- From grid.2: the Grid fader action and the pickup LED get **Grid slot** set to "None", so they keep their channel and mix. Placed fader presets aren't changed: drop them again for the latest version. Release times you'd set stay as they were.
- From grid.1: the LED colours and flashes become looks. Anything still at its old default follows the defaults; anything you'd changed becomes a customised look that matches it.
- From 3.1.1-grid.7 (or earlier): the channel and mix text boxes become the **Input channel** and **Mix** lists; a variable becomes an expression that reads the same variable. The pickup bands and times become number fields.

## A&H remote link

Alongside the MIDI connection (TCP 51325), the module also connects to TCP **51326**: the port SQ MixPad uses. Allen & Heath don't document it, so this is built from other people's careful listening (Remora and allen-heath-sq-tools, both MIT licensed). The details were captured from SQ-5s; other models and firmware should work the same, but if the desk lays things out differently, the bits that can't be read stay blank and say so in the log. Either way, everything on MIDI keeps working.

The desk takes several apps at once (SQ MixPad, Mixing Station and so on), so it should sit alongside them.

What it adds:

- **Channel names**: `$(SQ:ch_name_1)` to `$(SQ:ch_name_48)`, `$(SQ:lr_name)`, and in the channel lists everywhere in the Grid and processing actions. They follow renames on the desk.
- **The selected channel**: `$(SQ:selected_channel)` and `$(SQ:selected_name)`, the **Channel is selected on the desk** feedback, and "Selected on the desk" in every channel list.
- **Channel processing** on every input channel: preamp gain, 48V, pad, trim, polarity, HPF on and frequency, gate, compressor, PEQ, delay on and time, insert and PAFL.
  - Actions: **Channel processing: switch** (on, off or toggle) and **Channel processing: value** (set, up by or down by; up and down are made for rotaries).
  - Feedbacks: **Channel processing: is on**, plus **Channel processing: value** and **Channel name** for button text through local variables.
  - Variables: `$(SQ:ch16_gain)`, `$(SQ:ch16_hpfFreq)`, `$(SQ:ch16_phantom)` (on/off) and so on, and the same for whatever's selected: `$(SQ:sel_gain)`.
  - Presets in **Channel processing (A&H remote link)**: a switch button or a rotary for each, for the selected channel or any input channel. The rotaries work on Grid pots and encoders, and Stream Deck dials.
- `$(SQ:ah_link)`: `live`, `connecting`, `down` or `off`.

Mix names aren't read yet: the desk numbers its mixes by type (aux or group) and which mix is which depends on how it's set up, so the lists show `Mix 1` and so on.

**Capturing the link** (for mapping controls the module doesn't know yet, AMM say): switch on **Capture the A&H remote link to a file** on the connection page. Everything sent and received is written, with times, to `ahlink-capture-<connection>.txt` in Companion's config folder (the log says exactly where). Before or after each thing you do in SQ MixPad or on the desk, run **A&H link: capture mark** with a few words (`AMM 1 assign CH 3 on`), so the bytes can be matched up. Turn it off when you're done: the file grows quickly.

Switch **Allow changes over the A&H remote link** off on the connection page and it only reads: names, selection and values still come through, and processing actions just log that they're not allowed.

## Action recorder

Start Companion's action recorder and change things on the desk:

- Mutes become the matching mute action (on or off).
- Input channel levels in LR or a mix become **Fader channel level to mix (from value/variable)** in dB. A fader move records where it stopped.
- Processing changed on the desk (over the A&H remote link) becomes **Channel processing: switch** or **Channel processing: value**.

Button presses from Companion itself come back from the desk too, so they get recorded as well.

## Changing the connection settings from an action

The **Set connection settings** action can change any setting on the connection page. Leave a setting blank and it's left as it is. Anything that doesn't make sense is skipped with a warning in the log, and the rest still go through.

Once the action has set something, the connection page shows its value (marked _set by an action_) in place of the field, with a **Change back** tick beside it. Tick **Change back** and save to go back to whatever was typed there before. Until then, saving the connection page doesn't change it.

What each one takes:

- **Target IP**: an IP address, e.g. `192.168.0.5`.
- **Console Type**: `SQ5`, `SQ6` or `SQ7`.
- **NRPN Fader Law**: `LinearTaper` or `AudioTaper` (`Linear Taper` and `Audio Taper` work too).
- **Default talkback input channel**: an input channel number, 1 to 48 (`CH 12` works too).
- **MIDI channel**: 1 to 16.
- **Retrieve console status**: `full`, `delay` or `nosts` (or the names on the connection page, e.g. `Delayed at startup`).
- **Enable Verbose Logging**, **A&H remote link**, **Allow changes over the A&H remote link**, **Capture the A&H remote link to a file**: `on` or `off` (`true`/`false`, `yes`/`no` and `1`/`0` work too).
- **Grid slots**: 1 to 32.

If nothing actually changes, nothing happens: no saving, no reconnecting. A new IP, model, fader law, MIDI channel, A&H remote link setting or number of Grid slots reconnects to the desk; the rest just change quietly. So maybe don't swap the IP mid-speech.

Coming from grid.1? Settings that were ticked "Can be set by the action" become ones the action has set, and old **Set connection settings** buttons get every setting (blank, so left alone).

### Driving the connection from a variable

1. Make a trigger on **variable changed** for your variable, e.g. `custom:sq_ip`.
2. Give it the **Set connection settings** action, with the variable in the setting, e.g. `$(custom:sq_ip)` in **Target IP**.

Now whatever sets that variable (a button, another trigger, another module) moves the connection with it. Handy for flipping between a main and a spare desk from one button.

## Presets:

### Talkback

This macro preset simulates the native function talkback of SQ, but it works with "channel assign to mix" function in console routing screen. With this preset you'll be able to talk to one specific Mix channel by pressing a button. This preset works with the talkback input channel you set up on instance configuration. Initially, you have to remove the talkback input channel from mix assign on the console.

### Psst. This one's got mates. 🍹

SQ Rebel is part of a little crew of Companion modules: some brand new, some old favourites given a good tweak. Want to know who else is in the crew, or grab the freshest version of each one? It's all here: https://github.com/nisted/companion-modules
