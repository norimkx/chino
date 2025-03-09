# Discord Bot 「チノ」

## 概要

チノちゃんがいろいろお手伝いしてくれます。

[招待用リンク](https://discord.com/oauth2/authorize?client_id=1195758542737649714&permissions=8&scope=bot+applications.commands)

## 環境構築

### .env

```ini
CHINO_TOKEN=
CHINO_APP_ID=

FUYU_TOKEN=
FUYU_APP_ID=

GUILD_ID=

DISCORD_TOKEN=
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/chino"
```

### DB

```sql
CREATE DATABASE chino;
```

### prisma

```bash
npx prisma migrate dev
npx prisma db seed
```

## スラッシュコマンドのデプロイ

テストサーバーにデプロイする場合

```bash
npm run deploy
```

グローバルにデプロイする場合

```bash
npm run deploy global
```
