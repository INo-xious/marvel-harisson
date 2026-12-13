# Walking the valley, Moth, the painted sail and the mill arm

## Asking for directions

Choose **Find the library** on the seed packet or ask for a location in a project. A golden leaf points toward the next bend. Walk, use the thumb pad or tap the ground to follow the leaves. The route turns at junctions, follows the boards of Lantern Bridge or the stepping stones to the east, and ends on accessible ground. For the library, look beside the three outdoor planters.

Indoors, take the ladder back to the main floor if needed. Walk through the doorway or tap the open door. The leaves appear outside. After a boat ride or a rest, the trail returns when you are back on foot. Asking for directions leaves the view in your hands.

Leave the path and the leaves find a route from your new position. The trail ends on arrival. To stop early, use the **×** beside the destination. Choosing a destination on the map, resuming the tour or following Moth also ends the previous trail. Reduced motion keeps the leaves still.

## Walking with Moth

Start at Lantern Bridge and pet Moth. The first greeting earns enough trust to walk together. **Stay here** leaves Moth at that spot. **Walk with me** resumes the walk. You can also call Moth from an empty hearth or landing. Fishing at Lantern Bridge brings Moth to the jetty to share a catch. Fishing at Hidden Lake leaves Moth where you last saw the cat.

The cat has one location at a time. The walk and the nap share a pose origin, and only one can be visible. Outdoors Moth uses the same paths as the visitor. A companion crosses into the cottage or library during the doorway transition and waits beside the path when you leave.

- In the cottage, look beside the fire.
- In the garden after a harvest, watch the first butterfly. Moth tracks its flight and sometimes springs after it.
- In the library, check the window cushion and the chair across the chessboard. A white paw occasionally taps the border while the game is waiting for a human move. Selecting a piece draws the paw back.
- At night, pet Moth and choose **Find fireflies**. You stay where you were standing. Watch for the first gold pawprints beside Moth, then follow them toward the south bank and into the trees. Moth waits at the bends. You can also walk to the clearing on your own. Light the lantern and touch the three lilies.

With reduced motion, Moth takes up position at the next bend. The guide still works without a continuous walk animation.

## On the brook

Paint the sail at the cottage easel. A wash or a freehand mark is enough. Back at Lantern Bridge, look for the same boat sailing under the bridge. Its linen carries the saved strokes even if you return directly to the bridge in a later visit.

Once the boat comes into view, choose **Take the helm**. Tap the water, use W A S D, or steer with the left stick. Start at the red flag just beyond the jetty. A letter lands on deck. Steer between the buoys, under the arch and towards the red postbox on the other side. The mast folds to clear the bridge. Look in the satchel for your postmark.

**Sail to flag** and **Follow buoys** steer for you. **Sail back** brings the boat back through the arch. Take over by steering at any time. The posts are solid. Back up and change course if you catch one. If the bow or stern runs onto the bank, the boat breaks up and sinks. Use **Relaunch boat** at Lantern Bridge to sail the same painting again.

## Programming the mill arm

At the watermill, face the workbench on the right and open the brass star demonstration. Choose **Program arm** to fit the sorting jig. The same arm, wrist, fingers and moving cable now work over three castings and their moulds. The workbench can also be opened directly at `/#workbench`.

Tap a cog, bearing or star, then tap the mould with the matching outline. You can also drag the gripper over the part and release. Each empty place on the rack can hold a part while you rearrange the others.

| Control | What it does |
| --- | --- |
| Base, A and D | Turn the pedestal |
| Shoulder, W and S | Swing the first link |
| Elbow, Q and E | Adjust the second link |
| Shift with a joint key | Move five degrees at a time |
| Arrow keys on a focused slider | Trim that joint by one degree |
| Grip or G | Pick up or set down the piece below the gripper. Away from a piece, open or close the empty jaws. |
| Record, then Stop | Save the starting pose, layout and commands in the browser |
| Replay | Restore the starting layout and perform the saved moves |
| Reset | Put the three castings back on the rack, keeping the saved program |
| Star demo | Remove the jig and return to the brass star |
| Escape | Cancel a drag, return to the demonstration or leave it |

A take holds up to 256 commands. A gripper drag remembers its destination. A slider drag keeps each change in direction. Closing the jig saves a nonempty take. The journal pauses the arm. Reduced motion applies the same contact and release steps immediately. When local storage is unavailable, a recording can still be replayed during that page visit.

## Checks

Use Node 24 and the running local development server. The browser checks open fresh contexts. Set `WILLOW_URL` to override `http://127.0.0.1:4173`.

```sh
node tests/companions-arm.mjs
node tests/companions-workshop.mjs
node tests/companions.mjs
WILLOW_SCRATCH=1 node tests/living/directions.mjs
WILLOW_SCRATCH=1 node tests/living/directions.mjs --webkit
WILLOW_SCRATCH=1 node tests/living/meadow.mjs
WILLOW_SCRATCH=1 node tests/living/meadow.mjs --webkit
```

The geometry check samples the exported finger meshes through pickup, placement and joint-limit poses. The browser checks cover pointer cancellation, keys, touch, journal pause, a saved replay after reload, resource cleanup, a single visible cat, the meadow walk, the library board and the cold-start sail texture.

The directions check traces routes from viewpoints, thresholds, both banks and the clearing. It checks the collision map, marker heights, camera stability, touch controls, detours and arrival. The meadow check follows Moth from the bridge and from a walk already underway, then starts a lake fishing session with Moth waiting in the clearing.
