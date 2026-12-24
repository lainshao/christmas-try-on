// The SDK normally observes document.visibilityState. Give each mirror its own
// lifetime, so closing one also stops the SDK's cloned tracks before its
// connection promise has returned a session handle.
export function liveVisibility(
  page: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  >,
) {
  const visibility = Object.assign(new EventTarget(), {
    visibilityState: page.visibilityState,
  });
  function close() {
    page.removeEventListener("visibilitychange", sync);
    if (visibility.visibilityState === "hidden") return;
    visibility.visibilityState = "hidden";
    visibility.dispatchEvent(new Event("visibilitychange"));
  }
  function sync() {
    if (page.visibilityState === "hidden") close();
  }
  page.addEventListener("visibilitychange", sync);
  return { visibility, close };
}
