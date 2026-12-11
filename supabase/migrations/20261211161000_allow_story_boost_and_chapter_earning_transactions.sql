-- D-Coin spend functions write these transaction types. Keep the database
-- constraint aligned with the supported wallet operations.
alter table public.dcoin_transactions
 drop constraint if exists dcoin_transactions_transaction_type_check;

alter table public.dcoin_transactions
 add constraint dcoin_transactions_transaction_type_check
 check (transaction_type = any (array[
  'purchase'::text,
  'chapter_unlock'::text,
  'chapter_earning'::text,
  'gift_sent'::text,
  'gift_received'::text,
  'story_boost'::text,
  'promotion'::text,
  'reward'::text,
  'refund'::text,
  'admin_adjustment'::text,
  'reversal'::text
 ]));
