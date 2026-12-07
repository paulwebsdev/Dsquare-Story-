alter table public.competition_refund_requests add constraint competition_refund_requests_payment_id_key unique(payment_id);
grant usage on schema private to service_role;