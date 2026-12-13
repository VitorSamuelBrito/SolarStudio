# Solar Studio
    npm run dev	# Servidor de desenvolvimento (http://localhost:5173)
    npm run typecheck	# Verifica os tipos
    npm test	# Roda os testes
    npm run build	# Verifica os tipos e gera a versão de produção
    npm run preview	# Serve o build (o modo offline e a instalação como PWA só funcionam aqui)


# Tabela de dependências

*Dependências de execução

      react, react-dom	^18.3.1	Interface
      react-router-dom	^6.28.0	Navegação entre módulos
      dexie	^4.0.11	Banco local (IndexedDB)
      dexie-react-hooks	^1.1.7	Consultas ao banco que atualizam a tela
      react-hook-form	^7.54.2	Formulários
      zod	^3.24.1	Validação dos formulários
      @hookform/resolvers	^3.10.0	Liga o Zod ao react-hook-form
      three	última	Editor 3D (carregado só ao abrir um projeto)
      jspdf	última	PDF da proposta comercial (carregado sob demanda)
      pdfjs-dist	^4.10.38	Leitura do texto das faturas em PDF (carregado sob demanda)

*Dependências de desenvolvimento

      Pacote	Versão	Para que serve
      vite	^6	Servidor de desenvolvimento e build
      @vitejs/plugin-react	^4.3.4	React no Vite
      typescript	~5.6.3	Tipagem estrita
      tailwindcss, @tailwindcss/vite	^4	Estilos
      vite-plugin-pwa	^0.21.1	Manifesto e Service Worker (offline)
      vitest	^3	Testes unitários
      fake-indexeddb	última	Banco simulado nos testes de banco e backup
      @types/react, @types/react-dom	^18	Tipos do React
      @types/three	última	Tipos do Three.js
