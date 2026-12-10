"use client";

import { useState } from "react";
import { ModalWrapper } from "../ModalWrapper";
import { useTranslations } from "next-intl";
import { Tabs } from "@/components/shared/Tabs";
import { AiChatContent } from "./_components/Chat";
import { AiGeneration } from "./_components/Generation";
import { Preview } from "./_components/Preview";
import { useUserPreferences } from "@/providers/UserPreferencesProvider";
import ActionCard from "@/components/widgets/cards/ActionCard";

type AiTab = "generation" | "chat";

export function AiModal() {
  const t = useTranslations("ai.modal");
  const { params } = useUserPreferences();
  const [activeTab, setActiveTab] = useState<AiTab>("chat");
  const [isPreview, setIsPreview] = useState(!params.subscribed.isActive);

  const tabItems = [
    {
      id: "chat",
      label: t("tabs.chat"),
      title: t("chat.title"),
    },
    {
      id: "generation",
      label: t("tabs.generation"),
      title: t("title"),
    },
  ];

  const content: Record<AiTab, React.ReactNode> = {
    generation: <AiGeneration />,
    chat: <AiChatContent />,
  };

  return (
    <ModalWrapper
      modalType="ai"
      size="high"
      title={tabItems.find((tab) => tab.id === activeTab)?.title}>
      <div className="flex flex-1 flex-col justify-center gap-4">
        {!isPreview && !params.subscribed.isActive && (
          <ActionCard
            classNames="bg-secondary text-sm text-center"
            title={t("subscribe.tries", { count: params.subscribed.freeAiTries })}
          />
        )}
        {isPreview ? (
          <Preview onChange={setIsPreview} />
        ) : (
          <Tabs
            items={tabItems}
            activeTab={activeTab}
            tabsClasses="sticky top-0 z-1"
            onChange={setActiveTab}>
            {content[activeTab]}
          </Tabs>
        )}
      </div>
    </ModalWrapper>
  );
}
