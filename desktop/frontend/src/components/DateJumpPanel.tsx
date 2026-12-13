import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from "lucide-react";
import { desktopClient } from "../api/desktopClient";
import { formatMessage, type Translations } from "../i18n";
import type { DateCount, Locale } from "../types/models";
import { formatNumber } from "../utils/format";

const LOCALE_TAGS: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-US",
  de: "de-DE",
};

interface MonthSummary {
  month: number;
  days: number;
  messages: number;
}

interface DateJumpPanelProps {
  chatId: string;
  locale: Locale;
  t: Translations;
  onJumpToSeq: (seq: number) => void;
}

export function DateJumpPanel({
  chatId,
  locale,
  t,
  onJumpToSeq,
}: DateJumpPanelProps) {
  const [dates, setDates] = useState<DateCount[]>([]);
  const [monthCursor, setMonthCursor] = useState<{ year: number; month: number }>(
    () => {
      const now = new Date();
      return { year: now.getFullYear(), month: now.getMonth() };
    }
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerYear, setPickerYear] = useState<number>(() => new Date().getFullYear());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPickerOpen(false);
    void desktopClient
      .listAvailableDates(chatId)
      .then((res) => {
        if (cancelled) {
          return;
        }
        setDates(res);
        const latest = res[res.length - 1];
        if (latest) {
          const [y, m] = latest.date_key.split("-").map(Number);
          if (y && m) {
            setMonthCursor({ year: y, month: m - 1 });
            setPickerYear(y);
          }
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [chatId]);

  const { dateMap, availableYears, monthsByYear } = useMemo(() => {
    const map = new Map<string, DateCount>();
    const yMap = new Map<number, Map<number, MonthSummary>>();

    for (const d of dates) {
      map.set(d.date_key, d);
      const [y, m] = d.date_key.split("-").map(Number);
      if (!y || !m) {
        continue;
      }
      const monthIdx = m - 1;
      let mMap = yMap.get(y);
      if (!mMap) {
        mMap = new Map<number, MonthSummary>();
        yMap.set(y, mMap);
      }
      const cur = mMap.get(monthIdx) ?? { month: monthIdx, days: 0, messages: 0 };
      cur.days += 1;
      cur.messages += d.count;
      mMap.set(monthIdx, cur);
    }

    const years = Array.from(yMap.keys()).sort((a, b) => a - b);
    const sortedMonths = new Map<number, MonthSummary[]>();
    for (const y of years) {
      const list = Array.from(yMap.get(y)!.values()).sort((a, b) => a.month - b.month);
      sortedMonths.set(y, list);
    }
    return { dateMap: map, availableYears: years, monthsByYear: sortedMonths };
  }, [dates]);

  if (loading) {
    return <div style={{ color: "var(--text-muted)" }}>{t.loading}</div>;
  }

  if (dates.length === 0) {
    return <div style={{ color: "var(--text-muted)" }}>{t.noDates}</div>;
  }

  const { year, month } = monthCursor;
  const firstDay = new Date(year, month, 1);
  const leadingBlanks = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const monthLabel = new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
    year: "numeric",
    month: "long",
  }).format(firstDay);

  const shiftMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setMonthCursor({ year: next.getFullYear(), month: next.getMonth() });
  };

  const togglePicker = () => {
    if (!pickerOpen) {
      const targetYear = monthsByYear.has(year)
        ? year
        : availableYears[availableYears.length - 1] ?? year;
      setPickerYear(targetYear);
    }
    setPickerOpen((prev) => !prev);
  };

  const activeYearMonths = monthsByYear.get(pickerYear) ?? [];

  return (
    <>
      <div className="calendar-header">
        <button
          type="button"
          className="icon-btn"
          title={t.prevMonth}
          aria-label={t.prevMonth}
          onClick={() => shiftMonth(-1)}
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          className="cal-month-trigger"
          title={t.selectMonthYear}
          aria-expanded={pickerOpen}
          onClick={togglePicker}
        >
          <span>{monthLabel}</span>
          {pickerOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        <button
          type="button"
          className="icon-btn"
          title={t.nextMonth}
          aria-label={t.nextMonth}
          onClick={() => shiftMonth(1)}
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {pickerOpen ? (
        <div className="cal-picker">
          <div className="cal-year-pills">
            {availableYears.map((y) => (
              <button
                key={y}
                type="button"
                className={`cal-year-pill ${y === pickerYear ? "active" : ""}`}
                onClick={() => setPickerYear(y)}
              >
                {y}
              </button>
            ))}
          </div>
          <div className="cal-month-grid">
            {activeYearMonths.map((info) => {
              const label = new Intl.DateTimeFormat(LOCALE_TAGS[locale], {
                month: "long",
              }).format(new Date(pickerYear, info.month, 1));
              const isCurrent = pickerYear === year && info.month === month;
              return (
                <button
                  key={info.month}
                  type="button"
                  className={`cal-month-btn ${isCurrent ? "active" : ""}`}
                  onClick={() => {
                    setMonthCursor({ year: pickerYear, month: info.month });
                    setPickerOpen(false);
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 600 }}>{label}</span>
                  <span className="cal-month-meta">
                    {formatMessage(t.datePickerDays, {
                      days: formatNumber(info.days, locale),
                      messages: formatNumber(info.messages, locale),
                    })}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="calendar-grid">
          {t.weekdaysShort.map((wd) => (
            <div key={wd} className="cal-weekday">
              {wd}
            </div>
          ))}
          {Array.from({ length: leadingBlanks }).map((_, i) => (
            <div key={`blank-${i}`} />
          ))}
          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const key = `${year}-${String(month + 1).padStart(2, "0")}-${String(
              day
            ).padStart(2, "0")}`;
            const info = dateMap.get(key);
            return (
              <button
                key={key}
                type="button"
                disabled={!info}
                className={`cal-day ${info ? "available" : ""}`}
                title={info ? String(info.count) : undefined}
                onClick={() => {
                  if (info) {
                    onJumpToSeq(info.first_seq_id);
                  }
                }}
              >
                {day}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
