// The version of the rules that scores are filed under. Raise one whenever a
// change makes an old time or run no longer comparable. `npm test` fails until
// you do. Campaign floors and endless runs are counted apart, so that changing
// what endless is made of does not clear the campaign boards.
export const RULES = 2; // campaign: physics, balls, mazes, floors
export const ENDLESS_RULES = 3; // endless and daily: the above, or its recipes
