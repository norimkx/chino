# Discord Bot 「チノ」

## 概要

チノちゃんがいろいろお手伝いしてくれます。

[招待用リンク](https://discord.com/oauth2/authorize?client_id=1195758542737649714&permissions=8&scope=bot+applications.commands)

## 環境構築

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
