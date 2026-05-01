import { CATEGORIES, type CategoryOption } from "../types";

type CategorySelectorProps = {
  selected: CategoryOption[];
  onChange: (next: CategoryOption[]) => void;
  error?: string;
};

export function CategorySelector({ selected, onChange, error }: CategorySelectorProps) {
  const toggleCategory = (category: CategoryOption) => {
    if (selected.includes(category)) {
      onChange(selected.filter((item) => item !== category));
      return;
    }
    onChange([...selected, category]);
  };

  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-slate-900">Categories</legend>
      <p className="text-sm text-slate-600">Choose one or more topics for your learning feed.</p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {CATEGORIES.map((category) => (
          <label key={category} className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
            <input
              type="checkbox"
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
              checked={selected.includes(category)}
              onChange={() => toggleCategory(category)}
            />
            <span className="text-sm text-slate-800">{category}</span>
          </label>
        ))}
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
    </fieldset>
  );
}
