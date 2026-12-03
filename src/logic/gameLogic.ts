import { GameState, HeatCard, PileName } from "../types/game";
import {
  INITIAL_HEAT_CARDS,
  INITIAL_HEAT_PILE_SIZE,
  MAX_HAND_SIZE,
} from "../constants/cards";

/**
 * Fisher-Yates array shuffle (pure)
 */
export function shuffleCards<T>(items: readonly T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const temp = result[i];
    result[i] = result[j];
    result[j] = temp;
  }
  return result;
}

/**
 * Create a fresh deck with unique IDs and faceUp false
 */
export function createInitialDeck(): HeatCard[] {
  return INITIAL_HEAT_CARDS.map((card, index) => ({
    id: `card-${index}-${card.type}`,
    type: card.type,
    faceUp: false,
  }));
}

/**
 * Create initial heat cards specifically for the heat pile with unique IDs and faceUp true
 */
export function createHeatCards(count: number = INITIAL_HEAT_PILE_SIZE): HeatCard[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `heat-card-${index}`,
    type: "H",
    faceUp: true,
  }));
}

/**
 * Returns true if a card has a '+' symbol (both '+' and '<number>+' cards like '4+')
 */
export function hasPlusEffect(card: HeatCard): boolean {
  return card.type.includes("+");
}

/**
 * Extract numerical options from a card with '|' in its type (e.g. '1 | 5' -> [1, 5])
 */
export function getCardSplitValues(card: HeatCard): number[] {
  if (!card.type.includes("|")) return [];
  return card.type
    .split("|")
    .map((part) => parseInt(part.trim(), 10))
    .filter((num) => !isNaN(num));
}

/**
 * Calculate the total speed value of cards in the play pile
 */
export function calculatePlayPileTotal(playPile: readonly HeatCard[]): number {
  let total = 0;
  for (const card of playPile) {
    if (card.selectedValue !== undefined) {
      total += card.selectedValue;
    } else if (card.type.includes("|")) {
      const splitValues = getCardSplitValues(card);
      total += splitValues.length > 0 ? splitValues[0] : 0;
    } else {
      const parsed = parseInt(card.type, 10);
      if (!isNaN(parsed)) {
        total += parsed;
      }
    }
  }
  return total;
}

/**
 * Set the selected speed value for a card in playPile (e.g. for split cards like '1 | 5')
 */
export function setCardSelectedValue(
  state: GameState,
  cardId: string,
  selectedValue: number
): GameState {
  const newPlayPile = state.playPile.map((card) =>
    card.id === cardId ? { ...card, selectedValue } : card
  );

  return {
    ...state,
    playPile: newPlayPile,
  };
}

/**
 * Get the speed count to display on the play cards button:
 * - Shows current playPile total when cards are in the play area
 * - Retains the previous play's total after cards are played
 * - Resets to zero once a new card is played to the play area (or on initial setup)
 */
export function getPlayButtonTotal(state: GameState): number {
  if (state.playPile.length > 0) {
    return calculatePlayPileTotal(state.playPile);
  }
  return state.lastPlayedTotal ?? 0;
}

/**
 * Initial game state setup:
 * 1. 6 heat cards created for the heat pile (face up)
 * 2. 18 deck cards created and shuffled
 * 3. 7 dealt from deck to player hand and flipped face up
 * 4. Remaining 11 stay in draw pile (face down)
 */
export function setupInitialGame(): GameState {
  // Create 6 heat cards for heat pile
  const heatPileCards = createHeatCards(INITIAL_HEAT_PILE_SIZE);

  // Deck cards shuffled
  const deckCards = shuffleCards(createInitialDeck());

  // 7 cards to hand
  const handCards = deckCards.slice(0, MAX_HAND_SIZE).map((card) => ({
    ...card,
    faceUp: true,
  }));

  // Rest stay in draw pile (face down)
  const drawPileCards = deckCards.slice(MAX_HAND_SIZE).map((card) => ({
    ...card,
    faceUp: false,
  }));

  return {
    drawPile: drawPileCards,
    heatPile: heatPileCards,
    discardPile: [],
    hand: handCards,
    playPile: [],
    isProcessing: false,
    lastPlayedTotal: 0,
  };
}

/**
 * Draw cards from drawPile up to max hand size (7)
 */
export function drawCardsToLimit(state: GameState): GameState {
  const currentHandSize = state.hand.length;
  const cardsNeeded = Math.max(0, MAX_HAND_SIZE - currentHandSize);

  if (cardsNeeded <= 0 || state.drawPile.length === 0) {
    return state;
  }

  const drawCount = Math.min(cardsNeeded, state.drawPile.length);
  const drawnCards = state.drawPile.slice(0, drawCount).map((card) => ({
    ...card,
    faceUp: true,
  }));

  return {
    ...state,
    drawPile: state.drawPile.slice(drawCount),
    hand: [...state.hand, ...drawnCards],
  };
}

/**
 * Draw a single card from draw pile into hand (if hand < 7)
 */
export function drawOneCard(state: GameState): GameState {
  if (state.hand.length >= MAX_HAND_SIZE || state.drawPile.length === 0) {
    return state;
  }

  const topCard = {
    ...state.drawPile[0],
    faceUp: true,
  };

  return {
    ...state,
    drawPile: state.drawPile.slice(1),
    hand: [...state.hand, topCard],
  };
}

/**
 * Play a specific card from hand into playPile
 */
export function playCardFromHand(
  state: GameState,
  cardId: string,
  selectedValue?: number
): GameState {
  const cardIndex = state.hand.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return state;
  }

  const card = state.hand[cardIndex];
  const newHand = state.hand.filter((c) => c.id !== cardId);

  const playedCard: HeatCard = {
    ...card,
    faceUp: true,
    ...(selectedValue !== undefined ? { selectedValue } : {}),
  };

  return {
    ...state,
    hand: newHand,
    playPile: [...state.playPile, playedCard],
    lastPlayedTotal: state.isProcessing ? (state.lastPlayedTotal ?? 0) : 0,
  };
}

/**
 * Unplay/undo: return a card from playPile back to hand
 */
export function unplayCardToHand(state: GameState, cardId: string): GameState {
  const cardIndex = state.playPile.findIndex((c) => c.id === cardId);
  if (cardIndex === -1) {
    return state;
  }

  const card = state.playPile[cardIndex];
  const newPlayPile = state.playPile.filter((c) => c.id !== cardId);

  // Clear selectedValue when returning to hand
  const { selectedValue: _removed, ...cleanCard } = card;

  return {
    ...state,
    playPile: newPlayPile,
    hand: [...state.hand, { ...cleanCard, faceUp: true }],
  };
}

/**
 * Move top card from heat pile to discard pile
 */
export function moveHeatToDiscard(state: GameState): GameState {
  if (state.heatPile.length === 0) {
    return state;
  }

  const topHeatCard = state.heatPile[state.heatPile.length - 1];
  const remainingHeat = state.heatPile.slice(0, -1);

  return {
    ...state,
    heatPile: remainingHeat,
    discardPile: [...state.discardPile, topHeatCard],
  };
}

/**
 * Recycle discard pile back into draw pile:
 * Only allowed when draw pile is empty and discard pile has cards.
 * All cards become face-down, merged into drawPile, then shuffled
 */
export function recycleDiscardPile(state: GameState): GameState {
  if (state.discardPile.length === 0 || state.drawPile.length > 0) {
    return state;
  }

  const recycledCards = state.discardPile.map((card) => ({
    ...card,
    faceUp: false,
  }));

  const combinedDrawPile = shuffleCards(recycledCards);

  return {
    ...state,
    drawPile: combinedDrawPile,
    discardPile: [],
  };
}

/**
 * Finish resolving cards in playPile when no '+' cards remain:
 * - 'H' cards go to heat pile
 * - all other cards go to discard pile
 */
export function finishPlayCards(state: GameState): GameState {
  if (state.playPile.length === 0) {
    return { ...state, isProcessing: false };
  }

  const finalTotal = calculatePlayPileTotal(state.playPile);

  const heatCards: HeatCard[] = [];
  const otherCards: HeatCard[] = [];

  for (const card of state.playPile) {
    if (card.type === "H") {
      heatCards.push({ ...card, faceUp: true });
    } else {
      otherCards.push(card);
    }
  }

  return {
    ...state,
    playPile: [],
    heatPile: [...state.heatPile, ...heatCards],
    discardPile: [...state.discardPile, ...otherCards],
    isProcessing: false,
    lastPlayedTotal: finalTotal,
  };
}

/**
 * Move all cards in playPile to discardPile (used after '+' card resolution)
 */
export function discardAllPlayed(state: GameState): GameState {
  if (state.playPile.length === 0) {
    return { ...state, isProcessing: false };
  }

  const finalTotal = calculatePlayPileTotal(state.playPile);

  return {
    ...state,
    discardPile: [...state.discardPile, ...state.playPile],
    playPile: [],
    isProcessing: false,
    lastPlayedTotal: finalTotal,
  };
}

/**
 * Move a specific card between piles (for drag and drop)
 */
export function moveCardBetweenPiles(
  state: GameState,
  cardId: string,
  from: PileName,
  to: PileName,
  selectedValue?: number
): GameState {
  if (from === to) return state;

  const sourceList = state[from];
  const card = sourceList.find((c) => c.id === cardId);
  if (!card) return state;

  const newSource = sourceList.filter((c) => c.id !== cardId);
  const updatedCard: HeatCard = {
    ...card,
    faceUp: to !== "drawPile", // face-down if moved to draw pile
    ...(selectedValue !== undefined ? { selectedValue } : {}),
    ...(to === "hand" ? { selectedValue: undefined } : {}),
  };

  const newDest = [...state[to], updatedCard];

  return {
    ...state,
    [from]: newSource,
    [to]: newDest,
    ...(to === "playPile" && !state.isProcessing ? { lastPlayedTotal: 0 } : {}),
  };
}
