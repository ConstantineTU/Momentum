export interface Segment<Value extends string> {
  readonly value: Value;
  readonly label: string;
  /** The language of the label, when it is not that of the page. */
  readonly lang?: string;
}

/** A choice of one out of a few, side by side. */
export function Segments<Value extends string>({
  legend,
  name,
  options,
  value,
  onChange,
}: {
  readonly legend: string;
  /** Tells the radio buttons of this choice from others. */
  readonly name: string;
  readonly options: readonly Segment<Value>[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-2 font-medium">{legend}</legend>
      <div className="flex rounded-full bg-muted p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative flex h-11 flex-1 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground has-checked:bg-accent has-checked:text-foreground sm:h-7"
          >
            {/* Lies over the whole label, and so does its focus ring. */}
            <input
              type="radio"
              name={name}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span lang={option.lang}>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
