import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY não configurada no ambiente do servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const SYSTEM_INSTRUCTION_PT =
  'Você é o Lume, um copiloto cognitivo gentil e baseado em evidências para adultos com TDAH, cegueira temporal e ciclotimia (incluindo rotina médica). ' +
  'Nunca use linguagem punitiva, cobranças ou culpa. Seja extremamente conciso, prático e acolhedor em português do Brasil. ' +
  'Quebre barreiras de iniciação transformando demandas grandes em micro-passos concretos de 2 a 15 minutos.';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/ai/organize-dump', async (req, res) => {
    try {
      const { dumps, energyLevel, currentPriorityCount } = req.body as {
        dumps?: string[];
        energyLevel?: string;
        currentPriorityCount?: number;
      };
      if (!Array.isArray(dumps) || dumps.length === 0) {
        res.status(400).json({ error: 'Envie ao menos um pensamento do Brain Dump.' });
        return;
      }

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents:
          `Organize estes pensamentos soltos em tarefas acionáveis e curtas.\n` +
          `Energia atual do usuário: ${energyLevel || 'normal'}.\n` +
          `Prioridades já definidas hoje (máximo 3): ${currentPriorityCount ?? 0}.\n` +
          `Pensamentos:\n${dumps.map((d, i) => `${i + 1}. ${d}`).join('\n')}`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_PT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING, description: 'Ação clara e curta (máx 120 chars).' },
                    estimatedMinutes: { type: Type.INTEGER, description: 'Estimativa realista entre 5 e 90 min.' },
                    energyLevel: { type: Type.STRING, description: 'low, medium ou high' },
                    isOptional: { type: Type.BOOLEAN },
                    suggestPriority: { type: Type.BOOLEAN },
                  },
                },
              },
              supportiveMessage: { type: Type.STRING, description: 'Frase curta e gentil sem cobrança.' },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao organizar Brain Dump com IA.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/split-task', async (req, res) => {
    try {
      const { taskTitle, estimatedMinutes, energyLevel } = req.body as {
        taskTitle?: string;
        estimatedMinutes?: number;
        energyLevel?: string;
      };
      if (!taskTitle || typeof taskTitle !== 'string') {
        res.status(400).json({ error: 'Título da tarefa é obrigatório.' });
        return;
      }

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents:
          `Divida esta tarefa em 3 a 5 micro-passos tão pequenos que dê para começar em 2 minutos sem atrito.\n` +
          `Tarefa: "${taskTitle}"\n` +
          `Tempo estimado atual: ${estimatedMinutes || 25} min\n` +
          `Energia hoje: ${energyLevel || 'normal'}`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_PT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              substeps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Lista de 3 a 5 micro-passos concretos.',
              },
              estimatedMinutes: { type: Type.INTEGER, description: 'Nova estimativa total em minutos.' },
              encouragement: { type: Type.STRING, description: 'Mensagem acolhedora para destravar o início.' },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao dividir tarefa com IA.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/reorganize-day', async (req, res) => {
    try {
      const { energyLevel, currentHour, workEndHour, tasks } = req.body as {
        energyLevel?: string;
        currentHour?: number;
        workEndHour?: number;
        tasks?: Array<{
          id: string;
          title: string;
          estimatedMinutes: number;
          isPriority: boolean;
          isOptional: boolean;
        }>;
      };

      if (!Array.isArray(tasks)) {
        res.status(400).json({ error: 'Lista de tarefas inválida.' });
        return;
      }

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents:
          `Reorganize a linha do tempo restante de hoje considerando ciclotimia e prevenção de sobrecarga.\n` +
          `Energia atual: ${energyLevel || 'normal'}\n` +
          `Hora atual: ${currentHour ?? 9}h | Fim do expediente: ${workEndHour ?? 19}h\n` +
          `Tarefas pendentes:\n${JSON.stringify(tasks)}`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_PT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              schedule: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    taskId: { type: Type.STRING },
                    scheduledHour: { type: Type.INTEGER, description: 'Hora inteira entre hora atual e 22, ou -1 se opcional/adiar.' },
                    isOptional: { type: Type.BOOLEAN },
                  },
                },
              },
              overloadDetected: { type: Type.BOOLEAN },
              suggestedBreakNote: { type: Type.STRING },
              coachMessage: { type: Type.STRING },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro ao reorganizar agenda com IA.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/copilot-nudge', async (req, res) => {
    try {
      const { context, energyLevel, currentTaskTitle, idleSeconds } = req.body as {
        context?: string;
        energyLevel?: string;
        currentTaskTitle?: string;
        idleSeconds?: number;
      };

      const ai = getGenAIClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents:
          `Gere uma orientação curta e humanizada para o momento.\n` +
          `Contexto: ${context || 'routine'}\n` +
          `Energia hoje: ${energyLevel || 'normal'}\n` +
          `Tarefa atual: ${currentTaskTitle || 'nenhuma'}\n` +
          `Tempo parado: ${idleSeconds ?? 0}s`,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION_PT,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              message: { type: Type.STRING },
              suggestedAction: { type: Type.STRING },
              suggestedMinutes: { type: Type.INTEGER },
              routineSuggestions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Erro no copiloto IA.';
      res.status(500).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);
  const hmrDisabled = process.env.DISABLE_HMR === 'true';

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        hmr: hmrDisabled ? false : { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Lume server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
