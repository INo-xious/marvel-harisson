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

A dace or trout offered at the bank or from your creel goes right to Moth’s mouth. Watch the tail flick through three bites. If sound is on, the greeting and the soft breathing use [two recordings by Joseph Sardin](../public/notices/moth-sounds.txt).

With reduced motion, Moth takes up position at the next bend. The guide still works without a continuous walk animation.

## On the brook

Paint the sail at the cottage easel. A wash or a freehand mark is enough. Back at Lantern Bridge, look for the same boat sailing under the bridge. Its linen carries the saved strokes even if you return directly to the bridge in a later visit.

Once the boat comes into view, choose **Take the helm**. Tap the water, use W A S D, or steer with the left stick. Start at the red flag just beyond the jetty. A letter lands on deck. Steer between the buoys, under the arch and towards the red postbox on the other side. The mast folds to clear the bridge. Look in the satchel for your postmark.

**Sail to flag** and **Follow buoys** steer for you. **Sail back** brings the boat back through the arch. Take over by steering at any time. The posts are solid. Back up and change course if you catch one. If the bow or stern runs onto the bank, the boat breaks up and sinks. Use **Relaunch boat** at Lantern Bridge to sail the same painting again.

## Waking the clockwork wren

Use the [workbench](https://marvelharisson.com/#workbench) at the watermill. A brass firefly follows the arc in front of the claw. Bring the fingers over it and press **Catch**. The arm carries each firefly to an empty lamp. Light all three lamps to wake the clockwork wren. On her first flight she lifts a pair of brass goggles from the rack and brings them to you. Your satchel holds the goggles and an enamel feather. If you already have the feather, play again for the goggles.

| Control | Action |
| --- | --- |
| A and D or the left and right arrows | Steer the claw |
| Enter or Catch | Close the fingers |
| Tap a firefly | Aim and catch in one move |
| Slow flight | Give yourself more time to line up a catch |
| Journal | Pause the flight |
| Space | Leave the bench. The wren remembers where she was. |
| Fly again | Try to light all three lamps in three tries |

At the underground lake, ring the rain chime. The goggles bring the glassfins into focus as you pick up the rod. Press **G** or tap the goggles to switch them off and on. You can also choose **Wear goggles** or **Take off goggles** in the satchel. You can still catch a glassfin by watching the float alone.

The best score stays in the browser. With reduced motion the firefly holds still. The same finger alignment decides whether you catch it.

## Checks

Use Node 24 and the running local development server. The browser checks open fresh contexts. Set `WILLOW_URL` to override `http://127.0.0.1:4173`.

```sh
node tests/moth.mjs
node tests/companions-arm.mjs
node tests/companions-workshop.mjs
node tests/companions.mjs
WILLOW_SCRATCH=1 node tests/living/directions.mjs
WILLOW_SCRATCH=1 node tests/living/directions.mjs --webkit
WILLOW_SCRATCH=1 node tests/living/meadow.mjs
WILLOW_SCRATCH=1 node tests/living/meadow.mjs --webkit
```

The geometry checks follow the fish to Moth’s lips and measure clearance along the claw’s path. The browser checks cover missed catches, steering, slow flight, reduced motion, a paused flight, the wren’s takeoff, a second round, the saved feather and the best score.

The directions check traces routes from viewpoints, thresholds, both banks and the clearing. It checks the collision map, marker heights, camera stability, touch controls, detours and arrival. The meadow check follows Moth from the bridge and from a walk already underway, then starts a lake fishing session with Moth waiting in the clearing.
