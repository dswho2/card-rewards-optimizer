/** Light in a card's colour, behind the top of the page. */
export default function Glow({ color }: { color: string }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute left-1/2 top-24 -z-10 h-[34rem] w-[min(1000px,100vw)] -translate-x-1/2 rounded-full blur-[110px] transition-[background-color] duration-700"
      style={{ backgroundColor: color, opacity: 'var(--glow)' }}
    />
  );
}
