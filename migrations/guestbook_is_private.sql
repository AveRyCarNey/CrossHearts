-- Añadir columna is_private a guestbook
-- false (default) = muro público de invitados
-- true = Zona Privada de Emilys (creadas por el admin)

ALTER TABLE public.guestbook
  ADD COLUMN IF NOT EXISTS is_private boolean NULL DEFAULT false;

COMMENT ON COLUMN public.guestbook.is_private IS 'true = nota privada visible solo en Zona Privada de Emilys';
