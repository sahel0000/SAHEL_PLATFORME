-- Renames the "bank transfer" payment method to "rip" (RIP / CCP-postal identity) for databases created before this change.
-- Fresh installs already use 'rip', so this is a no-op there.
do $$
declare r record;
begin
  if exists (select 1 from platform_payment_methods where method = 'bank_transfer') or exists (select 1 from pg_constraint where contype = 'c' and pg_get_constraintdef(oid) like '%bank_transfer%') then
    for r in select conrelid::regclass as t, conname from pg_constraint where contype = 'c' and pg_get_constraintdef(oid) like '%bank_transfer%' loop
      execute format('alter table %s drop constraint %I', r.t, r.conname);
    end loop;
    update platform_payment_methods set method = 'rip' where method = 'bank_transfer';
    update store_payment_methods set method = 'rip' where method = 'bank_transfer';
    update subscription_payments set method = 'rip' where method = 'bank_transfer';
    alter table platform_payment_methods add constraint platform_payment_methods_method_check check (method in ('baridimob','ccp','rip'));
    alter table store_payment_methods add constraint store_payment_methods_method_check check (method in ('cod','ccp','baridimob','rip','other'));
    alter table subscription_payments add constraint subscription_payments_method_check check (method in ('baridimob','ccp','rip'));
  end if;
end $$;
