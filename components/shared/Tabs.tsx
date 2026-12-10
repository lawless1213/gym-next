"use client";

import { motion, AnimatePresence } from "motion/react";
import { cn } from "@/lib/utils";
import React from "react";
import { centerInScroller } from "@/lib/dom/centerInScroller";
import { Button } from "./Button";

interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  tabsClasses?: string;
}

interface TabsProps<T extends string> {
  /** Item ids must be values of T (the active tab type). */
  items: TabItem[];
  activeTab: T;
  onChange: (id: T) => void;
  children: React.ReactNode;
  tabsClasses?: string;
}

export function Tabs<T extends string>({ items, activeTab, onChange, children, tabsClasses }: TabsProps<T>) {
  const baseId = React.useId();
  const tabRefs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const tabId = (id: string) => `${baseId}-tab-${id}`;
  const panelId = `${baseId}-panel`;
  // Keep one tab focusable even if activeTab matches no item.
  const focusableId = items.some((item) => item.id === activeTab) ? activeTab : items[0]?.id;
  const listRef = React.useRef<HTMLDivElement>(null);
  const centeredOnce = React.useRef(false);

  // When the tabs overflow (a scrollable tablist on a phone), keep the active one in the middle.
  const activeIndex = items.findIndex((item) => item.id === activeTab);
  React.useEffect(() => {
    centerInScroller(listRef.current, tabRefs.current[activeIndex] ?? null, centeredOnce.current);
    centeredOnce.current = true;
  }, [activeIndex]);

  // WAI-ARIA tabs with automatic activation: arrows/Home/End move focus and select.
  const handleKeyDown = (event: React.KeyboardEvent, index: number) => {
    const count = items.length;
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % count,
      ArrowLeft: (index - 1 + count) % count,
      Home: 0,
      End: count - 1,
    };
    const next = targets[event.key];
    if (next === undefined) return;
    event.preventDefault();
    tabRefs.current[next]?.focus();
    onChange(items[next].id as T);
  };

  return (
    <>
      <div
        ref={listRef}
        role="tablist"
        className={cn("relative flex gap-2 rounded-xl bg-secondary p-1 md:gap-4", tabsClasses)}>
        {items.map((item, index) => {
          const isActive = activeTab === item.id;
          return (
            <Button
              variant="link"
              key={item.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              id={tabId(item.id)}
              aria-selected={isActive}
              aria-controls={panelId}
              tabIndex={item.id === focusableId ? 0 : -1}
              onClick={() => onChange(item.id as T)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                "relative z-10 h-auto flex-1 hover:no-underline max-sm:flex-col",
                isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}>
              {isActive && (
                <motion.div
                  layoutId={baseId}
                  className="absolute inset-0 rounded-lg bg-card shadow-sm"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                />
              )}
              {item.icon && (
                <span
                  aria-hidden
                  className="z-20">
                  {item.icon}
                </span>
              )}
              <span className="z-20">{item.label}</span>
            </Button>
          );
        })}
      </div>

      <div className="relative flex-1">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            role="tabpanel"
            id={panelId}
            aria-labelledby={tabId(activeTab)}
            className="flex h-full flex-col gap-3"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.15, ease: "easeOut" }}>
            {children}
          </motion.div>
        </AnimatePresence>
      </div>
    </>
  );
}
