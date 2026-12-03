import { describe, it, expect } from "vitest";
import {
  calculatePlayPileTotal,
  createHeatCards,
  createInitialDeck,
  discardAllPlayed,
  drawCardsToLimit,
  drawOneCard,
  finishPlayCards,
  getCardSplitValues,
  getPlayButtonTotal,
  hasPlusEffect,
  moveCardBetweenPiles,
  moveHeatToDiscard,
  playCardFromHand,
  recycleDiscardPile,
  setCardSelectedValue,
  setupInitialGame,
  unplayCardToHand,
} from "./gameLogic";
import { gameReducer } from "../context/gameReducer";

describe("Game Logic - Pure Functions", () => {
  it("initializes a standard 18-card deck", () => {
    const deck = createInitialDeck();
    expect(deck).toHaveLength(18);
    expect(deck.every((c) => !c.faceUp)).toBe(true);
  });

  it("creates initial heat pile cards with type 'H' and face up", () => {
    const heatCards = createHeatCards();
    expect(heatCards).toHaveLength(6);
    expect(heatCards.every((c) => c.type === "H")).toBe(true);
    expect(heatCards.every((c) => c.faceUp)).toBe(true);
  });

  it("sets up initial game state with 6 heat, 7 hand, and 11 draw cards", () => {
    const state = setupInitialGame();
    expect(state.heatPile).toHaveLength(6);
    expect(state.heatPile.every((c) => c.faceUp)).toBe(true);
    expect(state.heatPile.every((c) => c.type === "H")).toBe(true);
    expect(state.hand).toHaveLength(7);
    expect(state.hand.every((c) => c.faceUp)).toBe(true);
    expect(state.drawPile).toHaveLength(11);
    expect(state.drawPile.every((c) => !c.faceUp)).toBe(true);
    expect(state.discardPile).toHaveLength(0);
    expect(state.playPile).toHaveLength(0);
  });

  it("calculates play pile total correctly including '1 | 5', '4+', and special cards", () => {
    const total = calculatePlayPileTotal([
      { id: "1", type: "1", faceUp: true },
      { id: "2", type: "3", faceUp: true },
      { id: "3", type: "4", faceUp: true },
      { id: "4", type: "1 | 5", faceUp: true },
      { id: "5", type: "+", faceUp: true },
      { id: "6", type: "H", faceUp: true },
      { id: "7", type: "4+", faceUp: true },
    ]);
    // 1 + 3 + 4 + 1 + 4 = 13
    expect(total).toBe(13);
  });

  it("identifies cards with '+' symbol via hasPlusEffect", () => {
    expect(hasPlusEffect({ id: "p1", type: "+", faceUp: true })).toBe(true);
    expect(hasPlusEffect({ id: "p2", type: "4+", faceUp: true })).toBe(true);
    expect(hasPlusEffect({ id: "p3", type: "2+", faceUp: true })).toBe(true);
    expect(hasPlusEffect({ id: "s1", type: "4", faceUp: true })).toBe(false);
    expect(hasPlusEffect({ id: "s2", type: "1 | 5", faceUp: true })).toBe(false);
    expect(hasPlusEffect({ id: "h1", type: "H", faceUp: true })).toBe(false);
  });

  it("extracts split values from a card with '|'", () => {
    expect(getCardSplitValues({ id: "1", type: "1 | 5", faceUp: true })).toEqual([1, 5]);
    expect(getCardSplitValues({ id: "2", type: "2 | 4", faceUp: true })).toEqual([2, 4]);
    expect(getCardSplitValues({ id: "3", type: "3", faceUp: true })).toEqual([]);
  });

  it("calculates total using selectedValue when chosen for '|' cards", () => {
    const total = calculatePlayPileTotal([
      { id: "1", type: "3", faceUp: true },
      { id: "2", type: "1 | 5", faceUp: true, selectedValue: 5 },
    ]);
    // 3 + 5 = 8
    expect(total).toBe(8);
  });

  it("updates selectedValue on a play pile card using setCardSelectedValue", () => {
    const state = setupInitialGame();
    const withSplitCard = {
      ...state,
      playPile: [{ id: "split-1", type: "1 | 5", faceUp: true }],
    };
    expect(getPlayButtonTotal(withSplitCard)).toBe(1);

    const updated = setCardSelectedValue(withSplitCard, "split-1", 5);
    expect(updated.playPile[0].selectedValue).toBe(5);
    expect(getPlayButtonTotal(updated)).toBe(5);
  });

  it("plays a card from hand to play pile", () => {
    const state = setupInitialGame();
    const cardId = state.hand[0].id;
    const next = playCardFromHand(state, cardId);

    expect(next.hand).toHaveLength(6);
    expect(next.playPile).toHaveLength(1);
    expect(next.playPile[0].id).toBe(cardId);
    expect(next.playPile[0].faceUp).toBe(true);
  });

  it("unplays (undoes) a card from play pile back to hand", () => {
    const state = setupInitialGame();
    const cardId = state.hand[0].id;
    const played = playCardFromHand(state, cardId);
    const unplayed = unplayCardToHand(played, cardId);

    expect(unplayed.hand).toHaveLength(7);
    expect(unplayed.playPile).toHaveLength(0);
    expect(unplayed.hand[unplayed.hand.length - 1].id).toBe(cardId);
  });

  it("draws cards up to hand limit (7)", () => {
    const state = setupInitialGame();
    // Play 3 cards
    let current = playCardFromHand(state, state.hand[0].id);
    current = playCardFromHand(current, current.hand[0].id);
    current = playCardFromHand(current, current.hand[0].id);
    expect(current.hand).toHaveLength(4);

    const refilled = drawCardsToLimit(current);
    expect(refilled.hand).toHaveLength(7);
    expect(refilled.drawPile).toHaveLength(state.drawPile.length - 3);
  });

  it("moves heat card to discard", () => {
    const state = setupInitialGame();
    const next = moveHeatToDiscard(state);
    expect(next.heatPile).toHaveLength(5);
    expect(next.discardPile).toHaveLength(1);
  });

  it("does not recycle discard pile when draw pile is not empty", () => {
    const state = setupInitialGame();
    const withDiscard = moveHeatToDiscard(state);
    expect(withDiscard.drawPile.length).toBeGreaterThan(0);
    expect(withDiscard.discardPile).toHaveLength(1);

    const attempted = recycleDiscardPile(withDiscard);
    expect(attempted.discardPile).toHaveLength(1);
    expect(attempted.drawPile).toHaveLength(withDiscard.drawPile.length);
  });

  it("recycles discard pile into draw pile face down and shuffled when draw pile is empty", () => {
    const state = setupInitialGame();
    const withEmptyDraw = {
      ...state,
      drawPile: [],
      discardPile: [
        { id: "d1", type: "1", faceUp: true },
        { id: "d2", type: "2", faceUp: true },
      ],
    };

    const recycled = recycleDiscardPile(withEmptyDraw);
    expect(recycled.discardPile).toHaveLength(0);
    expect(recycled.drawPile).toHaveLength(2);
    expect(recycled.drawPile.every((c) => !c.faceUp)).toBe(true);
  });

  it("finishes play cards by routing 'H' cards to heat and others to discard", () => {
    const state = setupInitialGame();
    const withPlayed = {
      ...state,
      playPile: [
        { id: "h1", type: "H", faceUp: true },
        { id: "s1", type: "2", faceUp: true },
        { id: "s2", type: "4", faceUp: true },
      ],
    };

    const finished = finishPlayCards(withPlayed);
    expect(finished.playPile).toHaveLength(0);
    expect(finished.heatPile).toHaveLength(state.heatPile.length + 1);
    expect(finished.discardPile).toHaveLength(2);
  });

  it("moves cards between arbitrary piles for drag and drop", () => {
    const state = setupInitialGame();
    const card = state.hand[0];
    const moved = moveCardBetweenPiles(state, card.id, "hand", "discardPile");

    expect(moved.hand).toHaveLength(6);
    expect(moved.discardPile).toHaveLength(1);
    expect(moved.discardPile[0].id).toBe(card.id);
  });

  it("retains play cards total after playing cards, and resets to zero only when a new card is played to play area", () => {
    const state = setupInitialGame();
    expect(getPlayButtonTotal(state)).toBe(0);

    // Setup cards in play pile (speed 3 and 4 -> total 7)
    const withCardsInPlay = {
      ...state,
      playPile: [
        { id: "c1", type: "3", faceUp: true },
        { id: "c2", type: "4", faceUp: true },
      ],
      hand: [
        { id: "h1", type: "2", faceUp: true },
        { id: "h2", type: "+", faceUp: true },
      ],
    };
    expect(getPlayButtonTotal(withCardsInPlay)).toBe(7);

    // Finish playing cards: playPile cleared, but button total is NOT reset to 0
    const finished = finishPlayCards(withCardsInPlay);
    expect(finished.playPile).toHaveLength(0);
    expect(finished.lastPlayedTotal).toBe(7);
    expect(getPlayButtonTotal(finished)).toBe(7);

    // Play a new card to the play area (speed 2)
    const newTurnState = playCardFromHand(finished, "h1");
    expect(newTurnState.playPile).toHaveLength(1);
    // The previous 7 is reset, and the button now reflects only the new card's total
    expect(newTurnState.lastPlayedTotal).toBe(0);
    expect(getPlayButtonTotal(newTurnState)).toBe(2);

    // Unplay the card: playPile becomes empty, total resets to 0 (not back to 7)
    const unplayed = unplayCardToHand(newTurnState, "h1");
    expect(unplayed.playPile).toHaveLength(0);
    expect(getPlayButtonTotal(unplayed)).toBe(0);
  });

  it("resets previous play cards total to zero when moving a card to play area via drag and drop", () => {
    const state = setupInitialGame();
    const finished = finishPlayCards({
      ...state,
      playPile: [{ id: "c1", type: "4", faceUp: true }],
      hand: [{ id: "h1", type: "1", faceUp: true }],
    });
    expect(getPlayButtonTotal(finished)).toBe(4);

    // Drag card h1 into playPile
    const moved = moveCardBetweenPiles(finished, "h1", "hand", "playPile");
    expect(moved.playPile).toHaveLength(1);
    expect(moved.lastPlayedTotal).toBe(0);
    expect(getPlayButtonTotal(moved)).toBe(1);
  });
});

describe("Game Reducer Integration", () => {
  it("processes game actions predictably", () => {
    let state = setupInitialGame();

    // Draw one card action
    const cardId = state.hand[0].id;
    state = gameReducer(state, {
      type: "PLAY_CARD_FROM_HAND",
      payload: { cardId },
    });
    expect(state.hand).toHaveLength(6);
    expect(state.playPile).toHaveLength(1);

    state = gameReducer(state, { type: "DRAW_ONE_CARD" });
    expect(state.hand).toHaveLength(7);

    state = gameReducer(state, { type: "DISCARD_ALL_PLAYED" });
    expect(state.playPile).toHaveLength(0);
    expect(state.discardPile).toHaveLength(1);

    // Set card selected value action
    const withSplit = {
      ...state,
      playPile: [{ id: "split-card", type: "1 | 5", faceUp: true }],
    };
    const updated = gameReducer(withSplit, {
      type: "SET_CARD_SELECTED_VALUE",
      payload: { cardId: "split-card", selectedValue: 5 },
    });
    expect(updated.playPile[0].selectedValue).toBe(5);
  });
});
