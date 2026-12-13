import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { desktopClient } from "../api/desktopClient";
import type { Translations } from "../i18n";
import type { DateCount, Locale } from "../types/models";

const LOCALE_TAGS: Record<Locale, string> = {
  tr: "tr-TR",
  en: "en-US",
  de: "de-DE",
};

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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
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

  const dateMap = useMemo(() => {
    const map = new Map<string, DateCount>();
    for (const d of dates) {
      map.set(d.date_key, d);
    }
    return map;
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
        <span>{monthLabel}</span>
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
    </>
  );
}
