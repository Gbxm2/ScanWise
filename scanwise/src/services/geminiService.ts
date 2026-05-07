import { GoogleGenAI, Type } from "@google/genai";
import { ProductAnalysis, PreAnalysisResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function preAnalyzeImage(base64Image: string): Promise<PreAnalysisResult> {
  const model = "gemini-3-flash-preview";
  
  const prompt = `
    Analise esta imagem de produto capturada por uma câmera de celular.
    1. Avalie a qualidade da foto (nitidez, iluminação, foco). Dê uma nota de 0 a 10.
    2. Identifique se há necessidade de tirar outra foto (ex: muito borrada, escura demais).
    3. Liste TODOS os produtos distintos que aparecem na imagem.
    4. Sugira se correções de iluminação, ruído ou contraste são necessárias.
    
    Retorne os dados no seguinte formato JSON:
    {
      "quality": {
        "score": number,
        "feedback": "string em português",
        "needsRetake": boolean
      },
      "detectedItems": ["string"],
      "suggestedProcessing": {
        "lighting": boolean,
        "noise": boolean,
        "contrast": boolean
      }
    }
  `;

  const response = await ai.models.generateContent({
    model: model,
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image.split(",")[1],
            },
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          quality: {
            type: Type.OBJECT,
            properties: {
              score: { type: Type.NUMBER },
              feedback: { type: Type.STRING },
              needsRetake: { type: Type.BOOLEAN },
            },
            required: ["score", "feedback", "needsRetake"],
          },
          detectedItems: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          suggestedProcessing: {
            type: Type.OBJECT,
            properties: {
              lighting: { type: Type.BOOLEAN },
              noise: { type: Type.BOOLEAN },
              contrast: { type: Type.BOOLEAN },
            },
            required: ["lighting", "noise", "contrast"],
          },
        },
        required: ["quality", "detectedItems", "suggestedProcessing"],
      },
    },
  });

  try {
    const result = JSON.parse(response.text || "{}");
    return result as PreAnalysisResult;
  } catch (e) {
    console.error("Error parsing pre-analysis response:", e);
    throw new Error("Falha na pré-análise da imagem.");
  }
}

export async function analyzeProductImage(
  base64Image: string, 
  selectedSites: string[] = [],
  preference: string = 'ai',
  selectedItem: string | null = null
): Promise<ProductAnalysis> {
  const model = "gemini-3-flash-preview";
  
  const itemContext = selectedItem ? `Foque especificamente no produto: "${selectedItem}".` : "";
  
  const sitesContext = selectedSites.length > 0 && !selectedSites.includes('all')
    ? `Busque preços APENAS nestas lojas: ${selectedSites.join(", ")}.`
    : "Busque preços em grandes lojas brasileiras (ex: Amazon.com.br, Mercado Livre, Magalu, Casas Bahia, Kabum, Americanas, Shopee).";

  const preferenceContext = {
    'cheapest': 'Priorize encontrar o menor preço possível, mesmo que a loja tenha uma avaliação ligeiramente inferior.',
    'quality': 'Priorize produtos de marcas conhecidas por alta qualidade e durabilidade, mesmo que o preço seja mais elevado.',
    'expensive': 'Busque as versões premium ou de luxo deste produto.',
    'intermediate': 'Busque o melhor equilíbrio entre custo e benefício (preço médio com boa qualidade).',
    'rated': 'Priorize as ofertas com as melhores avaliações dos usuários (maior número de estrelas).',
    'ai': 'Use seu julgamento de IA para encontrar a melhor oferta geral considerando preço, qualidade e confiabilidade.'
  }[preference as keyof typeof preferenceContext] || 'Use seu julgamento de IA para encontrar a melhor oferta geral.';

  const prompt = `
    Analise esta imagem de produto focando no mercado BRASILEIRO. 
    1. Identifique o produto. ${itemContext}
    2. ${sitesContext}
    3. ${preferenceContext}
    4. Forneça um histórico de preços simulado para os últimos 6 meses baseado em tendências reais do mercado brasileiro para esta categoria.
    5. Calcule a porcentagem e direção da tendência.
    6. Recomende a melhor loja brasileira baseada no critério de preferência solicitado.
    
    IMPORTANTE: Todos os textos (nome do produto, descrição, motivo da recomendação) devem estar em PORTUGUÊS.
    Os preços devem ser retornados em Reais (BRL).
    
    Retorne os dados no seguinte formato JSON:
    {
      "productName": "string",
      "description": "string",
      "bestPrice": number,
      "averageRating": number,
      "stores": [
        { "storeName": "string", "price": number, "rating": number, "url": "string" }
      ],
      "priceHistory": [
        { "date": "string (MMM YYYY)", "price": number }
      ],
      "trendPercentage": number,
      "trendDirection": "up" | "down" | "stable",
      "recommendation": {
        "storeName": "string",
        "reason": "string"
      }
    }
  `;

  const response = await ai.models.generateContent({
    model: model,
    contents: [
      {
        parts: [
          { text: prompt },
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: base64Image.split(",")[1],
            },
          },
        ],
      },
    ],
    config: {
      responseMimeType: "application/json",
      tools: [{ googleSearch: {} }],
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          productName: { type: Type.STRING },
          description: { type: Type.STRING },
          bestPrice: { type: Type.NUMBER },
          averageRating: { type: Type.NUMBER },
          stores: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                storeName: { type: Type.STRING },
                price: { type: Type.NUMBER },
                rating: { type: Type.NUMBER },
                url: { type: Type.STRING },
              },
              required: ["storeName", "price", "rating", "url"],
            },
          },
          priceHistory: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                date: { type: Type.STRING },
                price: { type: Type.NUMBER },
              },
              required: ["date", "price"],
            },
          },
          trendPercentage: { type: Type.NUMBER },
          trendDirection: { type: Type.STRING },
          recommendation: {
            type: Type.OBJECT,
            properties: {
              storeName: { type: Type.STRING },
              reason: { type: Type.STRING },
            },
            required: ["storeName", "reason"],
          },
        },
        required: ["productName", "description", "bestPrice", "averageRating", "stores", "priceHistory", "trendPercentage", "trendDirection", "recommendation"],
      },
    },
  });

  try {
    const result = JSON.parse(response.text || "{}");
    return result as ProductAnalysis;
  } catch (e) {
    console.error("Error parsing AI response:", e);
    throw new Error("Failed to analyze product data.");
  }
}
