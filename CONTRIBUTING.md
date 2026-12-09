# Contribuindo

## Branches

| Branch      | Uso                                                    |
| ----------- | ------------------------------------------------------ |
| `main`      | Só versões estáveis. Cada merge pode gerar um release. |
| `develop`   | Integração do trabalho em andamento.                   |
| `feature/*` | Nova funcionalidade (ex.: `feature/tray-icon`)         |
| `fix/*`     | Correção de bug                                        |
| `chore/*`   | Manutenção, configuração, dependências                 |

Fluxo:

1. Crie a branch a partir de `develop`: `git switch develop && git switch -c feature/minha-feature`
2. Faça commits pequenos seguindo o padrão abaixo
3. Abra um PR para `develop`. O CI precisa passar.
4. Para lançar uma versão: PR de `develop` para `main`

## Commits: Conventional Commits

O formato é validado automaticamente (hook `commit-msg`, via commitlint):

```
<tipo>(<escopo opcional>): <descrição no imperativo>
```

| Tipo       | Quando usar                               | Efeito na versão |
| ---------- | ----------------------------------------- | ---------------- |
| `feat`     | Nova funcionalidade                       | minor            |
| `fix`      | Correção de bug                           | patch            |
| `docs`     | Só documentação                           | —                |
| `refactor` | Mudança de código sem mudar comportamento | —                |
| `test`     | Testes                                    | —                |
| `chore`    | Build, deps, configuração                 | —                |
| `ci`       | Pipelines                                 | —                |

Mudança incompatível: adicione `!` (`feat!: ...`) ou `BREAKING CHANGE:` no corpo.

Exemplos:

```
feat(tasks): adicionar checklist dentro da tarefa
fix(tray): manter o app rodando ao fechar a janela
docs: atualizar roadmap da fase 2
```

## Versionamento: SemVer

`MAJOR.MINOR.PATCH`. Enquanto estivermos em `0.x`, `feat` sobe o minor e `fix` sobe o patch.
A versão é controlada pelo `package.json`. O `tauri.conf.json` lê a versão de lá, e o `Cargo.toml`
é atualizado junto pelo release-please.

## Releases

Feitos automaticamente pelo [release-please](https://github.com/googleapis/release-please):

1. Cada push na `main` atualiza um PR "chore(main): release x.y.z" com o `CHANGELOG.md` gerado a
   partir dos commits.
2. Ao fazer merge desse PR, é criada a tag `vX.Y.Z` e o instalador do Windows é anexado ao
   GitHub Release.

## Tascker Dev

`npm run app:dev` abre o **Tascker Dev** (`src-tauri/tauri.dev.conf.json`): ícone laranja, selo
"DEV", atalho global `Ctrl+Alt+Shift+Y` e **banco próprio** em `%APPDATA%\com.taskapp.desktop.dev`.
Ele roda ao lado do Tascker instalado sem mexer nas suas tarefas reais. Para ter dados de teste,
exporte um backup JSON no app instalado e importe no Dev.

## Antes de abrir um PR

```bash
npm run lint && npm run typecheck && npm test && npm run test:e2e
npm run rust:lint && npm run rust:test
```

O hook `pre-commit` já roda ESLint, Prettier e rustfmt nos arquivos alterados.
