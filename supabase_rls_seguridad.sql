-- ============================================================================
-- Protección RLS (Row Level Security) para todas las tablas de Premios IEC
-- - Público (anon): SOLO lectura en categorías, nominados y asignaciones.
-- - Admin autenticado (authenticated): puede crear/editar/eliminar desde /#/admin.
-- Ejecutar en Supabase -> SQL Editor
-- ============================================================================

-- 1. Activar RLS en TODAS las tablas públicas
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nominees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nominee_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.presentation_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.votes ENABLE ROW LEVEL SECURITY;

-- 2. Asegurar uso del esquema y quitar escritura al rol público (anon) en tablas de catálogo
GRANT USAGE ON SCHEMA public TO anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.categories FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.nominees FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.nominee_categories FROM anon;
REVOKE INSERT, DELETE, TRUNCATE ON public.presentation_state FROM anon, authenticated;
REVOKE UPDATE, TRUNCATE ON public.votes FROM anon, authenticated;

-- 3. Dar permisos de gestión SOLO al rol authenticated (Admin con sesión iniciada)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.categories TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nominees TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.nominee_categories TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- 4. Políticas para categories
DROP POLICY IF EXISTS "Public read categories" ON public.categories;
CREATE POLICY "Public read categories"
  ON public.categories
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin manage categories" ON public.categories;
CREATE POLICY "Admin manage categories"
  ON public.categories
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 5. Políticas para nominees
DROP POLICY IF EXISTS "Public read nominees" ON public.nominees;
CREATE POLICY "Public read nominees"
  ON public.nominees
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin manage nominees" ON public.nominees;
CREATE POLICY "Admin manage nominees"
  ON public.nominees
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 6. Políticas para nominee_categories
DROP POLICY IF EXISTS "Public read nominee_categories" ON public.nominee_categories;
CREATE POLICY "Public read nominee_categories"
  ON public.nominee_categories
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin manage nominee_categories" ON public.nominee_categories;
CREATE POLICY "Admin manage nominee_categories"
  ON public.nominee_categories
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 7. Políticas para presentation_state (lectura pública + actualización solo de la fila id = 1)
DROP POLICY IF EXISTS "Public read presentation_state" ON public.presentation_state;
CREATE POLICY "Public read presentation_state"
  ON public.presentation_state
  FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Control panel update presentation_state" ON public.presentation_state;
CREATE POLICY "Control panel update presentation_state"
  ON public.presentation_state
  FOR UPDATE
  TO anon, authenticated
  USING (id = 1)
  WITH CHECK (
    id = 1
    AND current_view IN ('title', 'category', 'nominees', 'voting', 'results', 'winner')
  );

-- 8. Políticas y restricciones anti-duplicados para votes
ALTER TABLE public.votes
  ADD COLUMN IF NOT EXISTS device_fp text;

CREATE UNIQUE INDEX IF NOT EXISTS votes_unique_category_user_idx
  ON public.votes (category_id, user_id);

CREATE UNIQUE INDEX IF NOT EXISTS votes_unique_category_device_fp_idx
  ON public.votes (category_id, device_fp)
  WHERE device_fp IS NOT NULL;

DROP POLICY IF EXISTS "Allow anonymous read votes" ON public.votes;
DROP POLICY IF EXISTS "Allow anonymous vote insert" ON public.votes;
DROP POLICY IF EXISTS "Clientes pueden leer votos" ON public.votes;
DROP POLICY IF EXISTS "Users can check own votes" ON public.votes;
DROP POLICY IF EXISTS "admin panel puede borrar votos" ON public.votes;
DROP POLICY IF EXISTS "Public read votes" ON public.votes;
DROP POLICY IF EXISTS "Public insert valid votes" ON public.votes;
DROP POLICY IF EXISTS "Control panel delete votes" ON public.votes;

CREATE POLICY "Public read votes"
  ON public.votes
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Public insert valid votes"
  ON public.votes
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    category_id IS NOT NULL
    AND nominee_id IS NOT NULL
    AND user_id IS NOT NULL
    AND device_fp IS NOT NULL
    AND char_length(device_fp) >= 16
  );

CREATE POLICY "Control panel delete votes"
  ON public.votes
  FOR DELETE
  TO anon, authenticated
  USING (true);

-- 9. Bucket público "nominados" para subir fotos nuevas desde /#/admin
INSERT INTO storage.buckets (id, name, public)
VALUES ('nominados', 'nominados', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read nominados bucket" ON storage.objects;
CREATE POLICY "Public read nominados bucket"
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'nominados');

DROP POLICY IF EXISTS "Admin upload nominados bucket" ON storage.objects;
CREATE POLICY "Admin upload nominados bucket"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'nominados');

DROP POLICY IF EXISTS "Admin update nominados bucket" ON storage.objects;
CREATE POLICY "Admin update nominados bucket"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'nominados');

DROP POLICY IF EXISTS "Admin delete nominados bucket" ON storage.objects;
CREATE POLICY "Admin delete nominados bucket"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'nominados');
