/*
 * Sharing a card means sharing its page (/arcana/<id>), whose preview is
 * the card and an invitation to play. The sheet itself is ShareModal.
 */
export const arcanaUrl = (card) => `https://wordsedge.app/arcana/${card.id}`;
export const arcanaShareText = (card) => `I unlocked ${card.name} in Words Edge. ${card.reading} Think you can do better?`;
