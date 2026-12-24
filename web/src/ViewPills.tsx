// A row of pills that swaps what one stage of the main screen shows: Hasil (choices, causes, deals)
// and Linimasa (comments, growth chart), so neither has to fit everything at once.

export interface PillView<T extends string> { id: T; label: string; open?: boolean }

export function ViewPills<T extends string>({ label, views, value, onPick }: { label: string; views: PillView<T>[]; value: T; onPick: (id: T) => void }) {
  return (
    <div className="view-pills" role="group" aria-label={label}>
      {views.map(view => (
        <button key={view.id} type="button" className={`step-pill${view.id === value ? ' on' : ''}`} aria-pressed={view.id === value} disabled={view.open === false} onClick={() => onPick(view.id)}>
          {view.label}
        </button>
      ))}
    </div>
  );
}
