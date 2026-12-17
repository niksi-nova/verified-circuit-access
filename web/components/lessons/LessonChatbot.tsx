"use client";

import { DiagramChatbot } from "@/components/DiagramChatbot";

export function LessonChatbot(props: {
  lessonId: string; title: string; currentText: string; rate: number; onOpen: () => void;
}) {
  return <DiagramChatbot {...props} contextId={props.lessonId}
    endpoint={`/api/lessons/${encodeURIComponent(props.lessonId)}/chat`} />;
}
