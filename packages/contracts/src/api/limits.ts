/**
 * Limits for lists in requests.
 *
 * Zod records one problem for every invalid entry, and without a limit a single 1 MiB request can hold
 * 500,000 of them, which made the server hold over 100 MiB. With a limit, zod 4.6.6 and later refuse the
 * list before they look at its entries. Every list in a request schema therefore needs `.max()`;
 * request-list-limits.test.ts checks this. Replies come from our own server and stay unlimited, so old
 * data always opens.
 */

/** Tags, prompts, weekdays and other short lists. Far above what a person enters by hand. */
export const MAX_REQUEST_LIST_ENTRIES = 1_000;

/** Lists of ids. A 1 MiB request cannot hold this many, so no request that fits is refused. */
export const MAX_REQUEST_IDS = 27_000;

/**
 * Blocks, list items, text pieces and marks in one note, counted together because these lists are nested.
 * The domain limit is 5,000 nodes and a text piece has at most two marks, so a valid note stays below this.
 */
export const MAX_REQUEST_NOTE_ENTRIES = 15_000;
