# Como contribuir / Contributing

Issues and pull requests in English or Portuguese are welcome.

## Fluxo

1. **Issue** primeiro: o que se quer e quando está pronto.
2. **Branch** a partir da `main`: `feat/12-nome-curto`, `fix/…`, `chore/…`, `docs/…` (o número é o da issue).
3. **Commits** pequenos no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/): `feat: …`, `fix: …`.
4. **Pull request** para a `main`, com `Closes #12` na descrição. O CI roda testes e checagem de tipos.
5. **Merge** por *squash* e apague a branch.

## Rodar

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d --build
```

```bash
cd app && npm ci && npm test && npm run typecheck
```

Não envie `.env`, dados de casos reais nem imagens de terceiros.
