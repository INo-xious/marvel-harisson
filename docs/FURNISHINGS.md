# The cottage attic, library nursery and roof garden

Look for the brass stars on the ladders. The one between the cottage bookshelves leads to a bed and an upright piano. The ladder beside the library shelves reaches a reading gallery with an open balcony. Both upper floors have a hatch with handrails. Select the hatch to climb back down.

The mill hatch has its own ladder. The ancient tree has a staircase around the trunk. At the top, the door opens to a lookout with a working camera. Follow the same stairs downstairs to leave.

## Exploring

Select an object in the room or press **R** for a list. The magnifying glass opens the same list on a phone. Each desk has a separate entry with a button for every drawer.

- Open a window by touching its frame. Touch it again to close it. The curtain hems catch the breeze where there is fabric.
- Slide a drawer out, then use the arrows to browse its neighbours. The left easel drawer holds sheet music. The last reading desk drawer has a maple key.
- Sit at a bench or chair and drag to look around. Moth’s chair stays occupied while the cat is watching the chessboard. The arrow keys turn the view. Use **Stand up**, **Space** or **Escape** to leave the seat.
- Choose **Changing**, **Clear** or **Rain** under the attic quilt. Select **Morning** or **Evening** to sleep. The new light and weather stay with you when you go back outside.
- The bluebell beside the balcony rail swings when touched. With sound enabled you can hear it over the brook.

## Propagating flowers under glass

The library greenhouse has two seed trays on the rear bench. The five window pots are on the shelf facing the bridge. Touch the furniture in the room or select **Indoor nursery**. The **Greenhouse plants** section of the room list also gives each planter its own button. Left and right arrows select a neighbouring plant. **Stand up** or **Escape** returns to the position and heading you had before tending it.

1. Sow marigolds or cosmos in an empty tray. The other tray starts with six rooted cosmos seedlings. To switch varieties in a planted tray, choose **Change seeds**.
2. Select the copper can or **Water the tray**. Lift a seedling, then choose an empty window pot and plant it.
3. Water the roots to bring the flowers into bloom. **Cut for the vase** frees the pot and moves a stem to the teal vase at the left of the bench. It holds the five most recent cuttings.
4. Water each of the three hanging baskets and the five citrus trees to see the flowers that grow there.

After feeding Moth, select **Moonflower seeds** in the satchel and choose **Use in the nursery** while inside the library. The buds can be grown during the day. They open after dark, including stems in the vase.

The copper can is lifted directly from the library mesh. The original tray frames, labels, pottery, glass and ivy stay in place. A hinged mesh unfolds each new rosette and flower. The water follows the tipped spout to the selected patch. The interaction uses the library's existing scene and lighting throughout.

The nursery saves indoor plants, a lifted seedling and the cut flowers under `willow.brook.nursery.1`. The three outdoor planters have their own separate progress. A change is saved when the gardener selects it, so stepping away during an animation leaves the plant in its finished state. Reduced motion skips the carry, pour and growth animations.

## Playing the upright

The piano has 49 notes from C2 through C6. The octave arrows move the marked range. On a touch screen the active keys show pitch names. Tap several keys together for a chord or slide between notes. The rest of the visible keys also play.

| Action | Keyboard |
| --- | --- |
| White keys | A S D F G H J K |
| Black keys | W E T Y U |
| Lower white notes, if available | Z X C V B N M |
| Change octave | [ and ] |
| Sustain | Hold Shift while a piano key has focus or select Sustain |
| Explore the keys one at a time | Left and right arrows, Home, End, then Enter |
| Stand up | Escape |

The lark's song is **C E G A G**. On the marked octave, press **A D G H G**. The brass bird opens its wings and leaves a clue in the satchel.

**Turn on sound** uses the village sound setting. Notes are synthesized on demand with a short felt attack, stretched partials, paired strings and a shared response for the timber room. The Web Audio context belongs to the village.

**Record** starts timing at the first note. **Stop** saves the most recent nonempty take. **Replay** plays it back on the same moving keys. Recording ends after 90 seconds or 1,600 changes. The browser stores only key numbers, timing and pedal changes under `willow.brook.piano.1`. No microphone is used. If the browser blocks storage, the take remains available until the page reloads.

## Rendering and controls

The two new floors use the house coordinates and the existing Three.js materials. The gallery borrows the exterior library meshes below the rail so the greenhouse remains visible from above. The cottage roof follows the slope and dormer in `blender/houses/cottage.py`.

The packed house models still contain their original window bars, hanging fabric, pulls and drawer fronts. `src/rooms/fittings.ts` decodes the positions once at entry and moves the selected triangles to a shared floating-point mesh. It keeps fixed faces in the original indexed buffers. All the piano keys share a second mesh. Transparent controls follow the projected surfaces of the physical keys when the camera changes.

Reduced motion skips the sleeping transition, stops the curtain and bell sway, and moves keys, drawers and windows directly to their new positions. Sound stays optional. Changing focus or hiding the tab releases a held chord.

## Checking a build

Run the first command from the project root. The browser checks use the site at `http://127.0.0.1:4173` or the address in `WILLOW_URL`.

```sh
node tests/furnishings-geometry.mjs
WILLOW_SCRATCH=1 node tests/furnishings.mjs
WILLOW_SCRATCH=1 node tests/furnishings.mjs --webkit
WILLOW_SCRATCH=1 node tests/living/nursery.mjs
WILLOW_SCRATCH=1 node tests/living/nursery.mjs --webkit
```

The geometry check opens and closes all 18 windows and 23 drawers in the packed house models. The browser checks use the scene controls, inspect real key positions and generated audio, play a chord, save and replay a take, and visit both levels. Chrome exercises simultaneous touch points. Both browser runs include a phone viewport with reduced motion and blocked local storage. The nursery checks also aim at the indoor planters, follow a seedling from a tray to the vase, reopen the saved room, check Moth's packet and verify that the outdoor pots stay untouched. With the scratch flag, screenshots go to the `furnishings` and `nursery` folders under `.cache/check/results/screenshots/`.
