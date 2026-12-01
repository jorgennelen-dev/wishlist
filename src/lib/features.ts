/**
 * Gift suggestions need the gift_suggestions migration
 * (supabase/migrations/20261201201000_gift_suggestions.sql). Until it is
 * applied, the “Suggest a gift” entry points stay hidden.
 */
export const SUGGESTIONS_LIVE = false;
