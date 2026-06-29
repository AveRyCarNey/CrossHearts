-- Chat privado entre Emilys y WuLliBer

CREATE TABLE IF NOT EXISTS public.contact (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  sender_role character varying(20) NOT NULL CHECK (sender_role IN ('emilys', 'wulliber')),
  message_type character varying(20) NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'sticker', 'photo')),
  content text NULL,
  sticker_id character varying(100) NULL,
  carousel_media_id uuid NULL REFERENCES public.carousel_media(id) ON DELETE SET NULL,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT contact_pkey PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS contact_created_at_idx ON public.contact (created_at ASC);

ALTER TABLE public.contact ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Contact read for authenticated roles" ON public.contact;
CREATE POLICY "Contact read for authenticated roles" ON public.contact
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Contact insert for authenticated roles" ON public.contact;
CREATE POLICY "Contact insert for authenticated roles" ON public.contact
  FOR INSERT WITH CHECK (true);

COMMENT ON TABLE public.contact IS 'Mensajes privados del chat entre Emilys y WuLliBer';
