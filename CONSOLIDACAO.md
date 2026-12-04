# Consolidação local Insu+ — 04/12/2026

Base conferida: main `96d6d2bb4576d6ceb66967b2da5a77d13398bb9d`; Arnold `55bb188dc8415e71feb955847d0178870ecc5c8f`. As branches não apresentaram ancestral comum. Esta entrega é uma reconstrução local consolidada com os arquivos recuperados dos repositórios e dos pacotes anteriores, incluindo as alterações cumulativas de sensores. Não é um merge Git com identidade binária garantida e não modifica o GitHub.

## Limpeza
- Páginas antigas dash-detalhesA/B/C e dash-demonstracao, script dash-telas e CSS dash-demonstracao e dash-detalhes: removidos em favor das telas gerais mantidas.
- Scripts antigos de dashboard e CSS de insumos não referenciados foram substituídos pelos arquivos usados nas telas finais. A página de detalhes genérica permanece; não há páginas individuais por letra.
- Removidos backup de login, aplicadores intermediários, arquivo node vazio, configurações duplicadas, utilitários não referenciados e scripts SQL redundantes. As rotas antigas /dashboard/kpis, /dashboard/evolucao e /dashboard/resumo não são usadas pelas telas atuais; foram substituídas pelas rotas de tratamento e comparação.
- O ZIP não contém node_modules, .git, credenciais, nem arquivos .env reais. Configure .env.example conforme README.

## Limitações e decisões
O download direto de todos os binários originais não estava disponível. Foram preservadas as imagens originais recuperáveis; o fundo fotográfico e os ícones institucionais indisponíveis foram substituídos por gradientes e ícones existentes. Partes da interface, do servidor e dos controladores foram reconstruídas com base nos códigos e pacotes disponíveis. O suporte é acessível pelo formulário local com API Jira, em vez do widget incorporado às páginas de autenticação. A instalação npm gera os lockfiles se ausentes; dependências externas não foram baixadas neste ambiente.

A estrutura SQL mantém 14 tabelas e 11 views; o script 05 reúne as mudanças de sensores para uma base anterior compatível. Não execute scripts opcionais sem necessidade. Os testes automatizados disponíveis e a sintaxe JS foram verificados, mas não houve validação real do MySQL, da VM, do Arduino, do Jira ou renderização no navegador. A versão não deve substituir a main remota antes dessa validação.
