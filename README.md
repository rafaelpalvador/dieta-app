# PratoCerto — Diário de Dieta por Foto (PWA)

App pessoal de dieta **mobile-first (PWA)** feito para fotografar o prato, identificar alimentos automaticamente com a **Gemini API**, calcular **calorias, proteína, carboidratos e gorduras**, acompanhar o **histórico dos últimos 7 dias** e responder **“O que comi hoje?”**.

## Funcionalidades

- **Foto do prato → Alimentos e Macros (Gemini Vision):** abra a câmera direto do celular (ou escolha da galeria) para identificar cada alimento, porção estimada, calorias, proteína, carboidratos e gorduras. Antes de salvar, você pode escalar o prato (`-20%`, `+20%`, `1.5x`), editar qualquer item ou adicionar alimentos rápidos.
- **Resumo do Dia (`Hoje`):** anel de calorias consumidas vs. meta, barras de proteína, carboidrato e gordura, e linha do tempo das refeições com expansão dos alimentos.
- **Histórico Semanal (`Semana`):** gráfico interativo dos últimos 7 dias (alternando entre **Calorias** e **Proteína**), linha de meta, médias semanais e detalhamento por dia ao tocar em qualquer coluna.
- **Assistente “O que comi hoje?” (`Assistente`):** responde imediatamente o que você comeu hoje, ontem, quanto falta de proteína, resumo da semana e sugestões de refeições — funciona **offline** pelo motor local e fica ainda mais natural quando a chave da Gemini API está configurada.
- **100% Local e Instalável no Celular (PWA):** fotos compactadas e histórico ficam salvos localmente no `IndexedDB` do seu dispositivo, com exportação/importação de backup em JSON.

## Como configurar sua chave da Gemini API

1. Acesse [aistudio.google.com/apikey](https://aistudio.google.com/apikey) e crie uma chave gratuita.
2. Abra a aba **Ajustes** dentro do app.
3. Cole a chave, clique em **Testar** e depois em **Salvar chave**.

> A chave fica armazenada apenas no `localStorage` do seu navegador e é enviada diretamente para a API oficial do Google.

## Rodando localmente

```bash
npm install
npm run dev
```

## Build de produção

```bash
npm run build
npm run preview
```

## Publicar no GitHub Pages (para instalar no celular)

O repositório já inclui o workflow `.github/workflows/deploy-pages.yml`. Basta ativar **Settings → Pages → Source: GitHub Actions** no GitHub para publicar em HTTPS e adicionar à tela inicial do Android ou iPhone.
