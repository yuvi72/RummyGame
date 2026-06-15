export const POKER_CONSTANTS = {
  MIN_PLAYERS: 2,
  MAX_PLAYERS: 9,
  STARTING_CHIPS: 1000,
  DEFAULT_SMALL_BLIND: 10,
  DEFAULT_BIG_BLIND: 20,
  TURN_TIME_LIMIT_MS: 15000, // 15 seconds for a player to act
  BOT_THINK_TIME_MS: 2000, // Give the bot a 2-second delay
};

export const DECK_SIZE = 52;
export const CARDS_PER_PLAYER = 2;

export const USER_AVATAR_SIZE = 40;

export const DEFAULT_FONT_CONFIG = {
  fontFamily: "sans-serif",
  fontSize: 20,
  fontWeight: "bold",
};

export const DEAL_ANIMATION = {
  duration: 500,
  delayStep: 120,
};

export const MOVE_ANIMATION = {
  duration: 800,
};

export const EASING_OUT = "exp";

export type Positions = {
  x: number;
  y: number;
};
