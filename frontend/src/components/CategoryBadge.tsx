const COLORS: Record<string, string> = {
  concert: 'bg-fuchsia-100 text-fuchsia-700',
  conference: 'bg-sky-100 text-sky-700',
  sports: 'bg-emerald-100 text-emerald-700',
  theatre: 'bg-amber-100 text-amber-700',
  comedy: 'bg-orange-100 text-orange-700',
  festival: 'bg-rose-100 text-rose-700',
  workshop: 'bg-violet-100 text-violet-700',
};

export default function CategoryBadge({ category }: { category: string }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${COLORS[category] ?? 'bg-slate-100 text-slate-700'}`}>
      {category}
    </span>
  );
}
