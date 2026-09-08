import { BookOpen, ClipboardList, GraduationCap, IdCard, Route, type LucideIcon } from "lucide-react";
import type { JourneyStepId } from "@/types";

export const JOURNEY_STEP_ICONS: Record<JourneyStepId, LucideIcon> = {
  choose_route: Route,
  prepare_learners: ClipboardList,
  learners_test: BookOpen,
  driving_test: GraduationCap,
  licence_issued: IdCard,
};
