-- WordFlow database schema. Run this in Supabase SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.documents (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Untitled document',
  content text not null default '<p></p>',
  folder text not null default 'My Documents',
  template text not null default 'blank',
  favourite boolean not null default false,
  deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists documents_user_updated_idx on public.documents(user_id, updated_at desc);

create table if not exists public.document_versions (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  content text not null,
  change_source text not null default 'user',
  created_at timestamptz not null default now()
);
create index if not exists document_versions_doc_created_idx on public.document_versions(document_id, created_at desc);

create table if not exists public.document_shares (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.documents(id) on delete cascade,
  owner_id uuid not null references auth.users(id) on delete cascade,
  invited_email text not null,
  permission text not null default 'viewer' check (permission in ('viewer','editor')),
  created_at timestamptz not null default now(),
  unique(document_id, invited_email)
);

alter table public.documents enable row level security;
alter table public.document_versions enable row level security;
alter table public.document_shares enable row level security;

drop policy if exists "Users manage their own documents" on public.documents;
create policy "Users manage their own documents" on public.documents for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Users manage their own versions" on public.document_versions;
create policy "Users manage their own versions" on public.document_versions for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "Owners manage document shares" on public.document_shares;
create policy "Owners manage document shares" on public.document_shares for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Optional private storage bucket for future file attachments/imports.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wordflow-files','wordflow-files',false,26214400,array['application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document','text/plain','text/html'])
on conflict (id) do nothing;

drop policy if exists "Users access own WordFlow files" on storage.objects;
create policy "Users access own WordFlow files" on storage.objects for all
using (bucket_id = 'wordflow-files' and (storage.foldername(name))[1] = auth.uid()::text)
with check (bucket_id = 'wordflow-files' and (storage.foldername(name))[1] = auth.uid()::text);
