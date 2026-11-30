import { CardType } from "../types/game";

export interface CardConfig {
  type: CardType;
}

/**
 * Standard starting deck for Heat: Pedal to the Metal (18 cards)
 * - 12 Speed cards (three each of 1, 2, 3, 4)
 * - 3 Starter Upgrade cards ('H', '4+', '1 | 5')
 * - 3 Stress cards ('+')
 */
export const INITIAL_DECK_CARDS: CardConfig[] = [
  { type: "1" },
  { type: "1" },
  { type: "1" },
  { type: "2" },
  { type: "2" },
  { type: "2" },
  { type: "3" },
  { type: "3" },
  { type: "3" },
  { type: "4" },
  { type: "4" },
  { type: "4" },
  { type: "H" },
  { type: "4+" },
  { type: "1 | 5" },
  { type: "+" },
  { type: "+" },
  { type: "+" },
];

export const INITIAL_HEAT_CARDS: CardConfig[] = INITIAL_DECK_CARDS;

export const MAX_HAND_SIZE = 7;
export const INITIAL_HEAT_PILE_SIZE = 6;
