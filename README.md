# RHAPSODY.EXE · One song. Ten realities.

[**Abrir a experiência no GitHub Pages**](https://mmlo.github.io/rhapsody-exe/)

Acompanhe uma música por dez mundos sonoros. A edição pública usa **Orbital Nocturne**, composição de 96 segundos gerada no navegador. A interface está disponível em português e inglês.

Escolha **Iniciar experiência** para assistir à prévia de 30 segundos ou **Explorar livremente** para trocar de realidade durante a música.

| Controle | Ação |
|---|---|
| ← e → ou 1 a 0 | Trocar de realidade |
| Segurar O | Comparar com a mixagem original |
| P | Conferir a origem do áudio e os medidores |
| B | Retirar uma nota, travar a máquina ou experimentar outras intervenções |

## Desenvolvimento

Use Node.js 24 e npm. Execute `npm ci` e `npm run dev`. Para testar a versão de produção, use `npm test`, `npm run build:public` e `npm run preview`.

## Publicação

Em **Settings → Pages**, selecione **GitHub Actions** como origem. Cada push em `main` executa os testes, compila a demo e verifica os arquivos permitidos. Apenas o conteúdo aprovado de `dist` é publicado. Acompanhe em [Actions](https://github.com/mmlo/rhapsody-exe/actions).

A edição pública não inclui gravações privadas. Arquivos carregados pelo visitante são processados localmente.
