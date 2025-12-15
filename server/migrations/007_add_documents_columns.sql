-- Adiciona coluna de documentos na tabela de estações
ALTER TABLE stations 
ADD COLUMN IF NOT EXISTS documents JSONB DEFAULT '[]'::jsonb;

-- Adiciona coluna de documentos na tabela de projetos
ALTER TABLE projects 
ADD COLUMN IF NOT EXISTS documents JSONB DEFAULT '[]'::jsonb;

COMMENT ON COLUMN stations.documents IS 'Lista de documentos de qualidade e instruções (JSONB)';
COMMENT ON COLUMN projects.documents IS 'Lista de documentos específicos do projeto (JSONB)';
