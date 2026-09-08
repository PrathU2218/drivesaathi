import { Cake, Camera, Home, IdCard, Stethoscope, type LucideIcon } from "lucide-react";

export const DOCUMENT_ICONS: Record<string, LucideIcon> = {
  "doc-identity": IdCard,
  "doc-address": Home,
  "doc-age": Cake,
  "doc-photo": Camera,
  "doc-medical": Stethoscope,
};

export function iconForDocument(id: string): LucideIcon {
  return DOCUMENT_ICONS[id] ?? IdCard;
}
