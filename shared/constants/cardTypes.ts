export type Suit = "club" | "diamond" | "heart" | "spade";

export type Rank = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14;

export interface Card {
  id: number;      // 0-51
  suit: Suit;
  rank: Rank;      
}

export type cardKey = `${Suit}-${Rank}`;

export type CardMeta = {
  id: number;
  key: cardKey;
  suit: Suit;
  rank: Rank;
};

// Texas Hold'em poker states plus the live Rummy runtime states.
// Both game modes share NetworkCard, so this union covers both.
export type CardState =
  | "deck"
  | "hole"
  | "community"
  | "burn"
  | "hand"
  | "prevcard"
  | "collected";

export const SUITS: Suit[] = ["club", "diamond", "heart", "spade"];

// Helper to generate a complete 52-card poker deck with proper IDs and keys
export const CARD_DECK_META: CardMeta[] = SUITS.flatMap((suit, suitIndex) =>
  Array.from({ length: 13 }, (_, i) => {
    const rank = (i + 2) as Rank; // Maps 0-12 to Ranks 2-14
    return {
      id: suitIndex * 13 + i,
      key: `${suit}-${rank}` as cardKey,
      suit,
      rank,
    };
  })
);




