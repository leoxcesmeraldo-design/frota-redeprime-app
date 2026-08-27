# Central da Frota — Redeprime

Reescrita do Central da Frota como uma aplicação de verdade (backend + banco de dados +
frontend), substituindo a versão anterior em Claude Artifact. Isso resolve as três
limitações que a versão em Artifact tinha:

- **Autenticação real**: o PIN de cada perfil é conferido pelo próprio servidor a cada
  ação (antes era só uma trava visual na tela — qualquer pessoa com o link editava tudo).
- **Persistência real**: os dados ficam em um banco PostgreSQL de verdade, não em uma
  página que se autopublica.
- **App instalável e realmente offline**: como agora existe um domínio próprio (não uma
  página carregada de dentro do Claude), dá para instalar como app e ter um service worker
  de verdade. As alterações feitas offline ficam guardadas no aparelho e são enviadas para
  o servidor automaticamente assim que a internet volta.

## Estrutura

```
backend/    API em Node.js + Express + PostgreSQL (deploy no Render)
frontend/   App em React + Vite, com PWA/offline (deploy no Vercel)
```

## Como rodar localmente

### 1. Banco de dados

Você precisa de um PostgreSQL rodando (local, Docker, ou já no Render). Depois:

```bash
cd backend
cp .env.example .env
# edite .env: coloque a DATABASE_URL do seu banco e um JWT_SECRET aleatório
npm install
npm run migrate   # cria as tabelas
npm run seed       # cria o administrador inicial (nome "Administrador", PIN 1234)
npm run dev         # sobe a API em http://localhost:4000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env
# confira se VITE_API_URL aponta para a API acima
npm install
npm run dev   # sobe o app em http://localhost:5173
```

Abra `http://localhost:5173`, escolha o perfil "Administrador" e entre com o PIN **1234**.
Troque esse PIN assim que possível na aba Usuários.

## Deploy em produção

### Backend no Render

1. Suba este repositório (ou só a pasta `backend/`) para o GitHub.
2. No Render, crie um novo **Blueprint** apontando para o repositório — ele vai ler o
   `backend/render.yaml` e criar a API e o banco PostgreSQL já conectados.
3. Depois do primeiro deploy, defina a variável `CORS_ORIGIN` no serviço com a URL do seu
   frontend no Vercel (ex: `https://central-da-frota.vercel.app`).
4. O primeiro deploy já roda a migração e cria o administrador inicial automaticamente
   (PIN `1234` a menos que você tenha definido `SEED_ADMIN_PIN`).

### Frontend no Vercel

1. Importe a pasta `frontend/` como um projeto no Vercel (framework: Vite).
2. Defina a variável de ambiente `VITE_API_URL` apontando para a URL da API no Render
   (ex: `https://central-da-frota-api.onrender.com/api`).
3. Deploy. O `vercel.json` incluído já cuida do roteamento do app (React Router).

Depois de publicado, o app pode ser instalado como aplicativo (ícone "Instalar" no
navegador, ou "Adicionar à tela de início" no celular) e vai funcionar offline de verdade.

## O que mudou em relação à versão em Artifact

- **Perfis e permissões**: continuam Administrador/Comum com PIN de 4 dígitos, mas agora
  todo perfil (não só admin) tem PIN, e o servidor confere a permissão em cada requisição
  — não dá mais para burlar editando a página.
- **Busca de condutor nas Multas**: mesma funcionalidade (escolher veículo + data/hora e
  descobrir quem estava dirigindo), agora resolvida no banco de dados via
  `GET /api/fines/lookup`.
- **Offline**: a fila de alterações pendentes fica salva no aparelho (`localStorage`) e é
  reenviada automaticamente ao reconectar — sem risco de perder ou sobrescrever dados sem
  avisar, porque agora o histórico de mutações é preservado de verdade, não só um snapshot
  do estado.

## Ainda não portado desta primeira versão

Para focar no que foi pedido agora (busca de multas, perfis com permissão real, offline de
verdade), esta primeira versão da nova arquitetura ainda não inclui alguns detalhes menores
que existiam na versão em Artifact: geração de PDF do relatório, notificação automática por
WhatsApp ao finalizar um uso, o checklist completo de avarias do veículo, e o alerta visual
de troca de óleo na aba Manutenção (o cálculo já existe no backend, falta só exibir no
frontend). Posso portar qualquer um desses na sequência — é só avisar qual prioridade.
