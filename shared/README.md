# Shared

Tipos compartilhados. O frontend (`src/types`) re-exporta de `shared/types`. O backend (`server/src/types`) mantém cópia local por restrições de build (rootDir). Novos tipos de domínio devem ser adicionados em `shared/types` e replicados em `server/src/types` até unificação do build.
