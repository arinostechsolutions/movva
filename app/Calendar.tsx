"use client";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Clock3,
  X,
} from "lucide-react";
import { today, fmt } from "../lib/shared";
import {
  localDate,
  parseDate,
  monthLabel,
  shiftMonth,
  months,
  pad,
  mask,
} from "../lib/calendar";
type PickerProps = {
  label: string;
  value: string;
  onChange: (iso: string) => void;
  min?: string;
  max?: string;
  monthly?: boolean;
  marked?: string[];
};

function Calendar({
  label,
  value,
  onChange,
  min = "1000-01-01",
  max = "9999-12-31",
  monthly,
  marked,
  close,
}: PickerProps & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const now = today().slice(0, monthly ? 7 : 10);
  const [cursor, move] = useState((value || now).slice(0, 7));
  const year = +cursor.slice(0, 4),
    month = +cursor.slice(5);
  const low = min.slice(0, 7),
    high = max.slice(0, 7);
  const [overview, toggle] = useState(!!monthly);
  const first = new Date(cursor + "-01T12:00Z").getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const from = Math.min(
      +min.slice(0, 4),
      ...(marked || []).map((v) => +v.slice(0, 4)),
    ),
    to = +max.slice(0, 4);
  const step = overview ? 12 : 1;
  const [years, browse] = useState(false);
  const newest = Math.min(to, year + 20);
  useEffect(() => {
    if (years)
      ref.current
        ?.querySelector(".calYears [aria-pressed=true]")
        ?.scrollIntoView({ block: "center" });
  }, [years, year]);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  function choose(iso: string) {
    onChange(iso);
    close();
  }
  function turn(delta: number) {
    const next = shiftMonth(cursor, delta);
    move(overview ? next : next < low ? low : next > high ? high : next);
  }
  return createPortal(
    <dialog
      className="calendar"
      aria-label={label}
      ref={ref}
      onCancel={close}
      onKeyDown={(e) => {
        const target = e.target as HTMLElement;
        const list = target.closest(".calMonths,.calDays");
        if (!list) return;
        const columns = overview || years ? 3 : 7;
        const change: Record<string, number> = {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowDown: columns,
          ArrowUp: -columns,
        };
        const delta = change[e.key];
        if (!delta) return;
        e.preventDefault();
        const cells = Array.from(list.querySelectorAll("button"));
        cells[cells.indexOf(target as HTMLButtonElement) + delta]?.focus();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="calBody">
        <div className="calCaption">
          <CalendarDays size={18} />
          <span>{label}</span>
          <button type="button" aria-label="Fechar calendário" onClick={close}>
            <X />
          </button>
        </div>
        <div className="calNav">
          <button
            type="button"
            aria-label={overview ? "Ano anterior" : "Mês anterior"}
            disabled={overview ? year <= from : cursor <= low}
            onClick={() => turn(-step)}
          >
            <ChevronLeft />
          </button>
          <div aria-live="polite">
            {!monthly && (
              <button
                type="button"
                onClick={() => {
                  browse(false);
                  toggle(!overview);
                }}
              >
                {months[month - 1]}
                <ChevronDown />
              </button>
            )}
            <button
              type="button"
              aria-label={"Escolher ano, " + year}
              onClick={() => browse(!years)}
            >
              {year}
              <ChevronDown />
            </button>
          </div>
          <button
            type="button"
            aria-label={overview ? "Próximo ano" : "Próximo mês"}
            disabled={overview ? year >= to : cursor >= high}
            onClick={() => turn(step)}
          >
            <ChevronRight />
          </button>
        </div>
        {years ? (
          <div className="calMonths calYears">
            {Array.from(
              { length: Math.min(newest - from + 1, 150) },
              (_, i) => newest - i,
            ).map((y) => (
              <button
                key={y}
                type="button"
                aria-pressed={y === year}
                onClick={() => {
                  turn((y - year) * 12);
                  browse(false);
                }}
              >
                {y}
              </button>
            ))}
          </div>
        ) : overview ? (
          <div className="calMonths">
            {months.map((name, i) => {
              const iso = year + "-" + pad(i + 1),
                has = marked?.includes(iso);
              return (
                <button
                  type="button"
                  key={name}
                  aria-current={iso === now.slice(0, 7) ? "date" : undefined}
                  aria-label={
                    name + " de " + year + (has ? ", com campanha" : "")
                  }
                  aria-pressed={value.slice(0, 7) === iso}
                  disabled={(iso < low && !marked?.includes(iso)) || iso > high}
                  onClick={() => {
                    if (monthly) choose(iso);
                    else {
                      move(iso);
                      toggle(false);
                    }
                  }}
                >
                  {name.slice(0, 3)}
                  {has && <i />}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="calDays">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((n) => (
              <span key={n}>{n}</span>
            ))}
            {Array.from({ length: days }, (_, i) => {
              const iso = cursor + "-" + pad(i + 1);
              return (
                <button
                  type="button"
                  key={iso}
                  style={i === 0 ? { gridColumnStart: first + 1 } : undefined}
                  aria-label={fmt(iso, { dateStyle: "long" })}
                  aria-pressed={iso === value}
                  aria-current={now === iso ? "date" : undefined}
                  disabled={iso < min || iso > max}
                  onClick={() => choose(iso)}
                >
                  {i + 1}
                </button>
              );
            })}
          </div>
        )}
        <div className="calBottom">
          {marked?.length ? (
            <span>
              <i />
              Com campanha
            </span>
          ) : (
            <button type="button" onClick={close}>
              Cancelar
            </button>
          )}
          <button
            type="button"
            disabled={now < min || now > max}
            onClick={() => choose(now)}
          >
            {monthly ? "Mês atual" : "Hoje"}
          </button>
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export function MonthField(props: PickerProps) {
  const { label, value, min, onChange, marked } = props;
  const [open, show] = useState(false);
  const previous = shiftMonth(value, -1);
  return (
    <div className="calField">
      <span>{label}</span>
      <div className="monthBar">
        <button
          type="button"
          aria-label="Mês anterior"
          disabled={
            value === "1000-01" ||
            (!!min && previous < min && !marked?.includes(previous))
          }
          onClick={() => onChange(previous)}
        >
          <ChevronLeft />
        </button>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => show(true)}
        >
          <CalendarDays />
          {monthLabel(value)}
          <ChevronDown />
        </button>
        <button
          type="button"
          aria-label="Próximo mês"
          disabled={value === "9999-12"}
          onClick={() => onChange(shiftMonth(value, 1))}
        >
          <ChevronRight />
        </button>
      </div>
      {open && <Calendar {...props} monthly close={() => show(false)} />}
    </div>
  );
}

type DateProps = {
  onDate?: (value:string)=>void;
  label: string;
  name: string;
  defaultValue?: string | null;
  min?: string;
  max?: string;
  required?: boolean;
  time?: boolean;
};
export function DateField({
  label,
  name,
  defaultValue,
  min = "1000-01-01",
  max = "9999-12-31",
  required,
  time,
  onDate,
}: DateProps) {
  const initial = defaultValue || "";
  const [text, write] = useState(localDate(initial)),
    [hour, setHour] = useState(initial.slice(11, 16)),
    [open, show] = useState(false);
  const id = useId(),
    field = useRef<HTMLInputElement>(null),
    clock = useRef<HTMLInputElement>(null);
  const iso = parseDate(text);
  useEffect(()=>{onDate?.(iso||"")},[iso,onDate]);
  const error = !text
    ? ""
    : !iso
      ? "Use uma data válida no formato DD/MM/AAAA."
      : iso < min
        ? "Escolha a partir de " + localDate(min) + "."
        : iso > max
          ? "Escolha até " + localDate(max) + "."
          : "";
  useEffect(() => {
    field.current?.setCustomValidity(error);
  }, [error]);
  useEffect(() => {
    const form = field.current?.form;
    function reset() {
      write(localDate(initial));
      setHour(initial.slice(11, 16));
    }
    form?.addEventListener("reset", reset);
    return () => form?.removeEventListener("reset", reset);
  }, [initial]);
  return (
    <div className="calField">
      <label htmlFor={id}>{label}</label>
      <div className="calInputs">
        <div>
          <input
            id={id}
            ref={field}
            inputMode="numeric"
            autoComplete={name === "birth_date" ? "bday" : "off"}
            placeholder="DD/MM/AAAA"
            required={required || !!hour}
            value={text}
            onChange={(e) => {
              const raw = e.target.value;
              write(/^\d{4}-\d\d-\d\d$/.test(raw) ? localDate(raw) : mask(raw));
            }}
          />
          <button
            type="button"
            aria-label={"Abrir calendário de " + label}
            aria-haspopup="dialog"
            aria-expanded={open}
            onClick={() => show(true)}
          >
            <CalendarDays />
          </button>
        </div>
        {time && (
          <div>
            <Clock3 />
            <input
              aria-label={"Horário · " + label}
              ref={clock}
              inputMode="numeric"
              placeholder="HH:MM"
              pattern="([01][0-9]|2[0-3]):[0-5][0-9]"
              title="Horário de 00:00 a 23:59"
              required={required || !!text}
              value={hour}
              onChange={(e) => setHour(mask(e.target.value, true))}
            />
          </div>
        )}
      </div>
      <input
        type="hidden"
        name={name}
        value={iso && !error ? iso + (time ? "T" + hour : "") : ""}
      />
      {open && (
        <Calendar
          label={label}
          min={min}
          max={max}
          value={error ? "" : iso}
          close={() => show(false)}
          onChange={(v) => {
            write(localDate(v));
            if (time && !hour)
              requestAnimationFrame(() => clock.current?.focus());
          }}
        />
      )}
    </div>
  );
}
