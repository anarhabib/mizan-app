import { tr } from "../i18n";
import {
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";
import { X } from "lucide-react";
import { renderSVG } from "uqr";

export function Button({
  variant = "outline",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "solid" | "outline" | "ghost" | "danger";
}) {
  return (
    <button
      type="button"
      className={`ui-btn ui-btn-${variant} ${className}`}
      {...props}
    />
  );
}

export function Input({
  label,
  hint,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  hint?: ReactNode;
  error?: string;
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 content-start gap-1">
      <label htmlFor={id} className="ui-label">
        {tr(label)}
      </label>
      <input
        id={id}
        className="ui-control"
        aria-invalid={!!error || undefined}
        autoComplete="off"
        {...props}
        placeholder={tr(props.placeholder)}
      />
      {error && (
        <p role="alert" className="text-xs text-(--bad-fg)">
          {tr(error)}
        </p>
      )}
      {hint && <p className="text-xs text-(--ui-muted)">{tr(hint)}</p>}
    </div>
  );
}

export function Select({
  label,
  options,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: (string | [string, string])[];
}) {
  const id = useId();
  return (
    <div className="grid min-w-0 content-start gap-1">
      <label htmlFor={id} className="ui-label">
        {tr(label)}
      </label>
      <select id={id} className="ui-control" {...props}>
        {options.map((option) => {
          const [value, text] =
            typeof option === "string" ? [option, option] : option;
          return (
            <option key={value} value={value}>
              {tr(text)}
            </option>
          );
        })}
      </select>
    </div>
  );
}

export function PhotoPicker({
  label,
  onPick,
}: {
  label: string;
  onPick: (url: string) => void;
}) {
  return (
    <label className="ui-btn ui-btn-outline cursor-pointer has-focus-visible:outline-2">
      {tr(label)}
      <input
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onPick(URL.createObjectURL(file));
        }}
      />
    </label>
  );
}

export function Switch({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <span id={id} className="ui-label">
          {tr(label)}
        </span>
        {hint && <p className="text-xs text-(--ui-muted)">{tr(hint)}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        className="ui-switch"
        onClick={() => onChange(!checked)}
      />
    </div>
  );
}

export function Badge({
  tone = "neutral",
  children,
}: {
  tone?: "good" | "warn" | "bad" | "neutral";
  children: ReactNode;
}) {
  return <span className={`ui-badge ui-badge-${tone}`}>{children}</span>;
}

export function Card({
  title,
  action,
  children,
}: {
  title?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="ui-card grid content-start gap-3">
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h4 className="font-heading text-sm font-semibold">{tr(title)}</h4>
          )}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stats({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 @2xl:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
      {items.map(([label, value]) => (
        <div key={label} className="rounded-md bg-(--ui-muted-bg) p-2">
          <dt className="text-[0.6875rem] leading-tight text-(--ui-muted)">
            {tr(label)}
          </dt>
          <dd className="font-semibold tabular-nums">{tr(value)}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Tabs<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <div
      role="group"
      aria-label={tr(label)}
      className="inline-flex flex-wrap gap-1 justify-self-start rounded-lg border border-(--ui-border) bg-(--ui-muted-bg) p-1"
    >
      {options.map(([key, text]) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          className="ui-tab"
          onClick={() => onChange(key)}
        >
          {tr(text)}
        </button>
      ))}
    </div>
  );
}

/** A clickable list row; the whole row is one button. */
export function Row({
  onClick,
  leading,
  title,
  subtitle,
  trailing,
}: {
  onClick: () => void;
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <li className="border-b border-(--ui-border) last:border-b-0">
      <button
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-(--ui-muted-bg)"
      >
        {leading}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium">{tr(title)}</span>
          {subtitle && (
            <span className="block truncate text-xs text-(--ui-muted)">
              {tr(subtitle)}
            </span>
          )}
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1 @lg:flex-row @lg:items-center @lg:gap-3">
          {trailing}
        </span>
      </button>
    </li>
  );
}

export function List({
  children,
  empty,
}: {
  children: ReactNode[];
  empty: string;
}) {
  return children.length ? (
    <ul className="ui-card overflow-hidden p-0!">{children}</ul>
  ) : (
    <p className="ui-card text-(--ui-muted)">{tr(empty)}</p>
  );
}

export function Qr({ value, label }: { value: string; label: string }) {
  return (
    <div
      role="img"
      aria-label={tr(label)}
      className="size-32 shrink-0 rounded-md border border-(--ui-border) bg-white p-1 [&_svg]:size-full"
      dangerouslySetInnerHTML={{ __html: renderSVG(value) }}
    />
  );
}

/** Side sheet scoped to the demo window; Escape closes and focus returns. */
export function Sheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const id = useId();
  const close = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    close.current?.focus({ preventScroll: true });
    return () => {
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div className="absolute inset-0 z-20 flex justify-end">
      <div
        className="absolute inset-0 bg-black/10 backdrop-blur-[3px]"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-labelledby={id}
        className="ui-sheet relative flex w-full max-w-[30rem] flex-col border-l border-(--ui-border) bg-(--ui-card) shadow-2xl"
        onKeyDown={(event) => {
          if (event.key === "Escape") onClose();
        }}
      >
        <header className="flex items-center justify-between gap-2 px-4 pt-3">
          <h4 id={id} className="truncate font-heading font-semibold">
            {tr(title)}
          </h4>
          <button
            ref={close}
            type="button"
            aria-label={tr("Bağla")}
            className="ui-btn ui-btn-outline px-2!"
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </header>
        <div className="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto overscroll-contain p-4">
          {children}
        </div>
      </div>
    </div>
  );
}
