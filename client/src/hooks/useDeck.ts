import { SkImage } from "@shopify/react-native-skia";
import { CARD_DECK_META, CardMeta } from "../../../shared/constants/cardTypes";
import { useCard } from "./usecard";
import  { useMemo } from "react";

export type Card = CardMeta & {
  image: SkImage | null;
};

export function useDeck(): Card[] {
  const faces = useCard();

  return useMemo(
    () =>
      CARD_DECK_META.map(meta => ({
        ...meta,
        image: faces[meta.key] ?? null,
      })),
    [faces],
  );
}
