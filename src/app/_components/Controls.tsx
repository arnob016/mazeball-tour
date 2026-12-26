// How to play, written on the screen: keys for a mouse and keyboard, holding a
// side for fingers.
const Key = ({ children }: { children: React.ReactNode }) => (
  <kbd className="inline-block min-w-6 border-2 border-ink bg-cream px-1 text-center font-display text-xs not-italic text-ink">{children}</kbd>
);

const FINE = "[@media(pointer:coarse)]:hidden";
const COARSE = "hidden [@media(pointer:coarse)]:block";

/** The full card, shown before a floor starts. */
export function HowToPlay({ restart = "retry" }: { restart?: string }) {
  return (
    <>
    {/* The card only fits beside the floor on a wide window. */}
    <p className={`tag mb-2 text-xs xl:hidden short:hidden ${FINE}`}>
      <Key>A</Key> ◀ turn ▶ <Key>D</Key> · or hold the mouse on either side
    </p>
    <p className="tag mb-4 hidden text-xs [@media(pointer:coarse)]:max-xl:inline-block [@media(pointer:coarse)]:short:inline-block short:whitespace-nowrap short:text-[10px]">◀ Hold left or right to turn ▶</p>
    <div className="panel mb-3 px-4 py-2 text-left text-sm [@media(max-width:1279px)_and_(min-height:521px)]:hidden max-sm:[@media(pointer:coarse)]:hidden short:mb-1 short:py-1 short:text-xs short:[@media(pointer:coarse)]:hidden">
      <p className="short:hidden">
        <strong>Turn the floor so the ball falls.</strong> Collect every spirit, then roll into the gate.
      </p>
      <div className={`mt-1 space-y-1 ${FINE}`}>
        <p>
          <Key>A</Key> <Key>←</Key> turn left · <Key>D</Key> <Key>→</Key> turn right
        </p>
        <p>Or hold the mouse on the left or right half.</p>
        <p className="short:hidden">
          <Key>R</Key> {restart} · <Key>Esc</Key> menu
        </p>
      </div>
      <p className={`mt-1 ${COARSE}`}>Hold the left half of the screen to turn left, the right half to turn right.</p>
    </div>
    </>
  );
}

/** One line that stays up during the run. */
export function ControlsBar() {
  return (
    <p className="tag pointer-events-none absolute bottom-3 left-1/2 w-max max-w-[94vw] -translate-x-1/2 text-center text-xs max-lg:hidden [@media(pointer:coarse)]:!block">
      <span className={FINE}>
        <Key>A</Key> ◀ turn ▶ <Key>D</Key> · or hold the mouse on either side
      </span>
      <span className={COARSE}>◀ Hold left or right to turn ▶</span>
    </p>
  );
}
