-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  username text NOT NULL,
  role text NOT NULL CHECK (role = ANY (ARRAY['admin'::text, 'girlfriend'::text])),
  updated_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT profiles_pkey PRIMARY KEY (id),
  CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id)
);
CREATE TABLE public.carousel_media (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  url text NOT NULL,
  caption text,
  display_order integer DEFAULT 0,
  is_private boolean DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  is_carousel boolean DEFAULT true,
  CONSTRAINT carousel_media_pkey PRIMARY KEY (id)
);
CREATE TABLE public.love_notes (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title character varying,
  content text NOT NULL,
  note_type text DEFAULT 'postit'::text CHECK (note_type = ANY (ARRAY['letter'::text, 'postit'::text])),
  is_private boolean DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT love_notes_pkey PRIMARY KEY (id)
);
CREATE TABLE public.guestbook (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  guest_name character varying NOT NULL,
  message character varying NOT NULL,
  is_approved boolean DEFAULT false,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  card_color character varying DEFAULT '#fff6fd'::character varying,
  font_style character varying DEFAULT 'font-sans'::character varying,
  sticker_id character varying DEFAULT 'none'::character varying,
  card_style character varying DEFAULT 'classic'::character varying,
  sticker_corner character varying DEFAULT 'top-right'::character varying,
  sticker_rotated boolean DEFAULT false,
  background_id character varying DEFAULT 'none'::character varying,
  name_color character varying DEFAULT '#ff17ca'::character varying,
  font_size integer DEFAULT 14,
  sticker_size integer DEFAULT 64,
  is_private boolean DEFAULT false,
  CONSTRAINT guestbook_pkey PRIMARY KEY (id)
);
CREATE TABLE public.playlist (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title character varying NOT NULL,
  artist character varying,
  track_url text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT playlist_pkey PRIMARY KEY (id)
);
CREATE TABLE public.playlist_recommendations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  title character varying NOT NULL,
  artist character varying NOT NULL,
  track_url text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT playlist_recommendations_pkey PRIMARY KEY (id)
);
CREATE TABLE public.custom_assets (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  asset_type character varying NOT NULL CHECK (asset_type::text = ANY (ARRAY['sticker'::character varying, 'background'::character varying]::text[])),
  name character varying NOT NULL,
  file_data text NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT custom_assets_pkey PRIMARY KEY (id)
);
CREATE TABLE public.contact (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sender_role character varying NOT NULL CHECK (sender_role::text = ANY (ARRAY['emilys'::character varying, 'wulliber'::character varying]::text[])),
  message_type character varying NOT NULL DEFAULT 'text'::character varying CHECK (message_type::text = ANY (ARRAY['text'::character varying, 'sticker'::character varying, 'photo'::character varying]::text[])),
  content text,
  sticker_id character varying,
  carousel_media_id uuid,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT contact_pkey PRIMARY KEY (id),
  CONSTRAINT contact_carousel_media_id_fkey FOREIGN KEY (carousel_media_id) REFERENCES public.carousel_media(id)
);