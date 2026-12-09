# Guia de lançamento

Como gerar uma versão (instalador + atualização automática) e o que conferir antes.

> **Nome e identificador:** o app se chama **Tascker**, mas o identificador interno continua
> `com.taskapp.desktop` (em `tauri.conf.json`). Ele define a pasta dos dados
> (`%APPDATA%\com.taskapp.desktop`): se mudar, o app abre sem as tarefas existentes.

## Uma vez só: preparar o repositório

### 1. Permissões do GitHub Actions

Em **Settings → Actions → General → Workflow permissions**, marque **Read and write permissions**
e **Allow GitHub Actions to create and approve pull requests**. Sem isso, o release-please não
consegue abrir o PR de versão.

### 2. Chave da atualização automática

O app só aceita atualizações assinadas com a sua chave. Para gerar a chave, no seu computador:

```bash
npm run tauri signer generate -- -w "$HOME\.tauri\tascker.key"
```

O comando pede uma senha (pode ficar vazia) e gera dois arquivos:

- `tascker.key` (privada): **nunca** vai para o repositório. Guarde também uma cópia segura; se
  ela for perdida, quem já tem o app instalado não consegue mais receber atualizações.
- `tascker.key.pub` (pública): vai para o repositório.

Depois:

1. Abra `tascker.key.pub`, copie o conteúdo e cole no lugar de `COLE_AQUI_A_CHAVE_PUBLICA` em
   `src-tauri/tauri.updater.conf.json`. Faça o commit.
2. No GitHub, em **Settings → Secrets and variables → Actions → New repository secret**, crie:
   - `TAURI_SIGNING_PRIVATE_KEY`: o conteúdo de `tascker.key`.
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`: a senha (ou vazio).

Sem a chave, o release funciona do mesmo jeito, só que sem atualização automática (o CI avisa).

> O atualizador baixa o `latest.json` do GitHub Releases. Em **repositório privado** o download
> exige login, então a atualização automática só funciona com o repositório (ou os releases)
> público.

### 3. Assinatura do executável (opcional, recomendado)

Sem assinatura, o Windows mostra o aviso do **SmartScreen** ("O Windows protegeu o computador")
nos primeiros downloads. O usuário clica em "Mais informações → Executar assim mesmo". Para
remover o aviso, há duas opções:

- **Azure Trusted Signing**: o mais barato hoje, com assinatura na nuvem. Configure o
  `signCommand` em `bundle.windows` do `tauri.conf.json`
  ([guia](https://v2.tauri.app/distribute/sign/windows/)).
- **Certificado de assinatura de código** (OV/EV), comprado de uma autoridade certificadora.

## Lançar uma versão

1. Na `develop`, rode os testes:
   ```bash
   npm run lint && npm run typecheck && npm test && npm run test:e2e
   ```
   ```bash
   npm run rust:lint && npm run rust:test
   ```
2. Faça o **teste manual no Windows** (abaixo).
3. Abra um PR **`develop` → `main`** e faça o merge.
4. O release-please abre o PR **"chore(main): release X.Y.Z"** com o `CHANGELOG.md`. Revise e faça
   o merge.
5. O workflow **Release** cria a tag `vX.Y.Z`, gera o instalador (`.exe` e `.msi`) e o
   `latest.json`, e publica tudo no GitHub Release.
6. Quem tem o app instalado recebe o aviso "Versão X.Y.Z disponível" ao abrir.

A versão segue os commits (Conventional Commits): `feat` sobe a versão minor e `fix` sobe a patch.
Para forçar um número, use no corpo do commit:

```
Release-As: 1.0.0
```

## Teste manual no Windows (antes de cada versão)

O que depende do Windows não roda no CI:

- [ ] Instalar pelo `.exe` do release (sem pedir administrador) e abrir pelo menu Iniciar
- [ ] Fechar no X: o app continua na bandeja; **Sair** encerra
- [ ] `Ctrl+Alt+Y` com outro programa em foco
- [ ] Modo flutuante: a ilha na borda, abrir, recolher, arrastar, opacidade
- [ ] Notificação de um horário de saúde (crie um para daqui a 2 minutos)
- [ ] Iniciar com o Windows: ligar, reiniciar o PC e ver o app na bandeja
- [ ] Configurações → Backup → Abrir pasta: há um `tasks-AAAA-MM-DD.db` de hoje
- [ ] Exportar e importar o backup JSON
- [ ] **Memória:** com o app só na bandeja por alguns minutos, no Gerenciador de Tarefas
      (processos "Tascker" + "Microsoft Edge WebView2"), a meta é ficar abaixo de cerca de 80 MB
