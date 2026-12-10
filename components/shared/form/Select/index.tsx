"use client";

import clsx from "clsx";
import { forwardRef, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IconChevronDown, IconPlus } from "@tabler/icons-react";
import { Label } from "../Label";
import { Button } from "../../Button";
import { usePopoverLayer } from "../../PopoverLayer";
import { useTranslations } from "next-intl";

export type SelectOption = {
  value: string;
  label: string;
};

export type SelectType = {
  options: SelectOption[];
  isLoading?: boolean;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  classes?: string;
  value?: string;
  onChange?: (value: string, isCustom?: boolean) => void;
  id?: string;
  name?: string;
  label?: string;
  /** Accessible name when there is no visible `label` (e.g. the caption is rendered by the parent). */
  ariaLabel?: string;
  error?: string;
  allowCustom?: boolean;
  customOptionLabel?: string;
  /** With a search field (combobox with a filtered listbox); `false` — a plain list. */
  searchable?: boolean;
};

export type SelectProps = {
  input: SelectType;
};

const MENU_MAX_HEIGHT = 280;
const MENU_MAX_HEIGHT_COMPACT = 240;
const MENU_GAP = 4;

type MenuPosition = { left: number; width: number; top?: number; bottom?: number; upward: boolean };

type MenuItem = { key: string; label: string; selected: boolean; onSelect: () => void };

export const Select = forwardRef<HTMLDivElement, SelectProps>(({ input }, _ref) => {
  const {
    options,
    isLoading,
    placeholder,
    searchPlaceholder,
    emptyText,
    classes,
    value,
    onChange,
    id,
    name,
    label,
    ariaLabel,
    error,
    allowCustom = false,
    customOptionLabel,
    searchable = true,
  } = input;
  const t = useTranslations("components.select");
  const popoverLayer = usePopoverLayer();

  const baseId = useId();
  const triggerId = id || `${baseId}-trigger`;
  const labelId = `${baseId}-label`;
  const valueId = `${baseId}-value`;
  const listboxId = `${baseId}-listbox`;
  const errorId = `${baseId}-error`;
  const optionId = (index: number) => `${baseId}-option-${index}`;

  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [position, setPosition] = useState<MenuPosition | null>(null);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const anchorRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listboxRef = useRef<HTMLDivElement | null>(null);

  const selectedOption = options.find((option) => option.value === value);
  const displayLabel = selectedOption?.label ?? value;

  const trimmedSearch = search.trim();
  const filteredOptions = searchable
    ? options.filter((option) => option.label.toLowerCase().includes(trimmedSearch.toLowerCase()))
    : options;

  const showCustomOption = searchable && allowCustom && trimmedSearch.length > 0 && filteredOptions.length === 0;

  const close = ({ focusTrigger = true } = {}) => {
    setIsOpen(false);
    setSearch("");
    if (focusTrigger) triggerRef.current?.focus();
  };

  const open = () => {
    setIsOpen(true);
    setActiveIndex(
      Math.max(
        0,
        options.findIndex((option) => option.value === value),
      ),
    );
  };

  const handleAcceptCustom = () => {
    onChange?.(trimmedSearch || "", true);
    close();
  };

  const handleSelect = (option: SelectOption) => {
    onChange?.(option.value, false);
    close();
  };

  const items: MenuItem[] = isLoading
    ? []
    : showCustomOption
      ? [
          {
            key: "__custom",
            label: customOptionLabel
              ? customOptionLabel.replace("{value}", trimmedSearch)
              : t("useCustom", { value: trimmedSearch }),
            selected: false,
            onSelect: handleAcceptCustom,
          },
        ]
      : filteredOptions.map((option) => ({
          key: option.value,
          label: option.label,
          selected: option.value === value,
          onSelect: () => handleSelect(option),
        }));

  const activeItemIndex = items.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), items.length - 1);

  // Keyboard inside the open menu (search field or the list itself).
  const handleMenuKeyDown = (event: React.KeyboardEvent) => {
    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        setActiveIndex(Math.min(activeItemIndex + 1, items.length - 1));
        break;
      case "ArrowUp":
        event.preventDefault();
        setActiveIndex(Math.max(activeItemIndex - 1, 0));
        break;
      case "Home":
        if (searchable) break; // Home/End move the caret in the search field.
        event.preventDefault();
        setActiveIndex(0);
        break;
      case "End":
        if (searchable) break;
        event.preventDefault();
        setActiveIndex(items.length - 1);
        break;
      case "Enter":
        event.preventDefault();
        if (activeItemIndex >= 0) items[activeItemIndex].onSelect();
        break;
      case "Escape":
        // Close only the list, not the modal around it (ModalWrapper skips prevented Escape).
        event.preventDefault();
        event.stopPropagation();
        close();
        break;
      case "Tab":
        event.preventDefault();
        close();
        break;
    }
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent) => {
    if (!isOpen && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.preventDefault();
      open();
    }
  };

  // Close on a click outside the trigger and the menu (the menu is portaled, so check both).
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (containerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      setIsOpen(false);
      setSearch("");
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  // The menu is `position: fixed` next to the trigger; follow it on scroll (any container) and resize.
  useLayoutEffect(() => {
    if (!isOpen) return;

    const update = () => {
      const anchor = anchorRef.current;
      if (!anchor) return;
      const rect = anchor.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const menuHeight = searchable ? MENU_MAX_HEIGHT : MENU_MAX_HEIGHT_COMPACT;
      const upward = spaceBelow < menuHeight && spaceAbove > spaceBelow;
      setPosition({
        left: rect.left,
        width: rect.width,
        upward,
        ...(upward ? { bottom: window.innerHeight - rect.top + MENU_GAP } : { top: rect.bottom + MENU_GAP }),
      });
    };

    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [isOpen, searchable]);

  // Focus goes into the menu: the search field, or the list itself for a plain select.
  const isPositioned = position !== null;
  useEffect(() => {
    if (!isOpen || !isPositioned) return;
    (searchable ? searchInputRef.current : listboxRef.current)?.focus({ preventScroll: true });
  }, [isOpen, searchable, isPositioned]);

  useEffect(() => {
    if (!isOpen || activeItemIndex < 0) return;
    document.getElementById(optionId(activeItemIndex))?.scrollIntoView({ block: "nearest" });
    // optionId depends only on baseId, which is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, activeItemIndex]);

  // Forms here often use the placeholder as the only caption, so it names the control when nothing else does.
  const hiddenLabel = label ? undefined : (ariaLabel ?? placeholder);
  const labelText = label ?? hiddenLabel;
  const activeDescendant = activeItemIndex >= 0 ? optionId(activeItemIndex) : undefined;

  const menu =
    isOpen && position
      ? createPortal(
          <div
            ref={menuRef}
            style={{ left: position.left, width: position.width, top: position.top, bottom: position.bottom }}
            className="pointer-events-auto fixed z-[60] overflow-hidden rounded-xl border border-border bg-secondary shadow-lg">
            {searchable && (
              <div className="p-1">
                <input
                  ref={searchInputRef}
                  type="text"
                  role="combobox"
                  aria-expanded="true"
                  aria-controls={listboxId}
                  aria-autocomplete="list"
                  aria-activedescendant={activeDescendant}
                  aria-label={labelText ?? searchPlaceholder ?? t("search")}
                  autoComplete="off"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setActiveIndex(0);
                  }}
                  onKeyDown={handleMenuKeyDown}
                  placeholder={searchPlaceholder ?? t("search")}
                  className="w-full rounded-lg bg-background px-3 py-2 pr-8 text-sm text-foreground placeholder:text-muted-foreground focus:ring-2 focus:ring-primary focus:outline-none"
                />
              </div>
            )}

            <div
              ref={listboxRef}
              id={listboxId}
              role="listbox"
              tabIndex={searchable ? undefined : -1}
              aria-label={labelText}
              aria-activedescendant={searchable ? undefined : activeDescendant}
              aria-busy={isLoading || undefined}
              onKeyDown={searchable ? undefined : handleMenuKeyDown}
              className="max-h-60 overflow-y-auto p-1 outline-none">
              {isLoading ? (
                <div
                  role="status"
                  className="px-3 py-3 text-sm text-muted-foreground">
                  {t("loading")}
                </div>
              ) : items.length === 0 ? (
                <div
                  role="status"
                  className="px-3 py-3 text-sm text-muted-foreground">
                  {emptyText ?? t("empty")}
                </div>
              ) : (
                items.map((item, index) => (
                  <div
                    key={item.key}
                    id={optionId(index)}
                    role="option"
                    aria-selected={item.selected}
                    // Keep focus in the search field / list while clicking.
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={item.onSelect}
                    onMouseMove={() => index !== activeItemIndex && setActiveIndex(index)}
                    className={clsx(
                      "flex min-h-11 w-full cursor-pointer items-center rounded-md px-3 text-sm",
                      item.selected ? "bg-primary/15 font-medium" : index === activeItemIndex && "bg-background",
                      index === activeItemIndex && "ring-1 ring-primary/40 ring-inset",
                    )}>
                    {item.label}
                  </div>
                ))
              )}
            </div>
          </div>,
          popoverLayer ?? document.body,
        )
      : null;

  return (
    <div
      ref={(node) => {
        containerRef.current = node;
        if (typeof _ref === "function") _ref(node);
        else if (_ref) (_ref as React.MutableRefObject<HTMLDivElement | null>).current = node;
      }}>
      {label ? (
        <Label label={{ text: label, for: triggerId, id: labelId }} />
      ) : hiddenLabel ? (
        <span
          id={labelId}
          className="sr-only">
          {hiddenLabel}
        </span>
      ) : null}

      <div
        ref={anchorRef}
        className="flex w-full items-center gap-2">
        <Button
          ref={triggerRef}
          variant="secondary"
          size="lg"
          type="button"
          id={triggerId}
          name={name}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-controls={isOpen ? listboxId : undefined}
          aria-labelledby={labelText ? `${labelId} ${valueId}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onClick={() => (isOpen ? close() : open())}
          onKeyDown={handleTriggerKeyDown}
          className={clsx(
            "w-full flex-1 justify-between",
            !selectedOption && "text-muted-foreground",
            error && "ring-2 ring-red-500",
            classes,
          )}>
          <span
            id={valueId}
            className="truncate text-sm">
            {isLoading ? t("loading") : displayLabel || placeholder || t("placeholder")}
          </span>
          <IconChevronDown
            aria-hidden
            stroke={2}
            className={clsx(
              "size-6 shrink-0 text-muted-foreground transition-transform",
              isOpen && !position?.upward && "rotate-180",
            )}
          />
        </Button>

        {allowCustom && (
          <Button
            type="button"
            onClick={handleAcceptCustom}
            className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-secondary text-muted-foreground hover:text-foreground"
            aria-label={t("add")}>
            <IconPlus className="size-6" />
          </Button>
        )}
      </div>

      {menu}

      {error && (
        <p
          id={errorId}
          className="mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
});

Select.displayName = "Select";
