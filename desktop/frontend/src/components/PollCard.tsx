import { BarChart2 } from "lucide-react";
import { formatMessage, type Translations } from "../i18n";
import type { Locale } from "../types/models";
import { formatNumber } from "../utils/format";
import type { ParsedPoll } from "../utils/poll";

interface PollCardProps {
  poll: ParsedPoll;
  locale: Locale;
  t: Translations;
}

export function PollCard({ poll, locale, t }: PollCardProps) {
  return (
    <div className="poll-card">
      <div className="poll-badge">
        <BarChart2 size={13} />
        <span>{t.pollBadge}</span>
      </div>
      <div className="poll-question">{poll.question}</div>
      <div className="poll-options">
        {poll.options.map((opt, idx) => {
          const pct = poll.maxVotes > 0 ? Math.round((opt.votes / poll.maxVotes) * 100) : 0;
          return (
            <div key={`${idx}-${opt.label}`} className="poll-option">
              <div className="poll-option-bar" style={{ width: `${pct}%` }} />
              <div className="poll-option-row">
                <span className="poll-option-label">{opt.label}</span>
                <span className="poll-option-votes">
                  {formatMessage(t.pollVotes, { count: formatNumber(opt.votes, locale) })}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
