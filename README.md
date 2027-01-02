# Xeróque Romes

**English** · [Português](README.pt-BR.md)

A local, self-hosted investigation board with AI. It does not answer "true or false": it collects what is being said, shows the material behind each line of thought, and you draw the conclusion.

The name is a Brazilian meme spelling of "Sherlock Holmes". The interface and the generated content are in Brazilian Portuguese.

## How it works

1. **Understand:** breaks your question into who, where, when and the central elements.
2. **Search and read:** web, news, videos and social networks through SearXNG. Pages that block access are kept as leads.
3. **Build points:** anything related to the question becomes a clue, with no side and no true/false label.
4. **Investigation board** (post-its, polaroids and coloured strings): drag one post-it onto another to get a deduction that uses only the connected points.
5. **Case summary:** a side panel (C key) that changes as you switch points on and off.

The main person, organisation or theme sits at the centre and the topics branch out from it; you can put anyone else there from their card. Each other person has a single string, to the topic where they appear most; click them to light up every point they are in. Public figures get a photo from Wikimedia Commons automatically (marked for you to check); otherwise a news cover image can be suggested, with credit, for you to confirm. People are stored in a bank shared across cases. No face recognition. Names are sent to Wikimedia and to your AI provider; news photos remain their owners' property.

## News checking

Each clue shows how many independent sources support it, how each one knows (with the quoted passage), contradictions and a suggested content grade (1–6). The source grade (A–F) is always yours. The case file (F key) records profile, purpose and scope. On the board, a thread with a green ✓ seal is confirmed (A1, A2, B1 or B2); without it, it is not. Each clue has a type and a date of the fact; the L key opens the timeline. Clues can be linked with typed relations (relative, works for, contradicts…), drawn as labelled threads, dashed until you confirm them. In Settings each provider has a calls-per-minute limit (free tiers start at 30) and requests are spaced accordingly. The R key generates an HTML case report, with the SHA-256 of the file and of every collected page, plus a ZIP with the original files. Rationale in [ESTUDO-INVESTIGACAO.md](ESTUDO-INVESTIGACAO.md) (Portuguese). AI signals require a cloud model and only appear on searches run from this version on.

NVIDIA: create a key at build.nvidia.com, save it in the settings screen and pick a model.

## Run

Requires Docker with Compose.

```bash
docker compose up -d --build
```

Open http://127.0.0.1:3777. The first start downloads the images and two small Ollama models, several GB in total. If your user id is not 1000 (`id -u`), create a `.env` file with `UID=` and `GID=`.

Development mode with auto reload (changes in `app/src` apply on save):

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

## AI providers

- **Gemini (recommended):** add your API key in the settings screen. On the free tier, Google uses what you send.
- **Local (Ollama):** `qwen3.5:2b` works but is slow; the smaller models are weak. The current workflow has not been tested with a local model.

## Stack

Next.js, React, TypeScript, PostgreSQL, Redis (BullMQ), Playwright, SearXNG, Ollama.

## Development

```bash
cd app && npm ci && npm test && npm run typecheck
```

## Limits

- **One password, no separate users, no HTTPS.** The port is bound to `127.0.0.1` only. Do not expose it to a network.
- API keys are encrypted in the database (the master key lives in the `segredo` volume). **Cases, pages and people are not encrypted**: use an encrypted disk.
- Forgot the password? `docker compose exec postgres psql -U xeroque -d xeroque -c "delete from config where chave='senha'; delete from sessoes"`, then create a new one.
- Instagram, X, YouTube and similar are not opened; paste the text yourself.
- The AI can over-merge or over-reach: check the quoted passages.
- Built for a mouse; not tested on phones.

## License

[MIT](LICENSE)
