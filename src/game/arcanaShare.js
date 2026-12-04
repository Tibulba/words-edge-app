/*
 * Sharing a card means sharing its page (/arcana/<id>), whose preview is
 * the card and an invitation to play. The sheet itself is ShareModal.
 */
// (the card pages are slayer.studio's: each has its own preview picture there, and leads back to the game)
export const arcanaUrl = (card) => `https://slayer.studio/arcana/${card.id}`;
export const arcanaShareText = (card) => `I unlocked ${card.name} in Words Edge. ${card.reading} Think you can do better?`;
