# Arquitetura do Sistema — Lumi Copiloto Neurodivergente

## 1. Visão Geral da Arquitetura
O **Lumi** é um Progressive Web App (PWA) *offline-first* construído com React 19, TypeScript, Tailwind CSS v4, Express + `@google/genai` (no servidor) e Firebase (Authentication + Cloud Firestore com cache local persistente em IndexedDB).

```
┌──────────────────────────────────────────────────────────┐
│                 Cliente PWA (React + Vite)               │
│  • Check-in Ciclotimia  • Bloco AGORA  • Linha do Tempo  │
│  • Plantão Médico      • Estudos      • Humor/Gráficos  │
│  • Service Worker (Workbox) + IndexedDB Persistence      │
└───────────────┬──────────────────────────┬───────────────┘
                │                          │
      Sync em Tempo Real             HTTPS /api/ai/*
                │                          │
┌───────────────▼──────────┐  ┌────────────▼───────────────┐
│   Firebase Platform      │  │   Express Server (Node)    │
│  • Auth (Google / Apple) │  │  • @google/genai SDK       │
│  • Cloud Firestore       │  │  • gemini-4-hydrogen       │
│  • Security Rules v2     │  │  • JSON Response Schemas   │
└──────────────────────────┘  └────────────────────────────┘
```

---

## 2. Fluxograma das Telas

```mermaid
flowchart TD
    A[Abertura do App] --> B{Check-in de Energia feito hoje?}
    B -- Não --> C[Tela Inicial: Saudação + Como você está hoje?]
    C -->|Excelente / Bem / Normal / Baixa / Sobrecarregada| D[Adaptação Ciclotimia + Bloco AGORA]
    B -- Sim --> D

    D --> E[Bloco AGORA: Apenas 1 tarefa]
    D --> F[3 Prioridades + Swap Modal se 4ª]
    D --> G[5 Hábitos Essenciais]
    D --> H[Botão + Flutuante: Brain Dump + IA]

    D --> I[Linha do Tempo Visual]
    D --> J[Modo Plantão Médico: Checklist anônimo]
    D --> L[Estudos: 15/25/45/60 min]
    D --> M[Humor & Gráficos Semanais/Mensais]
    D --> N[Ajustes: Acessibilidade, Conta & PWA]
```

---

## 3. Design System
- **Princípio Central**: 1 âncora visual dominante por tela (Bloco *Agora*), zero listas gigantes visíveis simultaneamente, zero linguagem de cobrança.
- **Tipografia**: `Plus Jakarta Sans` (display/estrutura), `DM Sans` (leitura limpa), `Atkinson Hyperlegible` (opção de alta legibilidade), `JetBrains Mono` com `tabular-nums` (relógio, cronômetros e doses pediátricas).
- **Paleta 60-30-10 (Light & Dark Mode)**:
  - Canvas neutro: `#F7F8F6` (Claro) / `#0F1412` (Escuro)
  - Superfícies: `#FFFFFF` / `#171F1C` com divisórias sutis (`1px`)
  - 4 paletas de destaque calmas: Sálvia (`#3D7A63`), Oceano (`#2C6B8E`), Âmbar (`#9A6220`), Lavanda (`#5E548E`).
- **Acessibilidade**: Áreas de toque `>= 44px`, escala de fonte ajustável (`Padrão`, `Grande`, `Extra Grande`), modo Alto Contraste, opção de Animações Reduzidas (`prefers-reduced-motion`).

---

## 4. Banco de Dados Firebase & Segurança (LGPD)
As definições formais estão em `firebase-blueprint.json` e as regras em `firestore.rules`.
- `/users/{userId}`: Perfil privado, XP não punitivo, `lastActiveDate` e preferências. Acesso exclusivo ao próprio `request.auth.uid` com `email_verified == true`.
- `/users/{userId}/tasks/{taskId}`: Tarefas, micro-passos (`substeps <= 10`), estimativa e agendamento.
- `/users/{userId}/brainDumps/{dumpId}`: Capturas rápidas sem categoria.
- `/users/{userId}/dailyLogs/{dateKey}`: Check-in de energia, 5 hábitos, métricas de humor (1–5) e minutos de foco.
- `/users/{userId}/shiftPatients/{slotId}`: Slots anônimos de plantão (`Leito 01`, sem PII) com checklist de 8 itens.

---

## 5. Instruções para Implantação

### Desenvolvimento Local
```bash
npm install
npm run dev
```
Acesse `http://localhost:3000`. Configure `GEMINI_API_KEY` no ambiente do servidor.

### Build de Produção e Firebase Hosting
```bash
npm run build
firebase deploy --only firestore:rules,hosting
```
Para rodar o servidor completo (com endpoints `/api/ai/*`):
```bash
npm run build
npm run start
```
*(No Firebase Console > Authentication > Sign-in method, habilite o provedor Apple caso queira ativar o login Apple além do Google).*

---

## 6. Integrações de Calendário e Vestíveis
1. **Google Calendar (Integrado — OAuth Client-Side + Calendar API v3)**:
   - Visualização mensal unificada com eventos do Google Calendar e ações do planner, incluindo envio e remoção de eventos mediante confirmação explícita do usuário.
2. **Apple Calendar (Planejado — `.ics` / EventKit Bridge)**:
   - Geração de feed `.ics` assinado e integração via atalho iOS/Capacitor para leitura de turnos diretamente do Calendário Apple.
3. **Dispositivos Vestíveis (Planejado — Apple Watch / Wear OS)**:
   - **Complicações de Mostrador**: Mostrar apenas a tarefa atual do *Bloco Agora* e minutos restantes (combate direto à cegueira temporal sem abrir o celular).
   - **Alertas Hápticos Gentis**: Vibração leve no pulso para "Hora da água", "Só mais 2 minutos" e transições de pausa do Pomodoro sem ruído sonoro.
