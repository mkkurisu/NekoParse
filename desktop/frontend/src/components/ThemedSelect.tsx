import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

export interface ThemedSelectOption {
  value: string;
  label: string;
  title?: string;
}

interface ThemedSelectProps {
  value: string;
  options: ThemedSelectOption[];
  ariaLabel: string;
  title?: string;
  className?: string;
  onChange: (value: string) => void;
}

export function ThemedSelect({
  value,
  options,
  ariaLabel,
  title,
  className = "",
  onChange,
}: ThemedSelectProps) {
  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : options[0];

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
    const margin = 8;
    const minWidth = Math.max(rect.width, 160);
    const maxAllowedWidth = Math.max(160, window.innerWidth - margin * 2);
    const width = Math.min(Math.max(minWidth, rect.width), Math.min(320, maxAllowedWidth));
    let left = rect.left;
    if (left + width > window.innerWidth - margin) {
      left = Math.max(margin, window.innerWidth - width - margin);
    }
    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const preferUp = spaceBelow < 180 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(300, preferUp ? spaceAbove - 4 : spaceBelow - 4));

    setMenuStyle(
      preferUp
        ? {
            position: "fixed",
            left,
            bottom: window.innerHeight - rect.top + 4,
            width,
            maxHeight,
          }
        : {
            position: "fixed",
            left,
            top: rect.bottom + 4,
            width,
            maxHeight,
          }
    );
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      return;
    }
    updatePosition();
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
  }, [open, selectedIndex, updatePosition]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) {
        return;
      }
      setOpen(false);
    };
    const onViewportChange = () => updatePosition();
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("scroll", onViewportChange, true);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("scroll", onViewportChange, true);
    };
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open || !menuRef.current) {
      return;
    }
    const activeEl = menuRef.current.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const selectAt = (idx: number) => {
    const opt = options[idx];
    if (!opt) {
      return;
    }
    onChange(opt.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (options.length === 0) {
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        setActiveIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!open) {
        setOpen(true);
      } else {
        selectAt(activeIndex);
      }
    } else if (e.key === "Escape" && open) {
      e.preventDefault();
      e.stopPropagation();
      setOpen(false);
    } else if (e.key === "Tab" && open) {
      setOpen(false);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={listboxId}
        title={title ?? selected?.title ?? selected?.label}
        className={`themed-select-trigger ${className}`.trim()}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
      >
        <span className="themed-select-label">{selected?.label ?? ""}</span>
        <ChevronDown
          size={14}
          className={`themed-select-chevron ${open ? "open" : ""}`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="themed-select-menu"
            style={menuStyle}
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              const isActive = idx === activeIndex;
              return (
                <div
                  key={opt.value}
                  role="option"
                  data-option-index={idx}
                  aria-selected={isSelected}
                  title={opt.title ?? opt.label}
                  className={`themed-select-option ${isSelected ? "selected" : ""} ${
                    isActive ? "active" : ""
                  }`.trim()}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    selectAt(idx);
                  }}
                >
                  <span className="themed-select-option-text">{opt.label}</span>
                  {isSelected && <Check size={13} className="themed-select-check" />}
                </div>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
