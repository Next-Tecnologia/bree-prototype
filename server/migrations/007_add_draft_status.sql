-- Atualiza a constraint valid_status para permitir o status 'draft'
ALTER TABLE projects DROP CONSTRAINT IF EXISTS valid_status;
ALTER TABLE projects ADD CONSTRAINT valid_status CHECK (status IN ('planned', 'in-progress', 'completed', 'paused', 'draft'));
