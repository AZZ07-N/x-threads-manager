type Item = { label: string; value: string };

export function ColophonRow({ items }: { items: Item[] }) {
  return (
    <footer
      className="border-t border-rule pt-6 grid grid-cols-3 gap-8 drift"
      style={{ animationDelay: "240ms" }}
    >
      {items.map((it, i) => (
        <div key={i} className="relative">
          {i > 0 && (
            <span
              aria-hidden
              className="absolute -start-4 top-0 bottom-0 w-px bg-rule"
            />
          )}
          <div className="eyebrow mb-2">{it.label}</div>
          <div className="numerals text-2xl text-ink">{it.value}</div>
        </div>
      ))}
    </footer>
  );
}
