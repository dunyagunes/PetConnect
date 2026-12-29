-- Kod istemciden gelmez. Önceden kullanılmış bağlantılar başka hayvana atanamaz.
drop trigger pet_revision on public.pets;
create or replace function private.pet_revision() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then
   new.revision:=old.revision+1;
   if new.photo_path is null then new.portrait:=null; end if;
   if new.qr_code is not null and new.qr_code is distinct from old.qr_code then
     new.qr_code:=gen_random_uuid();
   end if;
 elsif new.qr_code is not null then new.qr_code:=gen_random_uuid();
 end if;
 return new;
end;
$$;
create trigger pet_revision before insert or update on public.pets for each row execute function private.pet_revision();

-- Veritabanı UTC ile çalışsa da gün sınırı formlardaki gibi Türkiye saatidir.
alter table public.pets drop constraint pets_birth_date_check,
 add constraint pets_birth_date_check check(birth_date between date '1800-01-01' and (now() at time zone 'Europe/Istanbul')::date);
alter table public.vaccinations drop constraint vaccinations_administered_on_check,
 add constraint vaccinations_administered_on_check check(isfinite(administered_on) and administered_on<=(now() at time zone 'Europe/Istanbul')::date);
alter table public.health_records drop constraint health_records_recorded_on_check,
 alter column recorded_on set default (now() at time zone 'Europe/Istanbul')::date,
 add constraint health_records_recorded_on_check check(isfinite(recorded_on) and recorded_on<=(now() at time zone 'Europe/Istanbul')::date);

-- Eski izinlerin yedekten yüklenmesinde de süre, verildiği ana göre doğrulanır.
alter table public.pet_health_grants drop constraint pet_health_grants_expires_at_check,
 add column issued_at timestamptz;
update public.pet_health_grants set issued_at=least(now(),expires_at-interval '1 day');
alter table public.pet_health_grants alter column issued_at set default now(),alter column issued_at set not null,
 add constraint pet_health_grants_lifetime check(isfinite(issued_at) and isfinite(expires_at)
 and expires_at>issued_at and expires_at<=issued_at+interval '90 days');
notify pgrst,'reload schema';
