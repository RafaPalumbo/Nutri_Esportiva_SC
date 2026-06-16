<div align="center">

# 💧 DeltaH

### Avaliação da taxa de sudorese e suporte à decisão em hidratação esportiva

Aplicação multiplataforma para coleta padronizada de dados, cálculo da perda hídrica, monitoramento longitudinal e apoio à definição de estratégias individualizadas de hidratação para atletas.

![Expo](https://img.shields.io/badge/Expo-54-000020?logo=expo&logoColor=white)
![React Native](https://img.shields.io/badge/React%20Native-0.81-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL-3FCF8E?logo=supabase&logoColor=white)
![Platforms](https://img.shields.io/badge/Plataformas-Web%20%7C%20Android%20%7C%20iOS-D63031)

</div>

---

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Objetivos](#objetivos)
- [Funcionalidades](#funcionalidades)
- [Fluxo principal](#fluxo-principal)
- [Cálculos realizados](#cálculos-realizados)
- [Arquitetura](#arquitetura)
- [Tecnologias](#tecnologias)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Persistência e sincronização offline](#persistência-e-sincronização-offline)
- [Banco de dados](#banco-de-dados)
- [Autenticação e segurança](#autenticação-e-segurança)
- [API de clima](#api-de-clima)
- [Relatórios](#relatórios)
- [Instalação](#instalação)
- [Configuração do Supabase](#configuração-do-supabase)
- [Execução](#execução)
- [Validação técnica](#validação-técnica)
- [Cenários de teste](#cenários-de-teste)
- [Privacidade e LGPD](#privacidade-e-lgpd)
- [Limitações e escopo](#limitações-e-escopo)
- [Solução de problemas](#solução-de-problemas)
- [Aviso de uso](#aviso-de-uso)

---

## Sobre o projeto

O **DeltaH** é uma aplicação web e mobile voltada à avaliação da taxa de sudorese e ao acompanhamento do balanço hídrico em sessões de treino ou competição.

A solução organiza a coleta de dados antes e depois do exercício, reduz erros de cálculo, registra o contexto ambiental e apresenta indicadores úteis para atletas e profissionais. O projeto também oferece histórico por sessão, exportação de relatórios, gerenciamento de equipes, consentimento de acesso e funcionamento offline.

O aplicativo foi construído com uma única base de código em **React Native com Expo**, atendendo:

- Web;
- Android;
- iOS.

O backend utiliza **Supabase**, com autenticação, PostgreSQL, funções RPC e políticas de segurança por linha.

---

## Objetivos

### Objetivo principal

Otimizar a avaliação e o monitoramento do balanço hídrico, permitindo recomendações operacionais individualizadas com base nos dados do próprio atleta e no contexto da sessão.

### Objetivos específicos

- Padronizar a coleta de dados pré e pós-exercício;
- Automatizar os cálculos de perda hídrica;
- Reduzir erros de cálculo manual;
- Registrar condições ambientais da sessão;
- Permitir o uso sem conexão com a internet;
- Sincronizar dados locais com o backend;
- Gerar histórico individual e relatórios;
- Permitir acompanhamento por profissionais autorizados;
- Aplicar regras de segurança e consentimento;
- Apoiar a identificação de resultados que exigem cautela ou avaliação profissional.

---

## Funcionalidades

### Autenticação

- Cadastro com nome, e-mail, senha e tipo de perfil;
- Confirmação de e-mail;
- Login com e-mail e senha;
- Persistência de sessão;
- Recuperação de senha por e-mail;
- Redefinição de senha por deep link;
- Logout local e remoto.

### Avaliação pré-exercício

- Massa corporal pré-exercício;
- Cor da urina;
- Nível de sede;
- Histórico recente de hidratação;
- Sintomas iniciais;
- Modalidade esportiva;
- Duração prevista;
- Intensidade percebida;
- Vestimenta e equipamentos;
- Observações;
- Checklist de padronização da pesagem:
  - bexiga esvaziada;
  - mesma balança;
  - superfície nivelada;
  - vestimenta consistente.

### Contexto ambiental

- Geolocalização automática;
- Busca manual por cidade;
- Temperatura;
- Umidade;
- Sensação térmica;
- Vento;
- Precipitação;
- Exposição solar informada pelo usuário;
- Integração com Open-Meteo.

### Avaliação pós-exercício

- Massa corporal pós-exercício;
- Volume de líquidos ingeridos;
- Volume urinário;
- Duração real da sessão;
- Roupa muito encharcada;
- Troca de vestimenta;
- Sintomas;
- Tolerância ao plano de hidratação;
- Observações finais.

### Resultado

- Perda de massa corporal;
- Perda hídrica ajustada;
- Taxa de sudorese;
- Percentual de variação de massa corporal;
- Balanço hídrico;
- Reposição sugerida;
- Classificação da perda;
- Classificação da cor da urina;
- Alertas de qualidade da medição;
- Alertas relacionados a sintomas e valores críticos;
- Registro completo da sessão.

### Histórico

- Histórico do próprio atleta;
- Resumo rápido das sessões;
- Média da taxa de sudorese;
- Média de perda percentual;
- Quantidade de sessões altas ou críticas;
- Indicação do estado de sincronização;
- Visualização por profissional vinculado;
- Exclusão lógica de registros remotos.

### Equipes e acompanhamento profissional

- Perfis de atleta e profissional;
- Código individual de atleta;
- Criação e exclusão de equipes;
- Associação de profissionais;
- Convite de atleta por código;
- Aceite ou recusa de convite;
- Registro do consentimento;
- Saída ou remoção do vínculo;
- Visualização do histórico somente quando autorizada.

### Relatórios

- Exportação de uma sessão em CSV;
- Exportação do histórico em CSV;
- Exportação de uma sessão em PDF;
- Exportação do histórico em PDF;
- Compartilhamento de arquivos no mobile;
- Download no navegador.

### Operação offline

- Salvamento local antes da tentativa de envio;
- SQLite no mobile;
- `localStorage` na web;
- Estados de sincronização;
- Sincronização automática quando a conexão retorna;
- Botão de sincronização manual;
- Deduplicação por identificador local;
- Exibição imediata de avaliações pendentes no histórico.

---

## Fluxo principal

```mermaid
flowchart TD
    A[Cadastro ou login] --> B[Início da avaliação]
    B --> C[Dados pré-exercício]
    C --> D[Clima e ambiente]
    D --> E[Dados pós-exercício]
    E --> F[Cálculos e classificação]
    F --> G[Salvamento local]
    G --> H{Há conexão?}
    H -- Não --> I[Status pendente]
    H -- Sim --> J[Sincronização com Supabase]
    I --> K[Sincronização automática ao reconectar]
    K --> J
    J --> L[Status sincronizado]
    L --> M[Histórico e relatórios]
```

---

## Cálculos realizados

Os cálculos são centralizados em um módulo próprio, separado da interface.

### Perda de massa corporal

```text
Perda bruta (kg) = massa pré − massa pós
```

### Perda hídrica ajustada

Considerando operacionalmente que 1 kg de variação de massa equivale aproximadamente a 1 litro de água:

```text
Perda ajustada (L) =
  perda bruta (kg)
  + ingestão de líquidos (L)
  − volume urinário (L)
```

O resultado ajustado não é apresentado como negativo.

### Taxa de sudorese

```text
Taxa de sudorese (mL/h) =
  perda hídrica ajustada (mL)
  ÷ duração da sessão (h)
```

### Variação percentual de massa corporal

```text
Variação (%) =
  perda de massa corporal (kg)
  ÷ massa pré-exercício (kg)
  × 100
```

### Balanço hídrico

```text
Balanço (mL) =
  volume ingerido
  − perda hídrica ajustada
```

### Reposição sugerida

```text
Reposição sugerida (mL) =
  perda bruta (L)
  × 1,5
  × 1000
```

### Classificação operacional da perda

| Perda percentual | Classificação |
|---|---|
| Menor que 1% | Leve |
| De 1% a menos de 2% | Moderada |
| De 2% a menos de 3% | Alta |
| 3% ou mais | Crítica |

Os resultados devem ser interpretados junto com o contexto da sessão, sintomas, qualidade da pesagem e orientação profissional.

---

## Arquitetura

O projeto adota uma organização em camadas.

```mermaid
flowchart LR
    UI[Telas e componentes] --> NAV[Navegação]
    UI --> CTX[Contexto de autenticação]
    UI --> SERVICES[Serviços]
    UI --> DB[Camada de persistência]
    SERVICES --> SUPABASE[Supabase]
    DB --> LOCAL[SQLite / localStorage]
    DB --> SUPABASE
    SUPABASE --> PG[(PostgreSQL)]
    SERVICES --> WEATHER[Open-Meteo]
```

### Camadas principais

| Camada | Responsabilidade |
|---|---|
| `screens` | Telas e interação do usuário |
| `components` | Elementos reutilizáveis da interface |
| `context` | Estado global de autenticação |
| `services` | Regras de acesso a serviços remotos |
| `database` | Persistência local, leitura e sincronização |
| `utils` | Cálculos, CSV e PDF |
| `types` | Contratos de dados TypeScript |
| `navigation` | Rotas públicas e autenticadas |
| `theme` | Cores, espaçamentos e identidade visual |
| `supabase/migrations` | Estrutura e regras do banco |

---

## Tecnologias

### Frontend

- React 19;
- React Native 0.81;
- Expo 54;
- TypeScript 5.9;
- React Navigation;
- React Native Web;
- Expo Linear Gradient;
- Expo Safe Area Context.

### Backend e dados

- Supabase;
- PostgreSQL;
- Supabase Auth;
- Row Level Security;
- Funções RPC;
- JSONB;
- Expo SQLite;
- Web `localStorage`;
- Expo Secure Store.

### Integrações

- Open-Meteo Forecast API;
- Open-Meteo Geocoding API;
- Expo Location;
- Expo Print;
- Expo File System;
- Expo Sharing.

---

## Estrutura de pastas

```text
Nutri_Esportiva_SC/
├── assets/                     # Ícones e recursos visuais
├── src/
│   ├── auth/                   # Utilitários de token local
│   ├── components/             # Componentes reutilizáveis
│   │   ├── ClimaWidget.tsx
│   │   ├── Header.tsx
│   │   ├── CheckItem.tsx
│   │   └── SyncManager.tsx
│   ├── context/
│   │   └── AuthContext.tsx     # Autenticação global
│   ├── database/
│   │   ├── index.ts            # Persistência e sincronização
│   │   ├── sqlite.ts           # Implementação web
│   │   └── sqlite.native.ts    # Implementação mobile
│   ├── hooks/
│   │   └── useNetworkStatus.ts
│   ├── lib/
│   │   └── supabase.ts         # Cliente Supabase
│   ├── navigation/
│   │   └── index.tsx           # Rotas e deep links
│   ├── screens/                # Telas do aplicativo
│   ├── services/
│   │   ├── auditLogs.ts
│   │   ├── equipeAtletas.ts
│   │   ├── equipes.ts
│   │   ├── network.ts
│   │   └── perfis.ts
│   ├── theme/
│   │   └── index.ts
│   ├── types/
│   │   └── index.ts
│   └── utils/
│       ├── calculos.ts
│       ├── exportarCsv.ts
│       └── exportarPdf.ts
├── supabase/
│   └── migrations/             # Migrações do banco
├── .env.example
├── app.json
├── App.tsx
├── package.json
└── tsconfig.json
```

---

## Persistência e sincronização offline

O DeltaH utiliza uma estratégia **offline-first**.

### Web

As avaliações locais são armazenadas em `localStorage`, usando chaves associadas ao atleta.

### Mobile

As avaliações são armazenadas em um banco SQLite local chamado:

```text
deltah.db
```

### Estados de sincronização

| Estado | Significado |
|---|---|
| `pending` | Salvo localmente e aguardando envio |
| `synced` | Confirmado no Supabase |
| `error` | Houve falha; uma nova tentativa será realizada |

### Estratégia de sincronização

1. A avaliação recebe um ID local;
2. O registro é salvo no dispositivo;
3. A interface é atualizada imediatamente;
4. Se houver conexão, o app tenta enviar ao Supabase;
5. O ID local é enviado como `client_id`;
6. O banco verifica se o registro já existe;
7. Em caso de sucesso, o ID remoto é armazenado localmente;
8. O status passa para `synced`.

### Prevenção de duplicidade

A deduplicação utiliza a combinação:

```text
user_id + client_id
```

O banco deve possuir índice único parcial para avaliações ativas:

```sql
create unique index if not exists avaliacoes_user_client_id_active_unique
on public.avaliacoes(user_id, client_id)
where client_id is not null
  and deleted_at is null;
```

### Sincronização automática

O `SyncManager` tenta sincronizar:

- ao iniciar o aplicativo;
- ao detectar conexão;
- quando o app retorna ao primeiro plano.

Uma trava interna impede sincronizações simultâneas.

---

## Banco de dados

O banco utiliza PostgreSQL no Supabase.

### Modelo simplificado

```mermaid
erDiagram
    AUTH_USERS ||--|| PERFIS : possui
    AUTH_USERS ||--o| ATLETAS : representa
    AUTH_USERS ||--o{ AVALIACOES : cria
    ATLETAS ||--o{ AVALIACOES : recebe
    PERFIS ||--o{ EQUIPES : possui
    EQUIPES ||--o{ EQUIPE_PROFISSIONAIS : inclui
    PERFIS ||--o{ EQUIPE_PROFISSIONAIS : participa
    EQUIPES ||--o{ EQUIPE_ATLETAS : inclui
    PERFIS ||--o{ EQUIPE_ATLETAS : participa
    AUTH_USERS ||--o{ CONSENTIMENTOS_LGPD : registra
    AUTH_USERS ||--o{ AUDIT_LOGS : executa
```

### Tabelas principais

#### `perfis`

Informações do usuário utilizadas pela aplicação:

- `id`;
- `nome`;
- `email`;
- `tipo_perfil`;
- `codigo_atleta`;
- `created_at`;
- `updated_at`.

#### `atletas`

Dados esportivos associados ao usuário:

- `id`;
- `nome`;
- `data_nascimento`;
- `esporte`;
- `equipe_id`;
- `user_id`;
- `criado_em`;
- `updated_at`.

#### `avaliacoes`

Registros de hidratação:

- `id`;
- `atleta_id`;
- `user_id`;
- `data`;
- `dados`;
- `updated_at`;
- `client_id`;
- `deleted_at`.

O campo `dados` utiliza JSONB e armazena o conteúdo completo da avaliação.

#### `equipes`

- `id`;
- `nome`;
- `descricao`;
- `owner_id`;
- `created_at`;
- `updated_at`.

#### `equipe_profissionais`

Relacionamento entre equipes e profissionais:

- `equipe_id`;
- `profissional_id`;
- `papel`;
- `status`.

#### `equipe_atletas`

Relacionamento entre equipes e atletas:

- `equipe_id`;
- `atleta_user_id`;
- `adicionado_por`;
- `status`;
- datas do convite e aceite;
- versão e texto do consentimento.

#### `consentimentos_lgpd`

- `user_id`;
- `versao_politica`;
- `origem`;
- `consentido_em`;
- `criado_em`.

#### `audit_logs`

- `actor_user_id`;
- `action`;
- `target_type`;
- `target_id`;
- `metadata`;
- `created_at`.

### Exclusão lógica

Avaliações remotas utilizam `deleted_at`.

Registros ativos devem ser consultados com:

```sql
deleted_at is null
```

Isso preserva rastreabilidade sem exibir sessões removidas.

---

## Autenticação e segurança

### Supabase Auth

A autenticação utiliza:

- E-mail e senha;
- Confirmação por e-mail;
- Persistência de sessão;
- Renovação automática de token;
- Recuperação de senha;
- Deep link `deltah://redefinir-senha`.

### Persistência da sessão

- Web: `localStorage`;
- Mobile: Expo Secure Store.

A senha não é armazenada pelo aplicativo.

### Row Level Security

O RLS deve permanecer ativo nas tabelas expostas ao cliente.

Regras esperadas:

| Recurso | Regra |
|---|---|
| Perfil | Usuário acessa o próprio perfil |
| Atleta | Atleta acessa o próprio registro |
| Avaliação | Atleta acessa as próprias avaliações |
| Histórico profissional | Apenas profissional vinculado e autorizado |
| Equipe | Dono e membros autorizados |
| Convites | Atleta e profissionais da equipe |
| Consentimento LGPD | Somente o próprio usuário |
| Auditoria | Acesso restrito ao usuário e funções autorizadas |

A segurança deve ser aplicada no banco, e não apenas por controles da interface.

### Chaves públicas

O frontend utiliza exclusivamente a chave pública do Supabase:

```text
EXPO_PUBLIC_SUPABASE_ANON_KEY
```

A chave `service_role` nunca deve ser incluída no aplicativo, no `.env` público ou no repositório.

---

## API de clima

O componente de clima utiliza serviços sem necessidade de chave privada.

### Fontes

- Open-Meteo Forecast API;
- Open-Meteo Geocoding API.

### Fluxo

1. Solicita permissão de localização;
2. Obtém latitude e longitude;
3. Consulta as condições atuais;
4. Preenche temperatura, umidade, sensação térmica, vento e precipitação;
5. Permite busca manual por cidade quando a localização não está disponível.

### Plataformas

- Web: `navigator.geolocation`;
- Mobile: `expo-location`.

---

## Relatórios

### CSV

Os relatórios CSV podem ser gerados por sessão ou para todo o histórico.

### PDF

O PDF é criado a partir de um documento HTML e inclui:

- identificação da sessão;
- dados pré-exercício;
- condições ambientais;
- dados pós-exercício;
- cálculos;
- classificação;
- alertas;
- observações.

### Saída

- Web: download pelo navegador;
- Mobile: arquivo local e compartilhamento pelo sistema operacional.

---

## Instalação

### Pré-requisitos

- Node.js em versão LTS recente;
- npm;
- Git;
- Projeto Supabase configurado;
- Expo Go, emulador ou dispositivo físico para testes mobile.

### Clonar o repositório

```bash
git clone https://github.com/RafaPalumbo/Nutri_Esportiva_SC.git
cd Nutri_Esportiva_SC
```

### Instalar dependências

```bash
npm install
```

### Criar o arquivo de ambiente

Linux ou macOS:

```bash
cp .env.example .env
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Preencha:

```env
EXPO_PUBLIC_AUTH_MODE=supabase
EXPO_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=SUA_CHAVE_PUBLICA
```

Não utilize a chave `service_role`.

---

## Configuração do Supabase

### 1. Criar o projeto

Crie um projeto no Supabase e obtenha:

- Project URL;
- Publishable key ou chave pública `anon`.

### 2. Configurar autenticação

No painel do Supabase:

```text
Authentication
└── Providers
    └── Email
```

Habilite o fluxo de e-mail e senha.

### 3. Configurar URLs

Em:

```text
Authentication
└── URL Configuration
```

Cadastre os redirecionamentos usados no ambiente:

```text
http://localhost:8081/**
deltah://redefinir-senha
```

Em produção, adicione também a URL real do frontend web.

### 4. Aplicar as migrações

Os arquivos estão em:

```text
supabase/migrations/
```

As migrações devem ser aplicadas em ordem cronológica pelo Supabase CLI ou pelo SQL Editor.

Exemplo pelo SQL Editor:

1. Abra o primeiro arquivo;
2. Copie todo o conteúdo;
3. Execute;
4. Repita com os arquivos seguintes.

### 5. Verificar colunas de sincronização

A tabela `public.avaliacoes` deve possuir:

```sql
client_id text,
deleted_at timestamptz
```

### 6. Verificar os índices

```sql
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename = 'avaliacoes';
```

Índices esperados:

```text
avaliacoes_pkey
avaliacoes_user_client_id_active_unique
avaliacoes_user_deleted_data_idx
avaliacoes_atleta_deleted_data_idx
```

### 7. Verificar o RLS

```sql
select
  n.nspname as schema,
  c.relname as table_name,
  c.relrowsecurity as rls_enabled
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public'
  and c.relkind = 'r'
order by c.relname;
```

### 8. Verificar políticas

```sql
select
  tablename,
  policyname,
  cmd,
  qual,
  with_check
from pg_policies
where schemaname = 'public'
order by tablename, cmd, policyname;
```

---

## Execução

### Servidor de desenvolvimento

```bash
npm start
```

ou:

```bash
npx expo start -c
```

### Web

```bash
npm run web
```

### Android

```bash
npm run android
```

### iOS

```bash
npm run ios
```

Ao testar em dispositivo físico, o computador e o celular devem conseguir acessar o mesmo servidor de desenvolvimento.

---

## Validação técnica

### Verificação do TypeScript

```bash
npx tsc --noEmit
```

### Exportação web

```bash
npx expo export --platform web
```

### Verificação de diferenças Git

```bash
git diff --check
```

### Inicialização limpa do Metro

```bash
npx expo start -c
```

---

## Cenários de teste

### Autenticação

- Criar uma conta;
- Confirmar o e-mail;
- Entrar com e-mail e senha;
- Fechar e reabrir o app;
- Confirmar persistência da sessão;
- Recuperar e redefinir a senha;
- Efetuar logout.

### Avaliação online

- Preencher dados pré-exercício;
- Autorizar localização;
- Conferir clima;
- Preencher dados pós-exercício;
- Conferir cálculos;
- Abrir o histórico;
- Confirmar status sincronizado;
- Conferir registro no Supabase.

### Avaliação offline

- Entrar no app com uma sessão previamente válida;
- Desligar a conexão;
- Criar uma avaliação;
- Abrir o histórico ainda offline;
- Confirmar status pendente;
- Reativar a conexão;
- Aguardar sincronização automática;
- Confirmar status sincronizado;
- Confirmar que não houve duplicação.

### Equipes

- Entrar como profissional;
- Criar uma equipe;
- Adicionar atleta por código;
- Entrar como atleta;
- Aceitar o convite e o consentimento;
- Entrar novamente como profissional;
- Visualizar o histórico autorizado;
- Remover o vínculo ou sair da equipe;
- Confirmar revogação do acesso.

### Relatórios

- Exportar uma sessão em CSV;
- Exportar todo o histórico em CSV;
- Exportar uma sessão em PDF;
- Exportar todo o histórico em PDF;
- Validar os arquivos em web e mobile.

---

## Privacidade e LGPD

O projeto aplica princípios de minimização e controle de acesso.

### Medidas implementadas

- Identificação por UUID;
- Autenticação pelo Supabase;
- Sessão persistida em armazenamento apropriado;
- Consentimento geral registrado;
- Consentimento específico para vínculo de equipe;
- Controle de acesso por perfil;
- RLS no PostgreSQL;
- Logs de auditoria;
- Exclusão lógica de avaliações;
- Comunicação HTTPS com o backend;
- Ausência de chaves administrativas no cliente.

### Responsabilidades de implantação

Antes de uso real, devem ser definidos:

- Política de privacidade;
- Termos de uso;
- Canal para solicitações do titular;
- Prazo de retenção;
- Procedimento de exclusão;
- Responsável pelo tratamento dos dados;
- Processo de resposta a incidentes.

---

## Limitações e escopo

A versão atual não inclui:

- Integração com wearables;
- Medição laboratorial de sódio no suor;
- Prescrição clínica automatizada de eletrólitos;
- Integração com dispositivos de balança;
- Monitoramento médico;
- Diagnóstico clínico;
- Notificações push;
- Dashboard analítico avançado de longo prazo.

A API de clima e a avaliação de risco operacional complementam a sessão, mas não substituem medições profissionais.

---

## Solução de problemas

### O Supabase não é inicializado

Confira:

```env
EXPO_PUBLIC_AUTH_MODE=supabase
EXPO_PUBLIC_SUPABASE_URL=...
EXPO_PUBLIC_SUPABASE_ANON_KEY=...
```

Depois reinicie:

```bash
npx expo start -c
```

### O e-mail de confirmação ou recuperação não chega

Verifique:

- Provider de e-mail habilitado;
- Limites de envio;
- Pasta de spam;
- URL de redirecionamento;
- Configuração de SMTP;
- Logs de autenticação no Supabase.

### A redefinição de senha não abre a tela correta

Confirme o scheme no `app.json`:

```json
{
  "scheme": "deltah"
}
```

E o redirecionamento:

```text
deltah://redefinir-senha
```

### `Invalid Refresh Token: Refresh Token Not Found`

Esse erro indica uma sessão local antiga ou revogada.

Soluções de desenvolvimento:

- Executar logout;
- Limpar os dados locais do aplicativo;
- Reinstalar a versão de teste;
- Limpar a chave de sessão no Secure Store;
- Garantir que o código trate o token inválido como usuário deslogado.

A ausência de sessão no primeiro acesso é normal e deve apenas abrir a tela de login.

### O mobile aparece offline com conexão ativa

Confira:

- URL e chave do Supabase;
- acesso ao domínio do projeto;
- conexão de dados ou Wi-Fi;
- checagem de conectividade em `src/services/network.ts`;
- logs do endpoint `/auth/v1/settings`.

### Avaliação offline não aparece

Verifique:

- inicialização do SQLite;
- chave local associada ao usuário;
- status `pending`;
- leitura local antes da consulta remota;
- evento de atualização do histórico.

### Erro de RLS

Confirme:

- usuário autenticado;
- `user_id` igual a `auth.uid()`;
- políticas de `SELECT`, `INSERT`, `UPDATE` e `DELETE`;
- vínculo ativo entre profissional, equipe e atleta;
- consentimento aceito.

### Clima não carrega

Verifique:

- permissão de localização;
- HTTPS na web;
- acesso à API Open-Meteo;
- busca manual por cidade;
- localização habilitada no dispositivo.

---

## Aviso de uso

> O DeltaH é uma ferramenta de apoio à avaliação e ao acompanhamento da hidratação esportiva. Os cálculos, alertas e classificações não substituem avaliação médica, nutricional, laboratorial ou atendimento de emergência.

Resultados extremos, sintomas importantes ou suspeita de desidratação, hiperidratação, hiponatremia ou doença relacionada ao calor exigem avaliação por profissional qualificado.

---

<div align="center">

**DeltaH · Avaliação de sudorese e hidratação esportiva**

Versão 1.0.0

</div>
