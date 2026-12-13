export interface PollOption {
  label: string;
  votes: number;
}

export interface ParsedPoll {
  question: string;
  options: PollOption[];
  maxVotes: number;
}

const POLL_HEADER_RE = /^(?:ANKET|POLL|UMFRAGE):\s*(.*)$/i;
const POLL_OPTION_RE = /^(?:SEÇENEK|SECENEK|OPTION):\s*(.+?)\s*(?:\((\d+)\s*(?:oy|votes?|Stimmen?)\))?$/i;

export function parsePoll(body: string): ParsedPoll | null {
  if (!body) {
    return null;
  }
  const lines = body
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l !== "");
  if (lines.length < 2) {
    return null;
  }

  const headerMatch = POLL_HEADER_RE.exec(lines[0]!);
  if (!headerMatch) {
    return null;
  }

  const questionLines: string[] = [];
  if (headerMatch[1] && headerMatch[1].trim() !== "") {
    questionLines.push(headerMatch[1].trim());
  }

  const options: PollOption[] = [];
  let inOptions = false;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i]!;
    const optMatch = POLL_OPTION_RE.exec(line);
    if (optMatch) {
      inOptions = true;
      options.push({
        label: optMatch[1]!.trim(),
        votes: optMatch[2] ? Number.parseInt(optMatch[2], 10) : 0,
      });
    } else if (!inOptions) {
      questionLines.push(line);
    } else {
      return null;
    }
  }

  if (options.length === 0 || questionLines.length === 0) {
    return null;
  }

  let maxVotes = 0;
  for (const opt of options) {
    if (opt.votes > maxVotes) {
      maxVotes = opt.votes;
    }
  }
  return { question: questionLines.join("\n"), options, maxVotes };
}
