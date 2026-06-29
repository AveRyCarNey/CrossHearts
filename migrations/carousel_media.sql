-- Migración: carousel_media con almacenamiento de imágenes en columna url (base64 data URL)
-- Ejecutar en el SQL Editor de Supabase si la tabla aún no existe o necesita columnas extra.

CREATE TABLE IF NOT EXISTS public.carousel_media (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  url text NOT NULL,
  caption text NULL,
  display_order integer NULL DEFAULT 0,
  is_private boolean NULL DEFAULT false,
  is_carousel boolean NULL DEFAULT true,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  CONSTRAINT carousel_media_pkey PRIMARY KEY (id)
);

-- Si ya tienes la tabla sin estas columnas, añádelas:
ALTER TABLE public.carousel_media ADD COLUMN IF NOT EXISTS display_order integer NULL DEFAULT 0;
ALTER TABLE public.carousel_media ADD COLUMN IF NOT EXISTS is_carousel boolean NULL DEFAULT true;

ALTER TABLE public.carousel_media ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read carousel_media" ON public.carousel_media;
CREATE POLICY "Public read carousel_media" ON public.carousel_media
  FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admin full control carousel_media" ON public.carousel_media;
CREATE POLICY "Admin full control carousel_media" ON public.carousel_media
  FOR ALL USING (true);

COMMENT ON COLUMN public.carousel_media.url IS 'Imagen en formato data URL (data:image/jpeg;base64,...) o URL externa';
