-- Adiciona coluna deleted_at para soft delete
ALTER TABLE projects ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;
