# EA5E Combat Manager • 0.1.3

GM controls, movement and sidebar patch for Foundry VTT 14 and dnd5e 5.3.3+. No live server compatibility certification. Test in a disposable world. No Spellcraft or other EA5E module required. The existing EA5E theme is picked up if available.

## Ending an encounter

GMs can click **End Combat** at the bottom of the EA5E sidebar or floating tracker during declarations, any phase or the end of a round. Foundry asks for confirmation. Cancel to keep playing. **Stop** in the native view only switches off EA5E tracking and leaves the encounter intact.

## Install

Stop Foundry. Extract the folder into your Foundry user data directory so the path is Data/modules/ea5e-combat/module.json. Restart and enable EA5E Combat Manager in Manage Modules. Keep your original modules installed. No files need replacing.

## First encounter

1. With the GM connected, use Foundry’s normal token HUD and Combat tab to create an encounter and add combatants. Use the active encounter. Select **Begin EA5E declarations** before starting round one. Avoid mixing native Next Turn / Next Round with EA5E advancement.
2. GM opens the sliders on a row to set side, order (higher first), Rapid Response, attacks, speed, fixed action budget and linked parent. Set companions to their statblock allowance, e.g. one, and set Multiattack rolls to the number of individual rolls following the feature. Linked companions follow the parent’s phase but keep separate counters. Changing side or links during planning resets locks. Configure before voting.
3. Players click F or S once for each independent combatant they own. Choices stay local until participants lock. The active GM sets unowned or offline NPCs and PCs, then presses Lock NPCs. One online owner can lock a shared actor. A is Rapid Response or the long-rest freebie. P always means paid acceleration. Once the freebie is gone, only P is shown for acceleration. Enemy acceleration is a fast turn in the earlier group. Paid acceleration starts with one ordinary action left. Previous repeats the last choice, including potential payment. Reset restarts voting. Override skips outstanding reveals using the GM’s local defaults, so try Reset first if a user disconnects.
4. Each creature can begin in any order within its phase. Press Play for start effects before acting, especially if unable to act. Otherwise tracked actions start it automatically. Switch freely. Checkmark ends a turn manually. Reopen does not refresh resources. Next phase closes everyone including unstarted rows, skipping empty groups. Back revisits a group without reversing results. Use the end-of-round stop for administration. Start the next declaration manually.
5. Use Native to add/remove combatants or end the encounter normally. Return with EA5E. Join assigns a reinforcement to the current phase, otherwise it can declare next round. Stop clears EA5E round state but leaves initiative, round and spent acceleration flags intact. To use only the floating window, disable sidebar replacement in module settings and use the pop-out button.

## At the table

- Click the name for controls and history. Press − to spend or + to refund. Right-clicking the fraction also refunds, including at zero. R toggles reaction, L spends legendary, right-click L restores. These are tracker counters, not actor sheet resources. Reaction and legendary counters refresh once on individual start. Legendary actions with nonstandard costs require manual correction.
- Auto / Paused suspends local activity and movement detection, useful before forced movement, teleports, or a Haste action. Haste is a separate manual allowance. Pause before performing its action, press Use Haste, then resume. Surge adds an ordinary action. Do not manually charge a feature already detected.
- Recognised dnd5e activity uses track actions, bonuses, reactions, cantrips, spells and attack sequences. Initial Attack opens the configured attack count. For manual Multiattack, press Multiattack first then roll the configured attacks. End sequence discards unused rolls. Next damage shows the advisory rate for the next weapon or cantrip action after a qualifying action. The baseline 100% is hidden. The rate is advisory, with a provisional floor of 25%. Damage rolls are never edited. Check overrides for imports, direct rolls, free actions, linked activities and custom features. Auto recognition uses activation metadata and some English names.
- Movement uses measured endpoint distance on the current grid, not routed waypoints, terrain costs or full 3D travel. Flexible mode shares the pool. Continuous closes unused distance on another paid action. Manual logs distance without buying movement. Speed defaults to walking. Auto-buy spends Move then Dash. Movement beyond budget remains in history for undo and shows Over. Movement actions and dash are each limited to one automatic purchase.
- Undo last reverses the most recent tracked expenditure. Undo step returns to the last recorded position. Undo move rewinds all contiguous tracked movement, preserving intervening attacks, and clears prior undo history. Use only for unresolved movement. Reset distance clears tracking only. Resource corrections never undo world consequences, revealed fog, triggered regions, item uses, slots or HP. Owners need token update permissions. No DM approval workflow.
- If the native sidebar integration conflicts, GM macro: await game.eaCombat.prepare() then game.eaCombat.open(). Players can use game.eaCombat.open(). GM macro to disengage: await game.eaCombat.stop().

## Before relying on automation

The active GM serialises requests. Keep GM and players on the same encounter. Declarations use browser storage and ordinary Foundry user flags for readiness and reveal. This prevents ordinary early inspection through the tracker, not hostile clients. Hidden rows are filtered in the interface. Tracker records are ordinary combat flags, not a private vault for GM secrets.

Foundry still has one native turn pointer. By default EA5E manages group timing independently, writing native initiative and round and setting the native pointer to the first turn at reveal. It cannot guarantee native or third-party duration, regeneration, reaction and start/end triggers on shared turns. Check those manually. Experimental native following can advance the pointer at individual start, potentially ending a previous native turn too early. Leave it off initially. Custom hooks ea5eCombatStart and ea5eCombatEnd receive combat and combatant on the active GM.

Long-rest reset listens for the dnd5e rest completion event. Use Restore free acceleration in settings for manually rested monsters. Linked tokens sharing an actor share its long-rest resource. Statblock configuration is per combatant.

## Smoke test

Try a GM and separate player client. Confirm hidden choices until locking, free then paid acceleration in consecutive rounds, a linked summon, two interleaved starts without reaction refresh, split movement around an attack, undo after a second step, and normal native encounter deletion. Check reload and long-rest resets. If an activity is counted twice disable activity detection globally or for that combatant. Test without competing tracker replacements first.

Node tests are optional and do not run in Foundry. Run node tests.mjs and node integration.mjs from this folder. The second uses simulated documents and hooks, not a live server.

## 0.1.1 upgrade

Close Foundry, replace the ea5e-combat folder, restart and refresh every browser. No setting reset required. Test fresh movement on a new turn. Movement missed on an older turn cannot be reconstructed. Opening the EA5E pop-out returns the Combat tab to its native view until you close the floating window. Other tabs should always have the full sidebar.
