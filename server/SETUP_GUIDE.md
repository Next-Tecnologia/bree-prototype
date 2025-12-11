# 🚀 Guia de Instalação e Configuração - Backend

Este guia passo a passo irá te ajudar a configurar o backend do zero, mesmo sem experiência prévia.

---

## 📋 Checklist Rápido

Antes de começar, você precisa ter:

- [ ] Node.js instalado (versão 18 ou superior)
- [ ] Conta no Supabase (gratuita)
- [ ] Editor de código (VS Code recomendado)
- [ ] Terminal/Prompt de Comando

---

## 🔧 Passo 1: Instalar Node.js

### Windows

1. Acesse https://nodejs.org/
2. Baixe a versão **LTS** (recomendada)
3. Execute o instalador
4. Siga as instruções (deixe todas as opções padrão marcadas)
5. Reinicie o computador

### Verificar Instalação

Abra o terminal (CMD ou PowerShell) e digite:

```bash
node --version
npm --version
```

Você deve ver algo como:
```
v18.17.0
9.6.7
```

✅ Se aparecer as versões, está tudo certo!

---

## 📦 Passo 2: Instalar Dependências do Projeto

### 1. Abrir o terminal na pasta do projeto

**Opção A - Pelo VS Code:**
1. Abra o VS Code
2. Vá em `File` > `Open Folder`
3. Navegue até `Rastreamento-da-Linha-de-Produ-o/server`
4. Clique em `Select Folder`
5. No VS Code, vá em `Terminal` > `New Terminal`

**Opção B - Pelo Explorer:**
1. Navegue até a pasta `Rastreamento-da-Linha-de-Produ-o/server`
2. Clique com o botão direito em um espaço vazio
3. Selecione "Abrir no Terminal" ou "Open PowerShell window here"

### 2. Instalar as dependências

No terminal, digite:

```bash
npm install
```

⏳ Aguarde... isso pode levar alguns minutos na primeira vez.

Você verá várias linhas sendo exibidas. Ao final, deve aparecer algo como:

```
added 150 packages in 45s
```

✅ Pronto! Todas as dependências foram instaladas.

---

## 🌐 Passo 3: Criar Conta no Supabase

### 1. Acessar o Supabase

1. Abra o navegador e acesse: https://supabase.com
2. Clique em **"Start your project"**
3. Faça login com GitHub, Google ou Email

### 2. Criar um Novo Projeto

1. Clique em **"New Project"**
2. Preencha os campos:
   - **Name:** `capacitor-production` (ou o nome que preferir)
   - **Database Password:** Crie uma senha forte e **ANOTE EM ALGUM LUGAR SEGURO**
   - **Region:** Escolha a mais próxima (ex: South America - São Paulo)
   - **Pricing Plan:** Free (gratuito)
3. Clique em **"Create new project"**

⏳ Aguarde 2-3 minutos enquanto o projeto é criado.

### 3. Copiar as Credenciais

Quando o projeto estiver pronto:

1. No menu lateral, clique em **"Settings"** (ícone de engrenagem)
2. Clique em **"API"**
3. Você verá três informações importantes:

**Project URL:**
```
https://xxxxxxxxxxxxx.supabase.co
```

**anon public (API Key):**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**service_role (Secret Key):**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

⚠️ **IMPORTANTE:** Copie essas três informações para um arquivo de texto temporário. Vamos usar em breve!

---

## ⚙️ Passo 4: Configurar Variáveis de Ambiente

### 1. Criar o arquivo .env

Na pasta `server`, você verá um arquivo chamado `.env.example`.

**Opção A - Pelo VS Code:**
1. Clique com o botão direito em `.env.example`
2. Selecione "Copy"
3. Clique com o botão direito na pasta `server`
4. Selecione "Paste"
5. Renomeie o arquivo copiado para `.env` (sem o .example)

**Opção B - Pelo Terminal:**
```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# Windows (CMD)
copy .env.example .env

# Linux/Mac
cp .env.example .env
```

### 2. Editar o arquivo .env

Abra o arquivo `.env` no VS Code e preencha com as credenciais que você copiou:

```env
# ============================================
# CONFIGURAÇÃO DO SERVIDOR
# ============================================
NODE_ENV=development
PORT=3001

# ============================================
# CORS - Origem permitida para o frontend
# ============================================
CORS_ORIGIN=http://localhost:5173

# ============================================
# SUPABASE - DESENVOLVIMENTO (Cloud)
# ============================================
SUPABASE_URL=https://xxxxxxxxxxxxx.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

**Cole suas credenciais reais nos lugares indicados!**

⚠️ **ATENÇÃO:** 
- Não compartilhe o arquivo `.env` com ninguém
- Não faça commit dele no Git (já está no .gitignore)
- A `SERVICE_KEY` é secreta e nunca deve ser exposta

### 3. Salvar o arquivo

Pressione `Ctrl + S` (Windows/Linux) ou `Cmd + S` (Mac)

✅ Configuração concluída!

---

## 🗄️ Passo 5: Criar o Banco de Dados

### 1. Acessar o SQL Editor do Supabase

1. Volte ao painel do Supabase (https://supabase.com)
2. Selecione seu projeto
3. No menu lateral, clique em **"SQL Editor"**
4. Clique em **"New Query"**

### 2. Copiar o Script SQL

1. No VS Code, abra o arquivo `migrations/001_initial_schema.sql`
2. Selecione TODO o conteúdo (Ctrl + A)
3. Copie (Ctrl + C)

### 3. Executar o Script

1. Volte ao SQL Editor do Supabase
2. Cole o script no editor (Ctrl + V)
3. Clique no botão **"Run"** (ou pressione Ctrl + Enter)

⏳ Aguarde a execução...

Você verá mensagens no canto inferior direito:

```
✅ Success. No rows returned
```

E no console:

```
✅ Schema criado com sucesso!
📊 Tabelas criadas: 11
🔧 Funções criadas: 2
⚡ Triggers criados: 8
🏭 Estações inseridas: 14
```

✅ Banco de dados criado com sucesso!

### 4. Verificar as Tabelas

1. No menu lateral, clique em **"Table Editor"**
2. Você deve ver todas as tabelas criadas:
   - projects
   - stations
   - operators
   - machines
   - work_items
   - production_logs
   - downtime_events
   - quality_records
   - batch_operations
   - process_targets
   - alerts

✅ Se você vê essas tabelas, está tudo certo!

---

## 🏃 Passo 6: Executar o Servidor

### 1. Iniciar o servidor em modo desenvolvimento

No terminal (dentro da pasta `server`), digite:

```bash
npm run dev
```

Você verá algo assim:

```
🔌 Supabase configurado: development - https://xxxxx.supabase.co
🔌 Testando conexão com o banco de dados...
✅ Conexão com Supabase estabelecida com sucesso!

╔════════════════════════════════════════════════════════╗
║                                                        ║
║   🚀 SERVIDOR BACKEND INICIADO COM SUCESSO!           ║
║                                                        ║
╚════════════════════════════════════════════════════════╝

📍 Servidor rodando em: http://localhost:3001
🌍 Ambiente: development
🔗 CORS habilitado para: http://localhost:5173

📚 Rotas disponíveis:
   GET  /health                    - Health check
   GET  /api/projects              - Lista projetos
   GET  /api/stations              - Lista estações
   ...

✨ Pronto para receber requisições!
```

✅ **SUCESSO!** O servidor está rodando!

### 2. Testar o servidor

Abra o navegador e acesse:

```
http://localhost:3001/health
```

Você deve ver:

```json
{
  "status": "ok",
  "timestamp": "2025-01-12T20:00:00.000Z",
  "environment": "development"
}
```

✅ Tudo funcionando perfeitamente!

---

## 🎯 Passo 7: Testar as APIs

### Opção 1: Usar o Navegador (apenas GET)

Acesse no navegador:

```
http://localhost:3001/api/stations
```

Você deve ver as 14 estações criadas:

```json
{
  "success": true,
  "data": [
    {
      "id": "bobinagem",
      "name": "Bobinagem",
      "status": "idle",
      ...
    },
    ...
  ]
}
```

### Opção 2: Usar Extensão do VS Code (Recomendado)

1. Instale a extensão **"REST Client"** no VS Code
2. Crie um arquivo `test.http` na pasta `server`
3. Cole o seguinte conteúdo:

```http
### Health Check
GET http://localhost:3001/health

### Listar Estações
GET http://localhost:3001/api/stations

### Listar Projetos
GET http://localhost:3001/api/projects
```

4. Clique em **"Send Request"** acima de cada linha

✅ Você verá as respostas diretamente no VS Code!

---

## 🎉 Pronto! Backend Configurado com Sucesso!

Agora você tem:

✅ Node.js instalado
✅ Dependências do projeto instaladas
✅ Conta no Supabase criada
✅ Banco de dados configurado
✅ Servidor backend rodando
✅ APIs funcionando

---

## 🔄 Próximos Passos

### Para Desenvolvimento Diário

1. **Iniciar o servidor:**
   ```bash
   npm run dev
   ```

2. **Parar o servidor:**
   Pressione `Ctrl + C` no terminal

3. **Ver logs:**
   Os logs aparecem automaticamente no terminal

### Para Adicionar Dados de Teste

1. Acesse o Supabase Table Editor
2. Selecione a tabela desejada (ex: `operators`)
3. Clique em **"Insert row"**
4. Preencha os campos e clique em **"Save"**

### Para Integrar com o Frontend

No frontend React, configure a URL da API:

```typescript
const API_URL = 'http://localhost:3001/api';

// Exemplo de requisição
const response = await fetch(`${API_URL}/stations`);
const data = await response.json();
```

---

## 🐛 Problemas Comuns

### "npm: command not found"

**Solução:** Node.js não está instalado ou não está no PATH.
- Reinstale o Node.js
- Reinicie o computador
- Abra um novo terminal

### "Cannot find module '@supabase/supabase-js'"

**Solução:** Dependências não foram instaladas.
```bash
npm install
```

### "SUPABASE_URL is required"

**Solução:** Arquivo `.env` não existe ou está vazio.
- Verifique se o arquivo `.env` existe
- Verifique se as credenciais estão preenchidas
- Reinicie o servidor

### "Error: connect ECONNREFUSED"

**Solução:** Não consegue conectar ao Supabase.
- Verifique sua conexão com a internet
- Verifique se a URL do Supabase está correta
- Verifique se o projeto Supabase está ativo

### Porta 3001 já está em uso

**Solução:** Outra aplicação está usando a porta.
- Feche outras aplicações que possam estar usando a porta
- Ou altere a porta no `.env`:
  ```env
  PORT=3002
  ```

---

## 📞 Precisa de Ajuda?

1. Consulte o [README.md](./README.md) para documentação completa
2. Verifique os logs do servidor no terminal
3. Entre em contato com a equipe de desenvolvimento

---

**Boa sorte! 🚀**
