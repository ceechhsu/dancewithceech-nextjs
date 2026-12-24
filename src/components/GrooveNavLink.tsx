export default function GrooveNavLink() {
  // The game is a standalone document with its own session and renderer.
  return (
    <a href="/groove" className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap font-semibold text-white hover:text-amber-200">
      Groove District
      <span className="rounded-full bg-amber-300 px-1.5 py-0.5 text-[10px] font-bold uppercase leading-tight tracking-wide text-zinc-950">Beta</span>
    </a>
  );
}
