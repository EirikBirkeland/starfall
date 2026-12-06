/**
 * The one place that knows when the player stopped looking at this page.
 *
 * Two events mean the same thing and a page needs both of them:
 *
 *   - `blur` on the window: another application came forward, or the reader switched tab in a page that
 *     owns its own tab;
 *   - `visibilitychange` on the **document**, which a page can miss completely. The Page Visibility spec
 *     gives that event no bubbling, so it never reaches a window listener, and a page sitting inside an
 *     iframe is not the page that gets blurred when the reader changes tab - the host page is, and the
 *     embedded game hears nothing at all.
 *
 * This game is served as plain static files, which is exactly the thing people embed, so a run that only
 * stopped on `blur` would be a run that goes on fighting - and can lose its hulls, and end - in a tab
 * nobody is looking at. `blur` alone worked for as long as nobody embedded the page, which is the usual
 * reason a promise like this wants a test rather than a comment.
 *
 * One door, not two listeners in two files, because the two halves of the promise - hold the run, and let
 * go of every control - have to happen on the same event and in a fixed order. Register one on the window
 * and the other on the document and they can be made to come apart by whoever edits either file next.
 */

/**
 * Call `onLost` when the player's attention goes: on a blur, and on the page becoming hidden.
 *
 * Both listeners are installed on the target the browser actually fires at, so this needs the real
 * `window` and the real `document`; the headless harness stubs both (tools/headless/harness.js
 * `hidePage`, `showPage`) which is how the pair is tested rather than assumed.
 */
export function watchAttention(onLost) {
  function onVisibility() {
    if (document.hidden) onLost();
  }
  window.addEventListener('blur', onLost);
  document.addEventListener('visibilitychange', onVisibility);
}
