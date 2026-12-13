// Keep the camera, the objects in its reach and the title in frame.css
// (max-aspect-ratio:17/20) on the same side of the boundary.
export const portraitFrame = (aspect = innerWidth / innerHeight) => aspect <= 17 / 20
