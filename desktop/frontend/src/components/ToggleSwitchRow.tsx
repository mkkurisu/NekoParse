interface ToggleSwitchRowProps {
  label: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

export function ToggleSwitchRow({
  label,
  description,
  checked,
  onToggle,
}: ToggleSwitchRowProps) {
  return (
    <div className="setting-group">
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div>
          <div className="setting-label">{label}</div>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>
            {description}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          aria-label={label}
          className="toggle-switch"
          onClick={onToggle}
        >
          <span className="toggle-switch-thumb" />
        </button>
      </div>
    </div>
  );
}
