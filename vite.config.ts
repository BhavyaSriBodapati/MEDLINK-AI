import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Optional server-only middleware for natural-language phrasing via Gemini.
 * Reads GEMINI_API_KEY strictly from Node process.env so no API key is ever
 * bundled or exposed in frontend source code.
 */
function optionalGeminiAssistantPlugin(): Plugin {
  const attachMiddleware = (middlewares: {
    use: (
      path: string,
      handler: (
        req: { method?: string; on: (ev: string, cb: (chunk: Buffer) => void) => void },
        res: {
          statusCode: number;
          setHeader: (k: string, v: string) => void;
          end: (body: string) => void;
        }
      ) => void
    ) => void;
  }) => {
    middlewares.use('/api/gemini-narrate', (req, res) => {
      res.setHeader('Content-Type', 'application/json');

      if (req.method === 'GET') {
        const hasKey = Boolean(process.env.GEMINI_API_KEY);
        res.statusCode = 200;
        res.end(JSON.stringify({ available: hasKey }));
        return;
      }

      if (req.method !== 'POST') {
        res.statusCode = 405;
        res.end(JSON.stringify({ error: 'Method not allowed' }));
        return;
      }

      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        res.statusCode = 200;
        res.end(JSON.stringify({ mode: 'local', available: false }));
        return;
      }

      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        try {
          const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
            question?: string;
            groundedFacts?: unknown;
            fallbackAnswer?: string;
          };

          const systemInstruction =
            'You are MEDILINK AI Assistant, a healthcare supply analytics assistant. ' +
            'Summarize the answer concisely using ONLY the exact numbers, medicine names, pharmacies, and risk levels in groundedFacts. ' +
            'NEVER invent stock quantities, forecast figures, or percentages. NEVER give medical or dosage advice.';

          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
              apiKey
            )}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                systemInstruction: { parts: [{ text: systemInstruction }] },
                contents: [
                  {
                    role: 'user',
                    parts: [
                      {
                        text: `User question: ${payload.question ?? ''}\n\nVerified retrieved application data:\n${JSON.stringify(
                          payload.groundedFacts ?? {},
                          null,
                          2
                        )}`,
                      },
                    ],
                  },
                ],
                generationConfig: { temperature: 0.1, maxOutputTokens: 350 },
              }),
            }
          );

          if (!response.ok) {
            res.statusCode = 200;
            res.end(JSON.stringify({ mode: 'local', available: true, text: payload.fallbackAnswer }));
            return;
          }

          const data = (await response.json()) as {
            candidates?: { content?: { parts?: { text?: string }[] } }[];
          };
          const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          res.statusCode = 200;
          res.end(
            JSON.stringify({
              mode: text ? 'gemini' : 'local',
              available: true,
              text: text || payload.fallbackAnswer,
            })
          );
        } catch {
          res.statusCode = 200;
          res.end(JSON.stringify({ mode: 'local', available: false }));
        }
      });
    });
  };

  return {
    name: 'medilink-optional-gemini-proxy',
    configureServer(server) {
      attachMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares);
    },
  };
}

export default defineConfig({
  plugins: [react(), optionalGeminiAssistantPlugin()],
});
